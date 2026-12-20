import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'accent' | 'ghost' | 'ghost-danger';
export type ButtonSize = 'md' | 'sm';

/** Class helper so anchored CTAs (`<a>`) and `<button>` share one style (Rule 25 §1). */
export function buttonClassName(variant: ButtonVariant = 'accent', size: ButtonSize = 'md'): string {
  return `ns-btn ns-btn-${variant}${size === 'sm' ? ' ns-btn-sm' : ''}`;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

export function Button({ variant = 'accent', size = 'md', className, type = 'button', children, ...rest }: ButtonProps) {
  return (
    <button type={type} className={`${buttonClassName(variant, size)}${className ? ` ${className}` : ''}`} {...rest}>
      {children}
    </button>
  );
}
