import AsyncStorage from '@react-native-async-storage/async-storage';

/** Product analytics events. Add new names here so every call site stays typed. */
export type AnalyticsEvent =
  | { name: 'offer_viewed'; offerId: string; partnerId: string; sample: boolean }
  | { name: 'offer_clicked'; offerId: string; source: string; sample: boolean }
  | { name: 'promo_code_copied'; offerId: string }
  | { name: 'stores_filtered'; category: string | null; governorate: string | null; query: boolean }
  | { name: 'cosmetic_previewed'; slug: string; type: string }
  | { name: 'cosmetic_purchase_started'; slug: string; currency: 'coins' | 'egp' }
  | { name: 'cosmetic_purchased'; slug: string }
  | { name: 'cosmetic_equipped'; slug: string }
  | { name: 'build_viewed'; buildId: string; mine: boolean }
  | { name: 'build_saved'; heroId: string; isNew: boolean; synced: boolean }
  | { name: 'build_deleted' }
  | { name: 'build_shared'; method: 'share' | 'copy_code' }
  | { name: 'build_imported'; heroId: string }
  | { name: 'draft_hero_added'; side: 'allies' | 'enemies' | 'bans'; fromSuggestion: boolean }
  | { name: 'draft_reset' }
  | { name: 'player_card_viewed'; own: boolean }
  | { name: 'player_followed'; follow: boolean }
  | { name: 'player_card_shared'; own: boolean };

export interface AnalyticsService {
  track(event: AnalyticsEvent): void;
  /** Most recent events, newest last (for the debug panel and tests). */
  recent(): Promise<(AnalyticsEvent & { at: string })[]>;
}

const KEY = 'abouelela.analytics.buffer.v1';
const MAX = 200;

/**
 * Local-first analytics: events go to a bounded on-device buffer that a future uploader
 * (PostHog / Supabase function) drains. Nothing personal is recorded.
 */
class LocalAnalyticsService implements AnalyticsService {
  private buffer: (AnalyticsEvent & { at: string })[] | null = null;
  private writing: Promise<void> = Promise.resolve();

  private async load() {
    if (this.buffer) return this.buffer;
    const raw = await AsyncStorage.getItem(KEY).catch(() => null);
    this.buffer = raw ? (JSON.parse(raw) as (AnalyticsEvent & { at: string })[]) : [];
    return this.buffer;
  }

  track(event: AnalyticsEvent) {
    if (__DEV__) console.debug('[analytics]', event.name, event);
    this.writing = this.writing
      .then(async () => {
        const buffer = await this.load();
        buffer.push({ ...event, at: new Date().toISOString() });
        if (buffer.length > MAX) buffer.splice(0, buffer.length - MAX);
        await AsyncStorage.setItem(KEY, JSON.stringify(buffer));
      })
      .catch(() => undefined);
  }

  async recent() {
    await this.writing;
    return [...(await this.load())];
  }
}

export const analytics: AnalyticsService = new LocalAnalyticsService();
