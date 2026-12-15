'use client';

import { GAME_PHASES, HERO_ROLES, LANES, SKILL_SLOTS, DIFFICULTIES, type SkillSlot } from '@abouelela/shared';
import { Plus, Save, Trash2, X } from 'lucide-react';
import { useActionState, useEffect, useRef, useState } from 'react';

import { CheckboxPills, FieldShell, FormSection, LocalizedField, Select, TextArea, TextInput, Toggle } from '@/components/form';
import { Banner } from '@/components/states';
import { cx } from '@/components/ui';
import type { Dictionary } from '@/lib/i18n';
import { hasErrorUnder } from '@/lib/forms';

import { createHeroAction, updateHeroAction, type HeroFormState } from '../actions';
import { BASE_STAT_KEYS, HERO_LIMITS, RATING_KEYS, TIERS, type HeroFormValues } from '../domain/heroForm';
import type { HeroFormOptions } from '../repository';

export interface HeroFormText {
  heroForm: Dictionary['heroForm'];
  forms: Dictionary['forms'];
  game: Dictionary['game'];
  dbErrors: Dictionary['dbErrors'];
}

type Props = {
  mode: 'create' | 'edit';
  initialValues: HeroFormValues;
  updatedAt: string | null;
  options: HeroFormOptions;
  locale: 'ar' | 'en';
  t: HeroFormText;
  /** Heroes in the trash are read-only until restored. */
  readOnly?: boolean;
};

export function HeroForm({ mode, initialValues, updatedAt, options, locale, t, readOnly = false }: Props) {
  const initial: HeroFormState = { status: 'idle', values: initialValues, errors: {}, dbError: null, updatedAt, nonce: 0 };
  const [state, action, pending] = useActionState(mode === 'create' ? createHeroAction : updateHeroAction, initial);
  const formRef = useRef<HTMLFormElement>(null);

  // After a rejected submit, move focus to the first invalid field.
  useEffect(() => {
    if (state.status !== 'invalid' && state.status !== 'error') return;
    // First invalid input, or the first error message for groups without one input (roles, combo steps).
    const first = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-field-error]');
    if (first) {
      if (first.matches('input, select, textarea')) first.focus();
      first.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } else {
      formRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }, [state.nonce, state.status]);

  return (
    <form ref={formRef} key={state.nonce} action={action} className="flex flex-col gap-5" noValidate>
      {mode === 'edit' ? (
        <>
          <input type="hidden" name="hero_id" value={state.values.id} />
          <input type="hidden" name="expected_updated_at" value={state.updatedAt ?? ''} />
        </>
      ) : null}

      {state.status === 'saved' ? <Banner tone="success">{t.forms.saved}</Banner> : null}
      {state.status === 'invalid' ? <Banner tone="danger">{t.forms.fixErrors}</Banner> : null}
      {state.status === 'error' && state.dbError ? <Banner tone="danger">{t.dbErrors[state.dbError]}</Banner> : null}

      <Fields values={state.values} errors={state.errors} mode={mode} options={options} locale={locale} t={t} readOnly={readOnly} />

      {!readOnly ? (
        <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-obsidian/90 px-4 py-3 backdrop-blur">
          <p className="text-xs text-faint">{t.heroForm.source}</p>
          <button
            type="submit"
            disabled={pending || options.gameVersions.length === 0}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-br from-primary-hover to-primary px-6 text-sm font-bold shadow-[0_8px_24px_-10px_rgb(124_58_237/0.9)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
          >
            <Save aria-hidden className="size-4" />
            {mode === 'create' ? (pending ? t.heroForm.creating : t.heroForm.create) : pending ? t.forms.saving : t.forms.save}
          </button>
        </div>
      ) : null}
    </form>
  );
}

function Fields({ values, errors, mode, options, locale, t, readOnly }: { values: HeroFormValues; errors: HeroFormState['errors']; mode: Props['mode']; options: HeroFormOptions; locale: Props['locale']; t: HeroFormText; readOnly: boolean }) {
  const m = t.forms.errors;
  const langs = { arabic: t.forms.arabic, english: t.forms.english };
  const f = t.heroForm;

  return (
    <fieldset disabled={readOnly} className="flex flex-col gap-5 disabled:opacity-70">
      <FormSection title={f.sections.identity}>
        <FieldShell label={f.id} hint={mode === 'create' ? f.idHint : f.idLocked} error={errors.id} messages={m} htmlFor="id">
          <TextInput
            id="id"
            name="id"
            dir="ltr"
            defaultValue={values.id}
            readOnly={mode === 'edit'}
            maxLength={64}
            autoCapitalize="off"
            autoComplete="off"
            spellCheck={false}
            placeholder="x-borg"
            error={errors.id}
            className={cx('font-mono', mode === 'edit' && 'cursor-not-allowed text-muted')}
          />
        </FieldShell>
        <LocalizedField name="name" label={f.name} values={{ en: values.nameEn, ar: values.nameAr }} errors={errors} errorKey="name" messages={m} labels={langs} maxLength={HERO_LIMITS.name} />
        <LocalizedField name="title" label={f.title} values={{ en: values.titleEn, ar: values.titleAr }} errors={errors} errorKey="title" messages={m} labels={langs} maxLength={HERO_LIMITS.title} />
      </FormSection>

      <FormSection title={f.sections.classification}>
        <FieldShell label={f.roles} hint={f.rolesHint} error={errors.roles} messages={m}>
          <CheckboxPills name="roles" selected={values.roles} error={errors.roles} options={HERO_ROLES.map((r) => ({ value: r, label: t.game.roles[r] }))} />
        </FieldShell>
        <FieldShell label={f.lanes} hint={f.lanesHint} error={errors.lanes} messages={m}>
          <CheckboxPills name="lanes" selected={values.lanes} error={errors.lanes} options={LANES.map((l) => ({ value: l, label: t.game.lanes[l] }))} />
        </FieldShell>
        <div className="grid gap-4 sm:grid-cols-3">
          <FieldShell label={f.difficulty} error={errors.difficulty} messages={m} htmlFor="difficulty">
            <Select id="difficulty" name="difficulty" defaultValue={values.difficulty} error={errors.difficulty}>
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {t.game.difficulty[d]}
                </option>
              ))}
            </Select>
          </FieldShell>
          <FieldShell label={f.tier} error={errors.tier} messages={m} htmlFor="tier">
            <Select id="tier" name="tier" defaultValue={values.tier} error={errors.tier} className="font-display">
              <option value="">{f.noTier}</option>
              {TIERS.map((tier) => (
                <option key={tier} value={tier}>
                  {tier}
                </option>
              ))}
            </Select>
          </FieldShell>
          <div className="flex items-end pb-2">
            <Toggle name="is_meta" label={f.isMeta} defaultChecked={values.isMeta} />
          </div>
        </div>
      </FormSection>

      <FormSection title={f.sections.overview}>
        <LocalizedField name="overview" label={f.overview} values={{ en: values.overviewEn, ar: values.overviewAr }} errors={errors} errorKey="overview" messages={m} labels={langs} multiline rows={5} maxLength={HERO_LIMITS.overview} />
        <SpecialtiesEditor initial={values.specialties} errors={errors} t={t} />
      </FormSection>

      <FormSection title={f.sections.ratings} description={f.ratingsHint}>
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {RATING_KEYS.map((key) => (
            <RatingSlider key={key} name={`rating_${key}`} label={t.game.ratings[key]} initial={values.ratings[key]} error={errors[`ratings.${key}`]} messages={m} />
          ))}
        </div>
      </FormSection>

      <FormSection title={f.sections.baseStats} description={f.baseStatsHint}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {BASE_STAT_KEYS.map((key) => (
            <FieldShell key={key} label={<span className="ltr-term">{t.game.stats[key]}</span>} error={errors[`baseStats.${key}`]} messages={m} htmlFor={`stat_${key}`}>
              <TextInput id={`stat_${key}`} name={`stat_${key}`} dir="ltr" inputMode="decimal" defaultValue={values.baseStats[key]} error={errors[`baseStats.${key}`]} className="font-display text-base" />
            </FieldShell>
          ))}
        </div>
      </FormSection>

      <FormSection title={f.sections.tips}>
        {GAME_PHASES.map((phase) => (
          <LocalizedField key={phase} name={`tip_${phase}`} label={t.game.phases[phase]} values={values.tips[phase]} errors={errors} errorKey={`tips.${phase}`} messages={m} labels={langs} multiline rows={3} maxLength={HERO_LIMITS.tip} />
        ))}
      </FormSection>

      <FormSection title={f.sections.combos} description={f.combosHint}>
        <CombosEditor initial={values.combos} errors={errors} t={t} />
      </FormSection>

      <FormSection title={f.sections.recommendations}>
        <FieldShell label={f.emblems} hint={options.emblems.length === 0 ? f.noOptions : undefined} messages={m}>
          <CheckboxPills name="emblems" selected={values.emblems} options={options.emblems.map((o) => ({ value: o.id, label: o.name[locale] || o.name.en }))} />
        </FieldShell>
        <FieldShell label={f.spells} hint={options.spells.length === 0 ? f.noOptions : undefined} messages={m}>
          <CheckboxPills name="spells" selected={values.spells} options={options.spells.map((o) => ({ value: o.id, label: o.name[locale] || o.name.en }))} />
        </FieldShell>
      </FormSection>

      <FormSection title={f.sections.media}>
        <FieldShell label={f.imageUrl} hint={f.imageUrlHint} error={errors.imageUrl} messages={m} htmlFor="image_url" optionalLabel={t.forms.optional}>
          <TextInput id="image_url" name="image_url" type="url" dir="ltr" defaultValue={values.imageUrl} placeholder="https://" error={errors.imageUrl} maxLength={500} />
        </FieldShell>
      </FormSection>

      <FormSection title={f.sections.publishing}>
        <FieldShell label={f.gameVersion} hint={options.gameVersions.length === 0 ? f.noVersions : undefined} error={errors.gameVersionId} messages={m} htmlFor="game_version_id">
          <Select id="game_version_id" name="game_version_id" defaultValue={values.gameVersionId} error={errors.gameVersionId} className="font-display sm:max-w-xs">
            {values.gameVersionId === '' ? <option value="" /> : null}
            {options.gameVersions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.id} — {v.name[locale] || v.name.en}
                {v.isCurrent ? ` (${f.current})` : ''}
              </option>
            ))}
          </Select>
        </FieldShell>
        <Toggle name="is_published" label={f.isPublished} hint={f.isPublishedHint} defaultChecked={values.isPublished} />
      </FormSection>
    </fieldset>
  );
}

function RatingSlider({ name, label, initial, error, messages }: { name: string; label: string; initial: string; error?: HeroFormState['errors'][string]; messages: HeroFormText['forms']['errors'] }) {
  const parsed = Number.parseInt(initial, 10);
  const [value, setValue] = useState(Number.isFinite(parsed) ? Math.min(100, Math.max(0, parsed)) : 50);
  return (
    <FieldShell label={label} error={error} messages={messages} htmlFor={name}>
      <div className="flex items-center gap-3">
        <input
          id={name}
          name={name}
          type="range"
          min={0}
          max={100}
          step={5}
          value={value}
          onChange={(e) => setValue(Number(e.target.value))}
          aria-invalid={error ? true : undefined}
          className="h-2 flex-1 cursor-pointer accent-primary"
        />
        <output htmlFor={name} className="w-10 text-end font-display text-lg font-bold text-gold-hi">
          {value}
        </output>
      </div>
    </FieldShell>
  );
}

let rowSeq = 0;
const rowKey = () => `row-${++rowSeq}`;

function SpecialtiesEditor({ initial, errors, t }: { initial: HeroFormValues['specialties']; errors: HeroFormState['errors']; t: HeroFormText }) {
  const [rows, setRows] = useState(() => initial.map((s) => ({ key: rowKey(), ...s })));
  const f = t.heroForm;
  const m = t.forms.errors;
  // Server-side indexes skip fully empty rows, so map errors through the non-empty rows.
  const indexes = new Map<string, number>();
  let n = 0;
  for (const r of rows) if (r.en.trim() || r.ar.trim()) indexes.set(r.key, n++);

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1.5 text-sm font-bold">{f.specialties}</legend>
      <p className="-mt-1 text-xs text-faint">{f.specialtiesHint}</p>
      {errors.specialties ? <p data-field-error className="text-xs font-semibold text-red-300">{m[errors.specialties]}</p> : null}
      {rows.map((row, i) => {
        const idx = indexes.get(row.key);
        const errAr = idx === undefined ? undefined : errors[`specialties.${idx}.ar`];
        const errEn = idx === undefined ? undefined : errors[`specialties.${idx}.en`];
        const update = (lang: 'en' | 'ar', v: string) => setRows((rs) => rs.map((r) => (r.key === row.key ? { ...r, [lang]: v } : r)));
        return (
          <div key={row.key} className="grid items-start gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <div>
              <TextInput name="specialty_ar" dir="rtl" lang="ar" value={row.ar} onChange={(e) => update('ar', e.target.value)} maxLength={HERO_LIMITS.specialty} placeholder={t.forms.arabic} aria-label={`${f.specialties} ${i + 1} (${t.forms.arabic})`} error={errAr} />
              {errAr ? <p data-field-error className="mt-1 text-xs font-semibold text-red-300">{m[errAr]}</p> : null}
            </div>
            <div>
              <TextInput name="specialty_en" dir="ltr" lang="en" value={row.en} onChange={(e) => update('en', e.target.value)} maxLength={HERO_LIMITS.specialty} placeholder={t.forms.english} aria-label={`${f.specialties} ${i + 1} (${t.forms.english})`} error={errEn} />
              {errEn ? <p data-field-error className="mt-1 text-xs font-semibold text-red-300">{m[errEn]}</p> : null}
            </div>
            <button type="button" onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))} aria-label={f.remove} title={f.remove} className="inline-flex size-11 items-center justify-center rounded-xl border border-line text-muted hover:border-danger/60 hover:text-red-200">
              <Trash2 aria-hidden className="size-4" />
            </button>
          </div>
        );
      })}
      {rows.length < HERO_LIMITS.specialties ? (
        <button type="button" onClick={() => setRows((rs) => [...rs, { key: rowKey(), en: '', ar: '' }])} className="inline-flex h-10 w-fit items-center gap-2 rounded-xl border border-dashed border-primary/50 px-4 text-sm font-semibold text-violet-200 hover:bg-primary/10">
          <Plus aria-hidden className="size-4" />
          {f.addSpecialty}
        </button>
      ) : null}
    </fieldset>
  );
}

function CombosEditor({ initial, errors, t }: { initial: HeroFormValues['combos']; errors: HeroFormState['errors']; t: HeroFormText }) {
  const [rows, setRows] = useState(() => initial.map((c) => ({ key: rowKey(), ...c })));
  const f = t.heroForm;
  const m = t.forms.errors;
  const indexes = new Map<string, number>();
  let n = 0;
  for (const r of rows) if (r.sequence.length > 0 || r.en.trim() || r.ar.trim()) indexes.set(r.key, n++);
  const update = (key: string, patch: Partial<(typeof rows)[number]>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <div className="flex flex-col gap-4">
      {errors.combos ? <p data-field-error className="text-xs font-semibold text-red-300">{m[errors.combos]}</p> : null}
      {rows.map((row, i) => {
        const idx = indexes.get(row.key);
        const err = (path: string) => (idx === undefined ? undefined : errors[`combos.${idx}.${path}`]);
        const seqError = err('sequence');
        return (
          <div key={row.key} className={cx('flex flex-col gap-3 rounded-xl border bg-obsidian/40 p-4', idx !== undefined && hasErrorUnder(errors, `combos.${idx}`) ? 'border-danger/50' : 'border-line')}>
            <input type="hidden" name="combo_sequence" value={row.sequence.join(' ')} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-sm font-bold text-gold-hi">#{i + 1}</span>
              <button type="button" onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-muted hover:text-red-200">
                <Trash2 aria-hidden className="size-3.5" />
                {f.remove}
              </button>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-muted">{f.comboSteps}</span>
              <div dir="ltr" className="flex flex-wrap items-center gap-1.5">
                {row.sequence.map((slot, j) => (
                  <span key={`${slot}-${j}`} className="inline-flex items-center gap-1">
                    {j > 0 ? <span aria-hidden className="text-faint">→</span> : null}
                    <span className="inline-flex h-8 items-center rounded-lg border border-primary/50 bg-primary/15 px-2.5 font-display text-sm font-bold">{t.game.slotShort[slot as SkillSlot] ?? slot}</span>
                  </span>
                ))}
                {row.sequence.length < HERO_LIMITS.comboSlots ? (
                  <select
                    aria-label={f.addStep}
                    value=""
                    onChange={(e) => e.target.value && update(row.key, { sequence: [...row.sequence, e.target.value] })}
                    className="h-8 rounded-lg border border-dashed border-line bg-surface/60 px-2 text-xs font-semibold text-muted"
                  >
                    <option value="">+ {f.addStep}</option>
                    {SKILL_SLOTS.map((s) => (
                      <option key={s} value={s}>
                        {t.game.slots[s]}
                      </option>
                    ))}
                  </select>
                ) : null}
                {row.sequence.length > 0 ? (
                  <button type="button" onClick={() => update(row.key, { sequence: [] })} aria-label={f.clearSteps} title={f.clearSteps} className="inline-flex size-8 items-center justify-center rounded-lg text-faint hover:text-red-200">
                    <X aria-hidden className="size-4" />
                  </button>
                ) : null}
              </div>
              {seqError ? <p data-field-error className="text-xs font-semibold text-red-300">{m[seqError]}</p> : null}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="text-xs text-faint">
                  {f.comboDescription} · {t.forms.arabic}
                </span>
                <TextArea name="combo_ar" dir="rtl" lang="ar" rows={2} value={row.ar} onChange={(e) => update(row.key, { ar: e.target.value })} maxLength={HERO_LIMITS.comboDescription} error={err('description.ar')} />
                {err('description.ar') ? <span data-field-error className="text-xs font-semibold text-red-300">{m[err('description.ar')!]}</span> : null}
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-faint">
                  {f.comboDescription} · {t.forms.english}
                </span>
                <TextArea name="combo_en" dir="ltr" lang="en" rows={2} value={row.en} onChange={(e) => update(row.key, { en: e.target.value })} maxLength={HERO_LIMITS.comboDescription} error={err('description.en')} />
                {err('description.en') ? <span data-field-error className="text-xs font-semibold text-red-300">{m[err('description.en')!]}</span> : null}
              </label>
            </div>
          </div>
        );
      })}
      {rows.length < HERO_LIMITS.combos ? (
        <button type="button" onClick={() => setRows((rs) => [...rs, { key: rowKey(), sequence: [], en: '', ar: '' }])} className="inline-flex h-10 w-fit items-center gap-2 rounded-xl border border-dashed border-primary/50 px-4 text-sm font-semibold text-violet-200 hover:bg-primary/10">
          <Plus aria-hidden className="size-4" />
          {f.addCombo}
        </button>
      ) : null}
    </div>
  );
}
