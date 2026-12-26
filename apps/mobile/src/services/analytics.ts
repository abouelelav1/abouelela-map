import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { ANALYTICS_BATCH, enqueue, eventProps, makeInstallId, nextBatch, normalizeScreen, type QueuedEvent } from '@/domain/analytics/rules';
import { getSupabaseClient } from '@/lib/supabase';
import { parseStoredJson } from '@/lib/storedJson';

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
  | { name: 'rewarded_ad'; slug: string; result: string }
  | { name: 'build_viewed'; buildId: string; mine: boolean }
  | { name: 'build_saved'; heroId: string; isNew: boolean; synced: boolean }
  | { name: 'build_deleted' }
  | { name: 'build_shared'; method: 'share' | 'copy_code' }
  | { name: 'build_imported'; heroId: string }
  | { name: 'draft_hero_added'; side: 'allies' | 'enemies' | 'bans' | 'enemyBans'; fromSuggestion: boolean }
  | { name: 'draft_reset' }
  | { name: 'player_card_viewed'; own: boolean }
  | { name: 'player_followed'; follow: boolean }
  | { name: 'player_card_shared'; own: boolean }
  | { name: 'lesson_quiz_done'; lesson: string; score: number }
  | { name: 'training_finished'; gold: number }
  | { name: 'retri_level_finished'; level: number; stars: number }
  | { name: 'map_play_opened'; play: string }
  | { name: 'content_reported'; target: string; reason: string }
  | { name: 'player_blocked'; block: boolean }
  | { name: 'cosmetic_claimed'; slug: string }
  | { name: 'coach_decision'; scenario: string; grade: number }
  | { name: 'live_challenge_answered'; challenge: string }
  | { name: 'match_lesson_opened'; lesson: string }
  | { name: 'hero_test'; hero: string; score: number }
  | { name: 'mastery_drill'; hero: string; done: boolean }
  | { name: 'arcade_round'; game: string; score: number; practice: boolean }
  | { name: 'arcade_daily'; kind: 'wheel' | 'chest' }
  | { name: 'community_post_sent'; kind: string }
  | { name: 'community_stream_opened'; platform: string; sample: boolean }
  | { name: 'community_video_opened'; hero: string | null; sample: boolean }
  | { name: 'app_open' }
  | { name: 'screen_view'; screen: string }
  | { name: 'search_used'; scope: string; results: number }
  | { name: 'tournament_registered'; teamSize: number }
  | { name: 'tournament_result_shared' }
  | { name: 'match_action'; action: MatchAction };

export type MatchAction =
  | 'check_in'
  | 'reschedule_request'
  | 'reschedule_accept'
  | 'reschedule_decline'
  | 'reschedule_cancel'
  | 'withdraw_running';

export interface AnalyticsService {
  track(event: AnalyticsEvent): void;
  /** Current screen path; attached (ids masked) to the events that follow. */
  setScreen(path: string | null): void;
  /** Uploads queued events in batches (no-op offline / without Supabase). */
  flush(): Promise<void>;
  /** Most recent events, newest last (for the debug panel and tests). */
  recent(): Promise<(AnalyticsEvent & { at: string })[]>;
}

const KEY = 'abouelela.analytics.buffer.v1';
const QUEUE_KEY = 'mobapro.analytics.queue.v1';
const INSTALL_KEY = 'mobapro.analytics.install.v1';
const MAX = 200;

/**
 * Local-first analytics: events go to an offline queue (and, in development only, to a bounded
 * buffer for the debug panel) that `flush` uploads in batches of 50 through `log_analytics_events` (migration 020).
 * Nothing personal is sent: a random install id, the event name, the screen with ids masked and
 * flat props without ids. The account id is attached by the server from the session.
 */
class LocalAnalyticsService implements AnalyticsService {
  private buffer: (AnalyticsEvent & { at: string })[] | null = null;
  private queue: QueuedEvent[] | null = null;
  private screen: string | null = null;
  private flushing: Promise<void> | null = null;
  private writing: Promise<void> = Promise.resolve();

  setScreen(path: string | null) {
    this.screen = normalizeScreen(path);
  }

  private async loadQueue() {
    if (this.queue) return this.queue;
    const raw = await AsyncStorage.getItem(QUEUE_KEY).catch(() => null);
    try {
      this.queue = raw ? (JSON.parse(raw) as QueuedEvent[]) : [];
    } catch {
      this.queue = [];
    }
    return this.queue;
  }

  private async installId() {
    const saved = await AsyncStorage.getItem(INSTALL_KEY).catch(() => null);
    if (saved) return saved;
    const id = makeInstallId();
    await AsyncStorage.setItem(INSTALL_KEY, id).catch(() => undefined);
    return id;
  }

  flush(): Promise<void> {
    if (this.flushing) return this.flushing;
    this.flushing = (async () => {
      // Earlier versions kept the player's last 200 events on the phone.
      if (!__DEV__) await AsyncStorage.removeItem(KEY);
      const supabase = getSupabaseClient();
      if (!supabase) return;
      await this.writing;
      const installId = await this.installId();
      const appVersion = Constants.expoConfig?.version ?? null;
      const platform = Platform.OS === 'ios' || Platform.OS === 'web' ? Platform.OS : 'android';
      // At most 4 batches per flush, so a long offline queue drains over a few flushes.
      for (let i = 0; i < 4; i++) {
        const queue = await this.loadQueue();
        const batch = nextBatch(queue, ANALYTICS_BATCH);
        if (batch.length === 0) return;
        const { error } = await supabase.rpc('log_analytics_events', {
          p_install_id: installId,
          p_platform: platform,
          p_app_version: appVersion,
          p_events: batch,
        });
        if (error) return; // keep the queue; try again on the next flush
        this.queue = (this.queue ?? []).slice(batch.length);
        await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(this.queue)).catch(() => undefined);
      }
    })()
      .catch(() => undefined)
      .finally(() => {
        this.flushing = null;
      });
    return this.flushing;
  }

  private async load() {
    if (this.buffer) return this.buffer;
    const raw = await AsyncStorage.getItem(KEY).catch(() => null);
    const parsed = parseStoredJson<unknown>(raw, []);
    // A non-array entry (older format, partial write) would break `push`, so drop it.
    this.buffer = Array.isArray(parsed) ? (parsed as (AnalyticsEvent & { at: string })[]) : [];
    return this.buffer;
  }

  track(event: AnalyticsEvent) {
    if (__DEV__) console.debug('[analytics]', event.name, event);
    this.writing = this.writing
      .then(async () => {
        if (__DEV__) {
          const buffer = await this.load();
          buffer.push({ ...event, at: new Date().toISOString() });
          if (buffer.length > MAX) buffer.splice(0, buffer.length - MAX);
          await AsyncStorage.setItem(KEY, JSON.stringify(buffer));
        }
        const queued: QueuedEvent = {
          name: event.name,
          at: new Date().toISOString(),
          screen: event.name === 'screen_view' ? (normalizeScreen(event.screen) ?? undefined) : (this.screen ?? undefined),
          props: event.name === 'screen_view' ? {} : eventProps(event as unknown as Record<string, unknown>),
        };
        this.queue = enqueue(await this.loadQueue(), queued);
        await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(this.queue));
      })
      .catch(() => undefined);
  }

  async recent() {
    await this.writing;
    return [...(await this.load())];
  }
}

export const analytics: AnalyticsService = new LocalAnalyticsService();
