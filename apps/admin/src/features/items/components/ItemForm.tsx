'use client';

import { ITEM_CATEGORIES, STAT_KEYS } from '@abouelela/shared';
import { Plus, Save, Trash2 } from 'lucide-react';
import { useActionState, useEffect, useRef, useState } from 'react';

import { FieldShell, FormSection, LocalizedField, Select, TextInput, Toggle } from '@/components/form';
import { Banner } from '@/components/states';
import { cx } from '@/components/ui';
import type { GameVersionOption } from '@/features/heroes/repository';
import type { Dictionary } from '@/lib/i18n';

import { createItemAction, updateItemAction, type ItemFormState } from '../actions';
import { ITEM_LIMITS, ITEM_STAT_UNITS, ITEM_TIERS, type ItemFormValues, type ItemStatFormRow } from '../domain/itemForm';

export interface ItemFormText {
  items: Dictionary['items'];
  forms: Dictionary['forms'];
  game: Dictionary['game'];
  dbErrors: Dictionary['dbErrors'];
  heroForm: Pick<Dictionary['heroForm'], 'current' | 'noVersions'>;
}

type Props = {
  mode: 'create' | 'edit';
  initialValues: ItemFormValues;
  updatedAt: string | null;
  gameVersions: GameVersionOption[];
  locale: 'ar' | 'en';
  t: ItemFormText;
};

export function ItemForm({ mode, initialValues, updatedAt, gameVersions, locale, t }: Props) {
  const initial: ItemFormState = { status: 'idle', values: initialValues, errors: {}, dbError: null, updatedAt, nonce: 0 };
  const [state, action, pending] = useActionState(mode === 'create' ? createItemAction : updateItemAction, initial);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.status !== 'invalid' && state.status !== 'error') return;
    const first = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-field-error]');
    if (first) {
      if (first.matches('input, select, textarea')) first.focus();
      first.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [state.nonce, state.status]);

  return (
    <form ref={formRef} key={state.nonce} action={action} className="flex flex-col gap-5" noValidate>
      {mode === 'edit' ? (
        <>
          <input type="hidden" name="item_id" value={state.values.id} />
          <input type="hidden" name="expected_updated_at" value={state.updatedAt ?? ''} />
        </>
      ) : null}

      {state.status === 'saved' ? <Banner tone="success">{t.forms.saved}</Banner> : null}
      {state.status === 'invalid' ? <Banner tone="danger">{t.forms.fixErrors}</Banner> : null}
      {state.status === 'error' && state.dbError ? <Banner tone="danger">{t.dbErrors[state.dbError]}</Banner> : null}

      <ItemFields values={state.values} errors={state.errors} mode={mode} gameVersions={gameVersions} locale={locale} t={t} />

      <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-line bg-obsidian/90 px-4 py-3 backdrop-blur">
        <button
          type="submit"
          disabled={pending || gameVersions.length === 0}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-br from-primary-hover to-primary px-6 text-sm font-bold shadow-[0_8px_24px_-10px_rgb(124_58_237/0.9)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
        >
          <Save aria-hidden className="size-4" />
          {mode === 'create' ? (pending ? t.items.creating : t.items.create) : pending ? t.forms.saving : t.forms.save}
        </button>
      </div>
    </form>
  );
}

function ItemFields({
  values,
  errors,
  mode,
  gameVersions,
  locale,
  t,
}: {
  values: ItemFormValues;
  errors: ItemFormState['errors'];
  mode: Props['mode'];
  gameVersions: GameVersionOption[];
  locale: Props['locale'];
  t: ItemFormText;
}) {
  const m = t.forms.errors;
  const langs = { arabic: t.forms.arabic, english: t.forms.english };
  const [stats, setStats] = useState<ItemStatFormRow[]>(values.stats);

  return (
    <div className="flex flex-col gap-5">
      <FormSection title={t.items.sections.identity}>
        <FieldShell label={t.items.id} hint={mode === 'create' ? t.items.idHint : t.items.idLocked} error={errors.id} messages={m} htmlFor="id">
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
            placeholder="blade-of-despair"
            error={errors.id}
            className={cx('font-mono', mode === 'edit' && 'cursor-not-allowed text-muted')}
          />
        </FieldShell>

        <LocalizedField
          name="name"
          label={t.items.name}
          values={{ en: values.nameEn, ar: values.nameAr }}
          errors={errors}
          errorKey="name"
          messages={m}
          labels={langs}
          maxLength={ITEM_LIMITS.name}
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <FieldShell label={t.items.category} error={errors.category} messages={m} htmlFor="category">
            <Select id="category" name="category" defaultValue={values.category} error={errors.category}>
              {ITEM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t.game.itemCategories[c]}
                </option>
              ))}
            </Select>
          </FieldShell>

          <FieldShell label={t.items.tier} error={errors.tier} messages={m} htmlFor="tier">
            <Select id="tier" name="tier" defaultValue={values.tier} error={errors.tier}>
              {ITEM_TIERS.map((tier) => {
                const key = String(tier) as '1' | '2' | '3';
                return (
                  <option key={tier} value={key}>
                    {t.game.itemTiers[key]}
                  </option>
                );
              })}
            </Select>
          </FieldShell>

          <FieldShell label={t.items.price} error={errors.price} messages={m} htmlFor="price">
            <TextInput id="price" name="price" type="number" min={0} max={ITEM_LIMITS.priceMax} dir="ltr" defaultValue={values.price} error={errors.price} />
          </FieldShell>
        </div>

        <FieldShell
          label={t.items.imageUrl}
          hint={t.items.imageUrlHint}
          optionalLabel={t.forms.optional}
          error={errors.imageUrl}
          messages={m}
          htmlFor="image_url"
        >
          <TextInput id="image_url" name="image_url" dir="ltr" defaultValue={values.imageUrl} maxLength={ITEM_LIMITS.imageUrl} error={errors.imageUrl} placeholder="https://…" />
        </FieldShell>
      </FormSection>

      <FormSection title={t.items.sections.stats} description={t.items.statsHint}>
        <div className="flex flex-col gap-3">
          {stats.map((row, idx) => (
            <div key={idx} className="grid items-end gap-3 rounded-xl border border-line/70 bg-obsidian/40 p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
              <FieldShell label={t.items.statKey} error={errors[`stats.${idx}.stat`]} messages={m}>
                <Select name="stat_key" defaultValue={row.stat} error={errors[`stats.${idx}.stat`]}>
                  {STAT_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </Select>
              </FieldShell>
              <FieldShell label={t.items.statValue} error={errors[`stats.${idx}.value`]} messages={m}>
                <TextInput name="stat_value" type="number" step="0.01" dir="ltr" defaultValue={row.value} error={errors[`stats.${idx}.value`]} />
              </FieldShell>
              <FieldShell label={t.items.statUnit} error={errors[`stats.${idx}.unit`]} messages={m}>
                <Select name="stat_unit" defaultValue={row.unit} error={errors[`stats.${idx}.unit`]}>
                  {ITEM_STAT_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {t.game.statUnits[u]}
                    </option>
                  ))}
                </Select>
              </FieldShell>
              <button
                type="button"
                onClick={() => setStats((cur) => cur.filter((_, i) => i !== idx))}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-danger/40 bg-danger/10 px-3 text-xs font-bold text-red-200 hover:bg-danger/20"
              >
                <Trash2 aria-hidden className="size-3.5" />
                {t.items.removeStat}
              </button>
            </div>
          ))}
          <div>
            <button
              type="button"
              disabled={stats.length >= ITEM_LIMITS.stats}
              onClick={() => setStats((cur) => [...cur, { stat: 'physical_attack', value: '', unit: 'flat' }])}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface/60 px-4 text-xs font-bold hover:border-primary/60 disabled:opacity-50"
            >
              <Plus aria-hidden className="size-3.5" />
              {t.items.addStat}
            </button>
          </div>
        </div>
      </FormSection>

      <FormSection title={t.items.sections.passive} description={t.items.passiveHint}>
        <LocalizedField
          name="passive_name"
          label={t.items.passiveName}
          values={{ en: values.passiveNameEn, ar: values.passiveNameAr }}
          errors={errors}
          errorKey="passive.name"
          messages={m}
          labels={langs}
          maxLength={ITEM_LIMITS.passiveName}
        />
        <LocalizedField
          name="passive_description"
          label={t.items.passiveDescription}
          values={{ en: values.passiveDescriptionEn, ar: values.passiveDescriptionAr }}
          errors={errors}
          errorKey="passive.description"
          messages={m}
          labels={langs}
          multiline
          rows={3}
          maxLength={ITEM_LIMITS.passiveDescription}
        />
      </FormSection>

      <FormSection title={t.items.sections.guidance}>
        <LocalizedField
          name="when_to_buy"
          label={t.items.whenToBuy}
          values={{ en: values.whenToBuyEn, ar: values.whenToBuyAr }}
          errors={errors}
          errorKey="whenToBuy"
          messages={m}
          labels={langs}
          multiline
          rows={3}
          maxLength={ITEM_LIMITS.guidance}
        />
        <LocalizedField
          name="when_not_to_buy"
          label={t.items.whenNotToBuy}
          values={{ en: values.whenNotToBuyEn, ar: values.whenNotToBuyAr }}
          errors={errors}
          errorKey="whenNotToBuy"
          messages={m}
          labels={langs}
          multiline
          rows={3}
          maxLength={ITEM_LIMITS.guidance}
        />
      </FormSection>

      <FormSection title={t.items.sections.publishing}>
        <FieldShell
          label={t.items.gameVersion}
          hint={gameVersions.length === 0 ? t.heroForm.noVersions : undefined}
          error={errors.gameVersionId}
          messages={m}
          htmlFor="game_version_id"
        >
          <Select id="game_version_id" name="game_version_id" defaultValue={values.gameVersionId} error={errors.gameVersionId}>
            {gameVersions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.id} — {v.name[locale]} {v.isCurrent ? `(${t.heroForm.current})` : ''}
              </option>
            ))}
          </Select>
        </FieldShell>
        <Toggle name="is_published" label={t.items.isPublished} hint={t.items.isPublishedHint} defaultChecked={values.isPublished} />
      </FormSection>
    </div>
  );
}
