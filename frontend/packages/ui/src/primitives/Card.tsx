import type { ReactNode } from 'react';

export interface CardProps {
  title?: string;
  description?: string;
  actions?: ReactNode;
  meta?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/** Flat token card (DESIGN.md §5). Hover lifts border only — no glow soup. */
export function Card({ title, description, actions, meta, children, className }: CardProps) {
  return (
    <section className={`ns-card${className ? ` ${className}` : ''}`}>
      {title ? <h3 className="ns-card-title">{title}</h3> : null}
      {description ? <p className="ns-card-desc">{description}</p> : null}
      {meta ? <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>{meta}</div> : null}
      {children}
      {actions ? <div className="ns-card-actions">{actions}</div> : null}
    </section>
  );
}
