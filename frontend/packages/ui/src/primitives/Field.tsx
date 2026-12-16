import type { InputHTMLAttributes, ReactNode } from 'react';

/** Styled text input (pairs with Field; placeholder is never the label). */
export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`ns-input${props.className ? ` ${props.className}` : ''}`} />;
}

export interface FieldProps {
  /** Matches the control's `id` (or `htmlFor` when the control is custom). */
  htmlFor: string;
  label: string;
  hint?: string;
  /** Inline validation error; wires aria-describedby + aria-invalid via render prop consumers. */
  error?: string;
  children: ReactNode;
}

export function Field({ htmlFor, label, hint, error, children }: FieldProps) {
  return (
    <div className="ns-field">
      <label className="ns-field-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {error ? (
        <p className="ns-field-error" id={`${htmlFor}-error`} role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="ns-field-hint" id={`${htmlFor}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
