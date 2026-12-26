/** The idea window: what a player may send, and when Home may open it by itself. Pure. */
import type { IdeaKind } from './rules';

export const IDEA_LIMITS = { textMin: 10, textMax: 1500, nameMin: 2, nameMax: 20, maxPictureBytes: 5 * 1024 * 1024 } as const;
export const IDEA_PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export interface IdeaPicture {
  uri: string;
  mimeType?: string | null;
  fileSize?: number | null;
}
export interface IdeaForm {
  kind: IdeaKind;
  text: string;
  /** The name written on the skin. */
  skinName: string;
  picture: IdeaPicture | null;
  /** "It is my own work, and you may use it." */
  agreed: boolean;
}
export type IdeaError = 'text' | 'name' | 'picture' | 'picture_missing' | 'agree';

const SUBJECT: Record<IdeaKind, string> = { idea: 'اقتراح للتطبيق', design: 'تصميم من لاعب', skin: 'سكن باسم' };

export function ideaTicket(form: IdeaForm): { ok: true; value: { category: IdeaKind; subject: string; body: string } } | { ok: false; error: IdeaError } {
  const text = form.text.trim();
  const name = form.skinName.replace(/\s+/g, ' ').trim();
  if (form.kind === 'skin' && (name.length < IDEA_LIMITS.nameMin || name.length > IDEA_LIMITS.nameMax)) return { ok: false, error: 'name' };
  if (text.length < IDEA_LIMITS.textMin || text.length > IDEA_LIMITS.textMax) return { ok: false, error: 'text' };
  if (form.kind === 'design' && !form.picture) return { ok: false, error: 'picture_missing' };
  if (form.picture) {
    const type = form.picture.mimeType ?? 'image/jpeg';
    if (!(IDEA_PICTURE_TYPES as readonly string[]).includes(type) || (form.picture.fileSize ?? 0) > IDEA_LIMITS.maxPictureBytes) return { ok: false, error: 'picture' };
  }
  if (form.kind !== 'idea' && !form.agreed) return { ok: false, error: 'agree' };
  return { ok: true, value: { category: form.kind, subject: form.kind === 'skin' ? `${SUBJECT.skin} ${name}` : SUBJECT[form.kind], body: form.kind === 'skin' ? `الاسم على السكن: ${name}\n\n${text}` : text } };
}

export const ideaPicturePath = (userId: string, mimeType: string | null | undefined, now = Date.now()): string =>
  `${userId}/${now}-${Math.random().toString(36).slice(2, 8)}.${mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg'}`;

export interface IdeaPromptState {
  /** Days the app was opened on, up to the number that is needed. */
  days: string[];
  /** When it was last closed or sent. */
  closedAt: number | null;
  never: boolean;
}
export const NEW_IDEA_PROMPT: IdeaPromptState = { days: [], closedAt: null, never: false };
/** The player has seen the app on this many days before he is asked. */
const DAYS_NEEDED = 2;
const REST_MS = 30 * 24 * 60 * 60 * 1000;

export function countDay(state: IdeaPromptState, today: string): IdeaPromptState {
  return state.days.includes(today) || state.days.length >= DAYS_NEEDED ? state : { ...state, days: [...state.days, today] };
}
export const mayPrompt = (state: IdeaPromptState, now: number): boolean => !state.never && state.days.length >= DAYS_NEEDED && (state.closedAt === null || now - state.closedAt >= REST_MS);
