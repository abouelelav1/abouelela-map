'use client';

import { LANES } from '@abouelela/shared';
import { Plus, Save } from 'lucide-react';
import { useActionState } from 'react';

import { FieldShell, LocalizedField, Select, Toggle } from '@/components/form';
import { Banner } from '@/components/states';
import type { Dictionary } from '@/lib/i18n';

import { createBuildAction, updateBuildAction, type BuildFormState } from '../actions';
import { BUILD_LIMITS, type BuildFormValues } from '../domain/buildForm';
import type { BuildOptions } from '../repository';

export interface BuildFormText {
  builds: Dictionary['builds'];
  forms: Dictionary['forms'];
  game: Pick<Dictionary['game'], 'lanes'>;
  dbErrors: Dictionary['dbErrors'];
  heroForm: Pick<Dictionary['heroForm'], 'current'>;
}

type Props = {
  mode: 'create' | 'edit';
  buildId?: string;
  updatedAt?: string;
  initialValues: BuildFormValues;
  options: BuildOptions;
  locale: 'ar' | 'en';
  t: BuildFormText;
  idPrefix?: string;
};

export function BuildFormCard({ mode, buildId, updatedAt, initialValues, options, locale, t, idPrefix = '' }: Props) {
  const initial: BuildFormState = { status: 'idle', values: initialValues, errors: {}, dbError: null, nonce: 0 };
  const [state, action, pending] = useActionState(mode === 'create' ? createBuildAction : updateBuildAction, initial);
  const m = t.forms.errors;
  const langs = { arabic: t.forms.arabic, english: t.forms.english };

  return (
    <form key={state.nonce} action={action} className="flex flex-col gap-4" noValidate>
      {mode === 'edit' && buildId ? (
        <>
          <input type="hidden" name="build_id" value={buildId} />
          <input type="hidden" name="expected_updated_at" value={updatedAt ?? ''} />
        </>
      ) : null}

      {state.status === 'invalid' ? <Banner tone="danger">{t.forms.fixErrors}</Banner> : null}
      {state.status === 'error' && state.dbError ? <Banner tone="danger">{t.dbErrors[state.dbError]}</Banner> : null}

      <div className="grid gap-4 md:grid-cols-2">
        <FieldShell label={t.builds.hero} error={state.errors.heroId} messages={m} htmlFor={`${idPrefix}hero_id`}>
          <Select id={`${idPrefix}hero_id`} name="hero_id" defaultValue={state.values.heroId} error={state.errors.heroId}>
            <option value="">{t.builds.selectHero}</option>
            {options.heroes.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name[locale]} ({h.id})
              </option>
            ))}
          </Select>
        </FieldShell>

        <FieldShell label={t.builds.lane} optionalLabel={t.forms.optional} error={state.errors.lane} messages={m} htmlFor={`${idPrefix}lane`}>
          <Select id={`${idPrefix}lane`} name="lane" defaultValue={state.values.lane} error={state.errors.lane}>
            <option value="">{t.builds.noLane}</option>
            {LANES.map((lane) => (
              <option key={lane} value={lane}>
                {t.game.lanes[lane]}
              </option>
            ))}
          </Select>
        </FieldShell>
      </div>

      <LocalizedField
        idPrefix={idPrefix}
        name="title"
        label={t.builds.titleField}
        values={{ en: state.values.titleEn, ar: state.values.titleAr }}
        errors={state.errors}
        errorKey="title"
        messages={m}
        labels={langs}
        maxLength={BUILD_LIMITS.title}
      />

      <LocalizedField
        idPrefix={idPrefix}
        name="notes"
        label={`${t.builds.notes} (${t.forms.optional})`}
        values={{ en: state.values.notesEn, ar: state.values.notesAr }}
        errors={state.errors}
        errorKey="notes"
        messages={m}
        labels={langs}
        multiline
        rows={2}
        maxLength={BUILD_LIMITS.notes}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <FieldShell label={t.builds.emblem} optionalLabel={t.forms.optional} error={state.errors.emblemId} messages={m} htmlFor={`${idPrefix}emblem_id`}>
          <Select id={`${idPrefix}emblem_id`} name="emblem_id" defaultValue={state.values.emblemId} error={state.errors.emblemId}>
            <option value="">{t.builds.noEmblem}</option>
            {options.emblems.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name[locale]}
              </option>
            ))}
          </Select>
        </FieldShell>

        <FieldShell label={t.builds.battleSpell} optionalLabel={t.forms.optional} error={state.errors.battleSpellId} messages={m} htmlFor={`${idPrefix}battle_spell_id`}>
          <Select id={`${idPrefix}battle_spell_id`} name="battle_spell_id" defaultValue={state.values.battleSpellId} error={state.errors.battleSpellId}>
            <option value="">{t.builds.noSpell}</option>
            {options.spells.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name[locale]}
              </option>
            ))}
          </Select>
        </FieldShell>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold text-ink">{t.builds.itemsTitle}</p>
        {state.errors.itemIds ? (
          <p data-field-error className="text-xs font-semibold text-red-300">
            {m[state.errors.itemIds]}
          </p>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {([0, 1, 2, 3, 4, 5] as const).map((idx) => (
            <FieldShell
              key={idx}
              label={`${t.builds.slotLabel} ${idx + 1}`}
              error={state.errors[`itemIds.${idx}`]}
              messages={m}
              htmlFor={`${idPrefix}item_${idx + 1}`}
            >
              <Select
                id={`${idPrefix}item_${idx + 1}`}
                name={`item_${idx + 1}`}
                defaultValue={state.values.itemIds[idx]}
                error={state.errors[`itemIds.${idx}`]}
              >
                <option value="">{t.builds.selectItem}</option>
                {options.items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.name[locale]} ({it.id})
                  </option>
                ))}
              </Select>
            </FieldShell>
          ))}
        </div>
      </div>

      <div className="grid items-end gap-4 sm:grid-cols-2">
        <FieldShell label={t.builds.gameVersion} error={state.errors.gameVersionId} messages={m} htmlFor={`${idPrefix}game_version_id`}>
          <Select id={`${idPrefix}game_version_id`} name="game_version_id" defaultValue={state.values.gameVersionId} error={state.errors.gameVersionId}>
            {options.gameVersions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.id} — {v.name[locale]} {v.isCurrent ? `(${t.heroForm.current})` : ''}
              </option>
            ))}
          </Select>
        </FieldShell>

        <div className="pb-2">
          <Toggle name="is_public" label={t.builds.isPublic} defaultChecked={state.values.isPublic} />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={pending || options.heroes.length === 0 || options.items.length < 6 || options.gameVersions.length === 0}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-br from-primary-hover to-primary px-5 text-sm font-bold shadow-[0_8px_24px_-10px_rgb(124_58_237/0.9)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
        >
          {mode === 'create' ? <Plus aria-hidden className="size-4" /> : <Save aria-hidden className="size-4" />}
          {mode === 'create' ? (pending ? t.builds.creating : t.builds.create) : pending ? t.forms.saving : t.builds.save}
        </button>
      </div>
    </form>
  );
}
