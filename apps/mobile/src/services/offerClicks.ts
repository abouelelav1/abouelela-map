import type { ClickSource, Locale } from '@abouelela/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { PartnersRepository } from '@/repositories/partnersRepository';

import { analytics } from './analytics';
import { getDeviceId } from './deviceId';

interface PendingClick {
  offerId: string;
  source: ClickSource;
  placementId: string | null;
  locale: Locale;
  at: string;
}

const QUEUE_KEY = 'abouelela.offer-clicks.queue.v1';
const MAX_QUEUE = 100;
/** Clicks older than this are dropped from the offline queue (the offer may be gone). */
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;

async function readQueue(): Promise<PendingClick[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY).catch(() => null);
  return raw ? (JSON.parse(raw) as PendingClick[]) : [];
}

const writeQueue = (queue: PendingClick[]) => AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue.slice(-MAX_QUEUE))).catch(() => undefined);

/**
 * Records partner offer clicks. Online: straight to `record_offer_click` (server validates and
 * de-duplicates). Offline: queued on the device and retried on the next click or app start.
 * Sample (demo) offers are only logged to local analytics.
 */
export class OfferClickTracker {
  private flushing: Promise<void> | null = null;

  constructor(private readonly repository: PartnersRepository) {}

  async track(click: Omit<PendingClick, 'at'> & { sample: boolean }): Promise<void> {
    analytics.track({ name: 'offer_clicked', offerId: click.offerId, source: click.source, sample: click.sample });
    if (click.sample || this.repository.kind !== 'remote') return;
    const pending: PendingClick = { offerId: click.offerId, source: click.source, placementId: click.placementId, locale: click.locale, at: new Date().toISOString() };
    try {
      await this.send(pending);
      void this.flush();
    } catch {
      await writeQueue([...(await readQueue()), pending]);
    }
  }

  /** Retries queued clicks; stops at the first network failure and keeps the rest. */
  flush(): Promise<void> {
    this.flushing ??= (async () => {
      const queue = (await readQueue()).filter((c) => Date.now() - Date.parse(c.at) < MAX_AGE_MS);
      const remaining: PendingClick[] = [];
      for (let i = 0; i < queue.length; i += 1) {
        try {
          await this.send(queue[i]!);
        } catch (error) {
          // Offers that are no longer live will never succeed — drop them; keep network failures.
          if (error instanceof Error && /not available/i.test(error.message)) continue;
          remaining.push(...queue.slice(i));
          break;
        }
      }
      await writeQueue(remaining);
    })().finally(() => {
      this.flushing = null;
    });
    return this.flushing;
  }

  private async send(click: PendingClick) {
    await this.repository.recordClick({
      offerId: click.offerId,
      source: click.source,
      placementId: click.placementId,
      locale: click.locale,
      deviceId: await getDeviceId(),
    });
  }
}
