import { SKILL_SLOTS } from '@abouelela/shared';
import { Trash2 } from 'lucide-react';
import type { Metadata } from 'next';

import { ConfirmSubmit } from '@/components/ConfirmSubmit';
import { Banner, ErrorState } from '@/components/states';
import { deleteSkillAction } from '@/features/heroes/actions';
import { FlashNotice } from '@/features/heroes/components/FlashNotice';
import { SkillCard } from '@/features/heroes/components/SkillCard';
import { emptySkillValues, skillRowToValues } from '@/features/heroes/domain/skillForm';
import { loadHero } from '@/features/heroes/loaders';
import { listSkills } from '@/features/heroes/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { t, locale } = await getI18n();
  const hero = await loadHero(id);
  return { title: `${t.skills.title} · ${hero.ok ? hero.data.name[locale] : id}` };
}

export default async function HeroSkillsPage({ params, searchParams }: Props) {
  await requireAdmin();
  const { id } = await params;
  const { t } = await getI18n();
  const hero = await loadHero(id);
  if (!hero.ok) return null;
  const db = await createSupabaseServerClient();
  const skills = db ? await listSkills(db, id) : null;
  if (!skills || !skills.ok) {
    return <ErrorState title={t.common.errorTitle} body={t.dbErrors[skills && !skills.ok ? skills.error : 'network']} retryHref={`/heroes/${id}/skills`} retryLabel={t.common.retry} />;
  }

  const bySlot = new Map(skills.data.map((s) => [s.slot, s]));
  const readOnly = Boolean(hero.data.deleted_at);
  const text = { skills: t.skills, forms: t.forms, game: t.game, dbErrors: t.dbErrors };

  return (
    <div className="flex flex-col gap-4">
      <FlashNotice params={await searchParams} t={t} />
      {readOnly ? <Banner tone="warning">{t.skills.lockedDeleted}</Banner> : null}
      <p className="text-sm text-muted">
        <span className="font-display text-lg font-bold text-ink">{skills.data.length}</span>/{SKILL_SLOTS.length} {t.skills.coverage}
      </p>
      {SKILL_SLOTS.map((slot) => {
        const row = bySlot.get(slot);
        return (
          <SkillCard
            // Remount whenever the stored row changes (save, delete, another admin's edit).
            key={`${slot}:${row?.id ?? 'empty'}:${row?.updated_at ?? ''}`}
            heroId={id}
            slot={slot}
            initial={row ? skillRowToValues(row) : emptySkillValues(slot)}
            skillId={row?.id ?? null}
            updatedAt={row?.updated_at ?? null}
            readOnly={readOnly}
            t={text}
            deleteForm={
              row ? (
                <form action={deleteSkillAction}>
                  <input type="hidden" name="hero_id" value={id} />
                  <input type="hidden" name="skill_id" value={row.id} />
                  <ConfirmSubmit label={t.skills.delete} question={t.skills.confirmDelete} confirmLabel={t.heroes.confirm} cancelLabel={t.forms.cancel} icon={<Trash2 aria-hidden className="size-4" />} />
                </form>
              ) : undefined
            }
          />
        );
      })}
    </div>
  );
}
