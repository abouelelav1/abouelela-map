import { Banner } from '@/components/states';
import { DB_ERRORS, type DbError } from '@/lib/db/errors';
import type { Dictionary } from '@/lib/i18n';

const NOTICES = ['saved', 'created', 'published', 'unpublished', 'trashed', 'restored', 'skill_saved', 'skill_deleted'] as const;
type NoticeKey = (typeof NOTICES)[number];

/** One-shot result banners driven by `?notice=` / `?error=` (whitelisted, never echoed raw). */
export function FlashNotice({ params, t }: { params: Record<string, string | string[] | undefined>; t: Pick<Dictionary, 'heroes' | 'skills' | 'dbErrors'> }) {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
  const notice = one(params.notice);
  const error = one(params.error);
  if ((DB_ERRORS as readonly string[]).includes(error)) return <Banner tone="danger">{t.dbErrors[error as DbError]}</Banner>;
  if (!(NOTICES as readonly string[]).includes(notice)) return null;
  const key = notice as NoticeKey;
  const text = key === 'skill_deleted' ? t.skills.deleted : key === 'skill_saved' ? t.skills.saved : t.heroes.notices[key];
  return <Banner tone={key === 'trashed' ? 'warning' : 'success'}>{text}</Banner>;
}
