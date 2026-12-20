import type { ReactNode } from 'react';

export interface PortalNavItem {
  label: string;
  href: string;
  active?: boolean;
}

export interface SovereignPortalShellProps {
  brand?: ReactNode;
  nav?: PortalNavItem[];
  /** Primary CTA rendered at the header's right edge (e.g. "शुरू करें"). */
  headerAction?: ReactNode;
  /**
   * Rule 20 §3.1: pass the verbatim GLOBAL_FOOTER_DISCLAIMER node here.
   * The slot exists so portal apps cannot forget the footer law.
   */
  footerDisclaimer?: ReactNode;
  footerExtra?: ReactNode;
  children: ReactNode;
}

/**
 * Shell A — Sovereign Portal (DESIGN_ARCHITECTURE.md §1):
 * clean grid, sticky header, architecture-card sections, Rule 20 footer slot.
 */
export function SovereignPortalShell({
  brand = 'NASVEN',
  nav = [],
  headerAction,
  footerDisclaimer,
  footerExtra,
  children,
}: SovereignPortalShellProps) {
  return (
    <div className="ns-root">
      <a className="ns-skip-link" href="#main-content">
        मुख्य सामग्री पर जाएँ
      </a>
      <header className="ns-portal-header">
        <div className="ns-portal-header-in">
          <a className="ns-brand" href="/">
            <span className="ns-brand-mark" aria-hidden="true" />
            <span>{brand}</span>
          </a>
          {nav.length > 0 ? (
            <nav className="ns-portal-nav" aria-label="मुख्य नेविगेशन">
              {nav.map((item) => (
                <a key={item.href} href={item.href} aria-current={item.active ? 'page' : undefined}>
                  {item.label}
                </a>
              ))}
            </nav>
          ) : null}
          {headerAction}
        </div>
      </header>
      <main id="main-content" tabIndex={-1}>
        {children}
      </main>
      <footer className="ns-portal-footer">
        <div className="ns-container">
          {footerDisclaimer}
          {footerExtra}
        </div>
      </footer>
    </div>
  );
}
