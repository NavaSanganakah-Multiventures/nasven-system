'use client';

import { useId } from 'react';

/** One labelled input for every account form. useId keeps ids unique when two sit
 *  on a page; aria-describedby and aria-invalid are what assistive tech reads. */
export function FormField({
  label,
  type = 'text',
  value,
  onChange,
  autoComplete,
  required = true,
  error,
  hint,
  disabled = false,
}: {
  label: string;
  type?: 'text' | 'email' | 'password';
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ');

  return (
    <div className="mb-4">
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-mist-100"
      >
        {label}
      </label>

      <input
        id={id}
        type={type}
        value={value}
        required={required}
        disabled={disabled}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        onChange={(event) => onChange(event.target.value)}
        className={[
          'w-full rounded-lg border bg-ink-950/70 px-3 py-2.5 text-sm text-mist-100',
          'placeholder:text-mist-400/60 disabled:opacity-60',
          error ? 'border-alert-400' : 'border-ink-700',
        ].join(' ')}
      />

      {hint ? (
        <p id={hintId} className="mt-1.5 text-xs leading-relaxed text-mist-400">{hint}</p>
      ) : null}

      {error ? (
        <p id={errorId} className="mt-1.5 text-xs leading-relaxed text-alert-400">{error}</p>
      ) : null}
    </div>
  );
}
