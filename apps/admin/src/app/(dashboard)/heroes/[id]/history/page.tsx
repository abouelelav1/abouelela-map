import type { Metadata } from 'next';

import { EmptyState, ErrorState } from '@/components/states';
import { AuditList } from '@/features/audit/components/AuditList';
import { actorNames, heroHistory } from '@/features/audit/repository';
import { loadHero } from '@/features/heroes/loaders';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { t, locale } = await getI18n();
  const hero = await loadHero(id);
  return { title: `${t.heroes.tabs.history} · ${hero.ok ? hero.data.name[locale] : id}` };
}

/** Everything the audit triggers recorded for this hero and its skills, newest first. */
export default async function HeroHistoryPage({ params }: Props) {
  const { user } = await requireAdmin();
  const { id } = await params;
  const { t, locale } = await getI18n();
  const hero = await loadHero(id);
  if (!hero.ok) return null;
  const db = await createSupabaseServerClient();
  const history = db ? await heroHistory(db, id) : null;
  if (!history || !history.ok) {
    return <ErrorState title={t.audit.loadError} body={t.dbErrors[history && !history.ok ? history.error : 'network']} retryHref={`/heroes/${id}/history`} retryLabel={t.common.retry} />;
  }
  if (history.data.length === 0) return <EmptyState title={t.audit.historyEmpty} />;
  const actors = db ? await actorNames(db, history.data.map((e) => e.actorId)) : new Map<string, string>();
  return <AuditList entries={history.data} actors={actors} currentUserId={user.id} t={t.audit} locale={locale} />;
}
