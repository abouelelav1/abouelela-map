'use client';

import type { SkillSlot } from '@abouelela/shared';
import { PenLine, Save } from 'lucide-react';
import { useActionState, useState, type ReactNode } from 'react';

import { FieldShell, LocalizedField, TextInput } from '@/components/form';
import { Banner } from '@/components/states';
import { cx } from '@/components/ui';
import type { Dictionary } from '@/lib/i18n';

import { saveSkillAction, type SkillFormState } from '../actions';
import { SKILL_LIMITS, type SkillFormValues } from '../domain/skillForm';

export interface SkillCardText {
  skills: Dictionary['skills'];
  forms: Dictionary['forms'];
  game: Dictionary['game'];
  dbErrors: Dictionary['dbErrors'];
}

/**
 * One skill slot. Existing skills open as an editor; empty slots show a call to action first.
 * `deleteForm` is rendered outside the edit form (forms cannot nest).
 */
export function SkillCard({
  heroId,
  slot,
  initial,
  skillId,
  updatedAt,
  readOnly,
  deleteForm,
  t,
}: {
  heroId: string;
  slot: SkillSlot;
  initial: SkillFormValues;
  skillId: string | null;
  updatedAt: string | null;
  readOnly: boolean;
  deleteForm?: ReactNode;
  t: SkillCardText;
}) {
  const start: SkillFormState = { status: 'idle', values: initial, errors: {}, dbError: null, skillId, updatedAt, nonce: 0 };
  const [state, action, pending] = useActionState(saveSkillAction, start);
  const [open, setOpen] = useState(skillId !== null);
  const m = t.forms.errors;
  const exists = state.skillId !== null;

  return (
    <article id={`skill-${slot}`} className={cx('card-plain flex scroll-mt-6 flex-col gap-4 p-5', !exists && 'border-dashed')}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className={cx('inline-flex h-10 min-w-12 items-center justify-center rounded-xl border px-2 font-display text-base font-bold', exists ? 'border-primary/60 bg-primary/15 text-ink' : 'border-line text-faint')}>
            {t.game.slotShort[slot]}
          </span>
          <div>
            <h2 className="text-base font-bold">{t.game.slots[slot]}</h2>
            <p className="text-xs text-faint">{exists ? <span className="ltr-term font-mono">{state.skillId}</span> : t.skills.emptySlot}</p>
          </div>
        </div>
        {exists && !readOnly ? deleteForm : null}
      </header>

      {!open && !readOnly ? (
        <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 w-fit items-center gap-2 rounded-xl border border-dashed border-primary/50 px-4 text-sm font-semibold text-violet-200 hover:bg-primary/10">
          <PenLine aria-hidden className="size-4" />
          {t.skills.add}
        </button>
      ) : null}

      {open || (readOnly && exists) ? (
        <form key={state.nonce} action={action} className="flex flex-col gap-4" noValidate>
          <input type="hidden" name="hero_id" value={heroId} />
          <input type="hidden" name="slot" value={slot} />
          <input type="hidden" name="skill_id" value={state.skillId ?? ''} />
          <input type="hidden" name="expected_updated_at" value={state.updatedAt ?? ''} />

          {state.status === 'invalid' ? <Banner tone="danger">{t.forms.fixErrors}</Banner> : null}
          {state.status === 'error' && state.dbError ? <Banner tone="danger">{t.dbErrors[state.dbError]}</Banner> : null}

          <fieldset disabled={readOnly} className="flex flex-col gap-4 disabled:opacity-70">
            <LocalizedField
              name="name"
              idPrefix={`${slot}-`}
              label={t.skills.name}
              values={{ en: state.values.nameEn, ar: state.values.nameAr }}
              errors={state.errors}
              errorKey="name"
              messages={m}
              labels={{ arabic: t.forms.arabic, english: t.forms.english }}
              maxLength={SKILL_LIMITS.name}
            />
            <LocalizedField
              name="description"
              idPrefix={`${slot}-`}
              label={t.skills.description}
              values={{ en: state.values.descriptionEn, ar: state.values.descriptionAr }}
              errors={state.errors}
              errorKey="description"
              messages={m}
              labels={{ arabic: t.forms.arabic, english: t.forms.english }}
              multiline
              rows={4}
              maxLength={SKILL_LIMITS.description}
            />
            <div className="grid gap-4 sm:grid-cols-3">
              <FieldShell label={t.skills.cooldown} error={state.errors.cooldown} messages={m} htmlFor={`${slot}-cooldown`} optionalLabel={t.forms.optional}>
                <TextInput id={`${slot}-cooldown`} name="cooldown" dir="ltr" inputMode="decimal" defaultValue={state.values.cooldown} error={state.errors.cooldown} className="font-display text-base" />
              </FieldShell>
              <FieldShell label={t.skills.manaCost} error={state.errors.manaCost} messages={m} htmlFor={`${slot}-mana`} optionalLabel={t.forms.optional}>
                <TextInput id={`${slot}-mana`} name="mana_cost" dir="ltr" inputMode="numeric" defaultValue={state.values.manaCost} error={state.errors.manaCost} className="font-display text-base" />
              </FieldShell>
              <FieldShell label={t.skills.tags} hint={t.skills.tagsHint} error={state.errors.tags} messages={m} htmlFor={`${slot}-tags`} optionalLabel={t.forms.optional}>
                <TextInput id={`${slot}-tags`} name="tags" dir="ltr" defaultValue={state.values.tags} error={state.errors.tags} autoCapitalize="off" spellCheck={false} />
              </FieldShell>
            </div>
          </fieldset>

          {!readOnly ? (
            <div className="flex justify-end">
              <button type="submit" disabled={pending} className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-br from-primary-hover to-primary px-5 text-sm font-bold transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60">
                <Save aria-hidden className="size-4" />
                {pending ? t.forms.saving : t.skills.save}
              </button>
            </div>
          ) : null}
        </form>
      ) : null}
    </article>
  );
}
