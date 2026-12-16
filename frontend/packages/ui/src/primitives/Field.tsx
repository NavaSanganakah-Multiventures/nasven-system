import { Children, cloneElement, isValidElement, type InputHTMLAttributes, type ReactElement, type ReactNode } from 'react';

/** Styled text input (pairs with Field; placeholder is never the label). */
export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`ns-input${props.className ? ` ${props.className}` : ''}`} />;
}

export interface FieldProps {
  /** Matches the control's `id` (or `htmlFor` when the control is custom). */
  htmlFor: string;
  label: string;
  hint?: string;
  /** Inline validation error; auto-wired to the control via aria-describedby/aria-invalid. */
  error?: string;
  children: ReactNode;
}

export function Field({ htmlFor, label, hint, error, children }: FieldProps) {
  const describedById = error ? `${htmlFor}-error` : hint ? `${htmlFor}-hint` : undefined;

  // Wire error/hint association onto the single control child (a11y):
  // aria-describedby -> hint/error text, aria-invalid=true when errored.
  let control = children;
  const only = Children.count(children) === 1 ? Children.only(children) : null;
  if (only && isValidElement(only)) {
    const child = only as ReactElement<{ 'aria-describedby'?: string; 'aria-invalid'?: boolean | 'true' | 'false' }>;
    const existingDescribedBy = child.props['aria-describedby'];
    control = cloneElement(child, {
      'aria-describedby': [existingDescribedBy, describedById].filter(Boolean).join(' ') || undefined,
      ...(error ? { 'aria-invalid': true as const } : {}),
    });
  }

  return (
    <div className="ns-field">
      <label className="ns-field-label" htmlFor={htmlFor}>
        {label}
      </label>
      {control}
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
