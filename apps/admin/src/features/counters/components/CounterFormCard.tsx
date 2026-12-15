'use client';

import { Plus, Save } from 'lucide-react';
import { useActionState } from 'react';

import { FieldShell, LocalizedField, Select, TextInput, Toggle } from '@/components/form';
import { Banner } from '@/components/states';
import type { Dictionary } from '@/lib/i18n';

import { createCounterAction, updateCounterAction, type CounterFormState } from '../actions';
import { COUNTER_DATA_SOURCES, COUNTER_LIMITS, type CounterFormValues } from '../domain/counterForm';
import type { CounterOptions } from '../repository';

export interface CounterFormText {
  counters: Dictionary['counters'];
  forms: Dictionary['forms'];
  game: Pick<Dictionary['game'], 'dataSources'>;
  dbErrors: Dictionary['dbErrors'];
  heroForm: Pick<Dictionary['heroForm'], 'current'>;
}

type Props = {
  mode: 'create' | 'edit';
  counterId?: string;
  updatedAt?: string;
  initialValues: CounterFormValues;
  options: CounterOptions;
  locale: 'ar' | 'en';
  t: CounterFormText;
  idPrefix?: string;
};

export function CounterFormCard({ mode, counterId, updatedAt, initialValues, options, locale, t, idPrefix = '' }: Props) {
  const initial: CounterFormState = { status: 'idle', values: initialValues, errors: {}, dbError: null, nonce: 0 };
  const [state, action, pending] = useActionState(mode === 'create' ? createCounterAction : updateCounterAction, initial);
  const m = t.forms.errors;
  const langs = { arabic: t.forms.arabic, english: t.forms.english };

  return (
    <form key={state.nonce} action={action} className="flex flex-col gap-4" noValidate>
      {mode === 'edit' && counterId ? (
        <>
          <input type="hidden" name="counter_id" value={counterId} />
          <input type="hidden" name="expected_updated_at" value={updatedAt ?? ''} />
        </>
      ) : null}

      {state.status === 'invalid' ? <Banner tone="danger">{t.forms.fixErrors}</Banner> : null}
      {state.status === 'error' && state.dbError ? <Banner tone="danger">{t.dbErrors[state.dbError]}</Banner> : null}

      <div className="grid gap-4 md:grid-cols-3">
        <FieldShell label={t.counters.targetHero} error={state.errors.heroId} messages={m} htmlFor={`${idPrefix}hero_id`}>
          <Select id={`${idPrefix}hero_id`} name="hero_id" defaultValue={state.values.heroId} error={state.errors.heroId}>
            <option value="">{t.counters.selectHero}</option>
            {options.heroes.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name[locale]} ({h.id})
              </option>
            ))}
          </Select>
        </FieldShell>

        <FieldShell label={t.counters.counterHero} error={state.errors.counterHeroId} messages={m} htmlFor={`${idPrefix}counter_hero_id`}>
          <Select id={`${idPrefix}counter_hero_id`} name="counter_hero_id" defaultValue={state.values.counterHeroId} error={state.errors.counterHeroId}>
            <option value="">{t.counters.selectHero}</option>
            {options.heroes.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name[locale]} ({h.id})
              </option>
            ))}
          </Select>
        </FieldShell>

        <FieldShell label={t.counters.effectiveness} error={state.errors.effectiveness} messages={m} htmlFor={`${idPrefix}effectiveness`}>
          <TextInput
            id={`${idPrefix}effectiveness`}
            name="effectiveness"
            type="number"
            min={0}
            max={100}
            dir="ltr"
            defaultValue={state.values.effectiveness}
            error={state.errors.effectiveness}
          />
        </FieldShell>
      </div>

      <LocalizedField
        idPrefix={idPrefix}
        name="reason"
        label={t.counters.reason}
        values={{ en: state.values.reasonEn, ar: state.values.reasonAr }}
        errors={state.errors}
        errorKey="reason"
        messages={m}
        labels={langs}
        multiline
        rows={2}
        maxLength={COUNTER_LIMITS.reason}
      />

      <LocalizedField
        idPrefix={idPrefix}
        name="mistakes"
        label={`${t.counters.mistakesToAvoid} (${t.forms.optional})`}
        values={{ en: state.values.mistakesEn, ar: state.values.mistakesAr }}
        errors={state.errors}
        errorKey="mistakesToAvoid"
        messages={m}
        labels={langs}
        multiline
        rows={2}
        maxLength={COUNTER_LIMITS.mistakes}
      />

      <div className="grid items-end gap-4 sm:grid-cols-3">
        <FieldShell label={t.counters.dataSource} error={state.errors.dataSource} messages={m} htmlFor={`${idPrefix}data_source`}>
          <Select id={`${idPrefix}data_source`} name="data_source" defaultValue={state.values.dataSource} error={state.errors.dataSource}>
            {COUNTER_DATA_SOURCES.map((ds) => (
              <option key={ds} value={ds}>
                {t.game.dataSources[ds]}
              </option>
            ))}
          </Select>
        </FieldShell>

        <FieldShell label={t.counters.gameVersion} error={state.errors.gameVersionId} messages={m} htmlFor={`${idPrefix}game_version_id`}>
          <Select id={`${idPrefix}game_version_id`} name="game_version_id" defaultValue={state.values.gameVersionId} error={state.errors.gameVersionId}>
            {options.gameVersions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.id} — {v.name[locale]} {v.isCurrent ? `(${t.heroForm.current})` : ''}
              </option>
            ))}
          </Select>
        </FieldShell>

        <div className="pb-2">
          <Toggle name="is_published" label={t.counters.isPublished} defaultChecked={state.values.isPublished} />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={pending || options.heroes.length < 2 || options.gameVersions.length === 0}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-br from-primary-hover to-primary px-5 text-sm font-bold shadow-[0_8px_24px_-10px_rgb(124_58_237/0.9)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
        >
          {mode === 'create' ? <Plus aria-hidden className="size-4" /> : <Save aria-hidden className="size-4" />}
          {mode === 'create' ? (pending ? t.counters.creating : t.counters.create) : pending ? t.forms.saving : t.counters.save}
        </button>
      </div>
    </form>
  );
}
