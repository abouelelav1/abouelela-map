import type { ComponentProps, ReactNode } from 'react';

import type { FieldError } from '@/lib/forms';

import { cx } from './ui';

/**
 * Form building blocks shared by every editor. Plain components (no hooks), usable from server
 * and client components. Arabic inputs are always right-to-left and English inputs left-to-right,
 * whatever the interface language.
 */

export type ErrorMessages = Record<FieldError, string>;

const INPUT =
  'w-full rounded-xl border bg-obsidian/80 px-3.5 text-sm text-ink outline-none transition placeholder:text-faint focus:border-primary focus:ring-2 focus:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-60';

const border = (error?: FieldError) => (error ? 'border-danger/70' : 'border-line');

export function FieldShell({
  label,
  hint,
  error,
  messages,
  htmlFor,
  children,
  className,
  optionalLabel,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: FieldError;
  messages: ErrorMessages;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
  optionalLabel?: string;
}) {
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="flex items-baseline gap-2 text-sm font-semibold text-muted">
        {label}
        {optionalLabel ? <span className="text-[11px] font-normal text-faint">({optionalLabel})</span> : null}
      </label>
      {children}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-error` : undefined} data-field-error className="text-xs font-semibold text-red-300">
          {messages[error]}
        </p>
      ) : hint ? (
        <p className="text-xs text-faint">{hint}</p>
      ) : null}
    </div>
  );
}

type InputProps = Omit<ComponentProps<'input'>, 'className'> & { error?: FieldError; className?: string };

export function TextInput({ error, className, id, ...props }: InputProps) {
  return (
    <input
      id={id}
      aria-invalid={error ? true : undefined}
      aria-describedby={error && id ? `${id}-error` : undefined}
      {...props}
      className={cx(INPUT, 'h-11', border(error), className)}
    />
  );
}

type AreaProps = Omit<ComponentProps<'textarea'>, 'className'> & { error?: FieldError; className?: string };

export function TextArea({ error, className, id, rows = 4, ...props }: AreaProps) {
  return (
    <textarea
      id={id}
      rows={rows}
      aria-invalid={error ? true : undefined}
      aria-describedby={error && id ? `${id}-error` : undefined}
      {...props}
      className={cx(INPUT, 'py-2.5 leading-relaxed', border(error), className)}
    />
  );
}

type SelectProps = Omit<ComponentProps<'select'>, 'className'> & { error?: FieldError; className?: string };

export function Select({ error, className, id, children, ...props }: SelectProps) {
  return (
    <select id={id} aria-invalid={error ? true : undefined} {...props} className={cx(INPUT, 'h-11 appearance-none', border(error), className)}>
      {children}
    </select>
  );
}

/**
 * Arabic + English pair. `name` gets `_ar` / `_en` suffixes; errors are looked up at
 * `${errorKey}.ar` / `${errorKey}.en`.
 */
export function LocalizedField({
  name,
  idPrefix = '',
  label,
  hint,
  values,
  errors,
  errorKey,
  messages,
  labels,
  multiline = false,
  rows,
  maxLength,
  disabled,
}: {
  name: string;
  /** Keeps ids unique when several forms on one page share field names. */
  idPrefix?: string;
  label: ReactNode;
  hint?: ReactNode;
  values: { en: string; ar: string };
  errors?: Record<string, FieldError>;
  errorKey: string;
  messages: ErrorMessages;
  labels: { arabic: string; english: string };
  multiline?: boolean;
  rows?: number;
  maxLength?: number;
  disabled?: boolean;
}) {
  const langs = [
    { lang: 'ar' as const, dir: 'rtl' as const, label: labels.arabic },
    { lang: 'en' as const, dir: 'ltr' as const, label: labels.english },
  ];
  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled}>
      <legend className="mb-1.5 text-sm font-bold text-ink">{label}</legend>
      <div className="grid gap-3 md:grid-cols-2">
        {langs.map(({ lang, dir, label: langLabel }) => {
          const id = `${idPrefix}${name}_${lang}`;
          const error = errors?.[`${errorKey}.${lang}`];
          const common = { id, name: `${name}_${lang}`, dir, lang, defaultValue: values[lang], error, maxLength, 'aria-label': `${typeof label === 'string' ? label : name} (${langLabel})` };
          return (
            <FieldShell key={lang} label={<span className="text-xs uppercase tracking-wide text-faint">{langLabel}</span>} error={error} messages={messages} htmlFor={id}>
              {multiline ? <TextArea {...common} rows={rows} /> : <TextInput {...common} />}
            </FieldShell>
          );
        })}
      </div>
      {hint ? <p className="text-xs text-faint">{hint}</p> : null}
    </fieldset>
  );
}

/** Multi-select as toggle pills (native checkboxes, so it works without JavaScript). */
export function CheckboxPills({
  name,
  options,
  selected,
  error,
  disabled,
}: {
  name: string;
  options: { value: string; label: string }[];
  selected: readonly string[];
  error?: FieldError;
  disabled?: boolean;
}) {
  return (
    <div className={cx('flex flex-wrap gap-2 rounded-xl', error && 'ring-1 ring-danger/60 ring-offset-4 ring-offset-obsidian')}>
      {options.map((o) => (
        <label key={o.value} className="cursor-pointer">
          <input type="checkbox" name={name} value={o.value} defaultChecked={selected.includes(o.value)} disabled={disabled} className="peer sr-only" />
          <span className="inline-flex h-9 items-center rounded-full border border-line bg-surface/60 px-3.5 text-xs font-semibold text-muted transition peer-checked:border-primary peer-checked:bg-primary/20 peer-checked:text-ink peer-focus-visible:ring-2 peer-focus-visible:ring-gold-hi hover:border-primary/60">
            {o.label}
          </span>
        </label>
      ))}
    </div>
  );
}

export function Toggle({ name, label, hint, defaultChecked, disabled }: { name: string; label: ReactNode; hint?: ReactNode; defaultChecked: boolean; disabled?: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} disabled={disabled} className="peer sr-only" />
      <span
        aria-hidden
        className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full border border-line bg-surface transition peer-checked:border-primary peer-checked:bg-primary/70 peer-focus-visible:ring-2 peer-focus-visible:ring-gold-hi after:absolute after:top-0.5 after:start-0.5 after:size-4.5 after:rounded-full after:bg-muted after:transition peer-checked:after:translate-x-5 peer-checked:after:bg-ink rtl:peer-checked:after:-translate-x-5"
      />
      <span className="flex flex-col">
        <span className="text-sm font-semibold text-ink">{label}</span>
        {hint ? <span className="text-xs text-faint">{hint}</span> : null}
      </span>
    </label>
  );
}

export function FormSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="card-plain flex flex-col gap-5 p-5 md:p-6">
      <header>
        <h2 className="flex items-center gap-2 text-base font-bold">
          <span aria-hidden className="h-5 w-1 rounded-full bg-gradient-to-b from-gold-hi to-gold" />
          {title}
        </h2>
        {description ? <p className="mt-1 text-xs text-faint">{description}</p> : null}
      </header>
      {children}
    </section>
  );
}
