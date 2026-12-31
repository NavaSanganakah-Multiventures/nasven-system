'use client';

import { useId, useState } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';

/**
 * Accessible form control shared across all NASVEN Account forms.
 * Supports password visibility toggle cleanly without breaking SSR ids.
 */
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
  placeholder,
  inputMode,
  maxLength,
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
  placeholder?: string;
  inputMode?: 'text' | 'email' | 'numeric';
  maxLength?: number;
}) {
  const id = useId();
  const [blocked, setBlocked] = useState(false);
  if (blocked) error = 'यह जानकारी अपने हाथ से भरें।';
  const [showPassword, setShowPassword] = useState(false);
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ');

  const resolvedType = type === 'password' && showPassword ? 'text' : type;

  return (
    <div className="mb-4">
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-semibold tracking-wide text-mist-300"
      >
        {label}
      </label>

      <div
        className={[
          'relative flex items-center rounded-xl border bg-ink-950/85 transition-all',
          'focus-within:ring-2',
          error
            ? 'border-alert-400/80 focus-within:border-alert-400 focus-within:ring-alert-400/20'
            : 'border-ink-700 hover:border-ink-600 focus-within:border-saffron-400/80 focus-within:ring-saffron-400/15',
        ].join(' ')}
      >
        <input
          id={id}
          type={resolvedType}
          value={value}
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          placeholder={placeholder}
          inputMode={inputMode}
          maxLength={maxLength}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          onChange={(event) => {
            const manual = autoComplete === 'off' && type !== 'password';
            const field = event.currentTarget;
            const filled = manual && (field.matches(':is(:autofill, :-webkit-autofill)') ||
              (event.nativeEvent as InputEvent).inputType === 'insertReplacementText');
            setBlocked(filled);
            if (filled) field.value = '';
            onChange(filled ? '' : field.value);
          }}
          className={[
            'w-full bg-transparent px-3.5 py-2.5 text-sm text-mist-100 outline-none',
            'placeholder:text-mist-400/45 disabled:opacity-60',
            type === 'password' ? 'pr-11' : '',
          ].join(' ')}
        />

        {type === 'password' ? (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            disabled={disabled}
            aria-expanded={showPassword}
            aria-label={showPassword ? 'पासवर्ड छिपाएँ' : 'पासवर्ड दिखाएँ'}
            title={showPassword ? 'पासवर्ड छिपाएँ' : 'पासवर्ड दिखाएँ'}
            className="absolute right-2 rounded-lg p-1.5 text-mist-400 transition hover:bg-ink-800 hover:text-saffron-300 disabled:opacity-50"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>

      {hint ? (
        <p id={hintId} className="mt-1.5 text-xs leading-relaxed text-mist-400">
          {hint}
        </p>
      ) : null}

      {error ? (
        <p id={errorId} className="mt-1.5 flex items-center gap-1.5 text-xs leading-relaxed text-alert-400">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

export function hasAutofill(form: EventTarget) {
  return form instanceof HTMLFormElement &&
    !!form.querySelector('input[autocomplete="off"]:is(:autofill, :-webkit-autofill)');
}
