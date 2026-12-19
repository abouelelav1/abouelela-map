/** Pure helpers for the analytics uploader (migration 020). No personal data leaves the device. */

export const ANALYTICS_BATCH = 50;
export const ANALYTICS_QUEUE_MAX = 500;

export interface QueuedEvent {
  name: string;
  at: string;
  screen?: string;
  props: Record<string, string | number | boolean | null>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Screen path with ids masked, so screens group together and no id is sent:
 * `/hero/tigreal` stays (game data), but numbers, UUIDs and long tokens become `:id`.
 */
export function normalizeScreen(path: string | null | undefined): string | null {
  if (!path) return null;
  const clean = path.split(/[?#]/)[0] ?? '';
  const parts = clean
    .split('/')
    .filter(Boolean)
    .map((seg) => (/^\d+$/.test(seg) || UUID.test(seg) || seg.length > 32 ? ':id' : seg.toLowerCase()));
  const out = `/${parts.join('/')}`;
  return out.slice(0, 80);
}

/** Event props: flat primitives only, ids dropped (keys ending in Id / id), strings capped. */
export function eventProps(event: Record<string, unknown>): QueuedEvent['props'] {
  const props: QueuedEvent['props'] = {};
  for (const [key, value] of Object.entries(event)) {
    if (key === 'name' || key === 'at' || /id$/i.test(key)) continue;
    if (typeof value === 'string') props[key] = value.slice(0, 64);
    else if (typeof value === 'number' || typeof value === 'boolean' || value === null) props[key] = value;
  }
  return props;
}

/** Adds an event, dropping the oldest when the offline queue is full. */
export function enqueue(queue: readonly QueuedEvent[], event: QueuedEvent, max = ANALYTICS_QUEUE_MAX): QueuedEvent[] {
  const next = [...queue, event];
  return next.length > max ? next.slice(next.length - max) : next;
}

/** The next batch to upload (oldest first). */
export const nextBatch = (queue: readonly QueuedEvent[], size = ANALYTICS_BATCH) => queue.slice(0, size);

/** RFC 4122 v4 id from any random source (Math.random is enough: it only groups one install's events). */
export function makeInstallId(random: () => number = Math.random): string {
  const hex = Array.from({ length: 32 }, () => Math.floor(random() * 16).toString(16));
  hex[12] = '4';
  hex[16] = ((parseInt(hex[16] ?? '0', 16) & 0x3) | 0x8).toString(16);
  const h = hex.join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
