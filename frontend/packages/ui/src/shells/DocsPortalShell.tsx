import type { ReactNode } from 'react';

export interface DocsNavSection {
  title: string;
  items: Array<{ label: string; href: string; active?: boolean }>;
}

export interface DocsPortalShellProps {
  brand?: ReactNode;
  sections: DocsNavSection[];
  tocItems?: Array<{ label: string; href: string }>;
  /** Search UI (Ctrl+K trigger lives here; page owns the dialog). */
  searchSlot?: ReactNode;
  footerNote?: ReactNode;
  children: ReactNode;
}

/**
 * Shell C — Shastra & Tech Docs (DESIGN_ARCHITECTURE.md §1):
 * 3-column docs layout. The docs app (Fumadocs) may render its own theme
 * on top of this contract; section nav (left) · content · on-this-page (right).
 */
export function DocsPortalShell({
  brand = 'NASVEN Docs',
  sections,
  tocItems = [],
  searchSlot,
  footerNote,
  children,
}: DocsPortalShellProps) {
  return (
    <div className="ns-root">
      <a className="ns-skip-link" href="#main-content">
        मुख्य सामग्री पर जाएँ
      </a>
      <div className="ns-docs">
        <aside className="ns-docs-nav" aria-label="दस्तावेज़ नेविगेशन">
          <p style={{ fontWeight: 750, margin: '0 0 12px' }}>{brand}</p>
          {searchSlot}
          {sections.map((section) => (
            <div key={section.title} style={{ marginTop: 16 }}>
              <p style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', color: 'var(--muted)', margin: '0 0 6px' }}>
                {section.title}
              </p>
              <nav aria-label={section.title} style={{ display: 'grid', gap: 2 }}>
                {section.items.map((item) => (
                  <a
                    key={item.href}
                    className="ns-nav-item"
                    href={item.href}
                    aria-current={item.active ? 'page' : undefined}
                  >
                    <span>{item.label}</span>
                  </a>
                ))}
              </nav>
            </div>
          ))}
        </aside>

        <main id="main-content" className="ns-docs-main" tabIndex={-1}>
          {children}
          {footerNote ? <footer style={{ marginTop: 48, color: 'var(--muted)', fontSize: 13 }}>{footerNote}</footer> : null}
        </main>

        {tocItems.length > 0 ? (
          <aside className="ns-docs-toc" aria-label="इस पेज पर">
            <p style={{ fontWeight: 700, margin: '0 0 8px', color: 'var(--text-soft)' }}>इस पेज पर</p>
            {tocItems.map((item) => (
              <a key={item.href} href={item.href}>
                {item.label}
              </a>
            ))}
          </aside>
        ) : (
          <aside className="ns-docs-toc" aria-hidden="true" />
        )}
      </div>
    </div>
  );
}
