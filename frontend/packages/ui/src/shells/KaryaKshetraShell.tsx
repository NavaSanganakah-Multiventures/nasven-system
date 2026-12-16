'use client';

import { useState, type ReactNode } from 'react';

export interface WorkspaceNavItem {
  label: string;
  href?: string;
  icon?: ReactNode;
  active?: boolean;
  onClick?: () => void;
}

export interface KaryaKshetraShellProps {
  brand?: ReactNode;
  title: string;
  description?: string;
  navItems: WorkspaceNavItem[];
  /** Recent/bookmarked list under the nav (hidden while collapsed). */
  recentItems?: ReactNode;
  user?: { name: string; email: string; initials: string };
  onLogout?: () => void;
  /** Service-status line above the user card. */
  statusSlot?: ReactNode;
  searchPlaceholder?: string;
  onSearch?: (value: string) => void;
  /** org_id workspace switcher rendered in the topbar. */
  orgSwitcher?: ReactNode;
  topActions?: ReactNode;
  children: ReactNode;
}

/**
 * Shell B — Karya-Kshetra Workspace (DESIGN_ARCHITECTURE.md §1):
 * collapsible sidebar, top search + org switcher, user card (Zoho discipline).
 * Collapsed/mobile: 74px icon rail, labels move to aria-label/title.
 */
export function KaryaKshetraShell({
  brand = 'NASVEN',
  title,
  description,
  navItems,
  recentItems,
  user,
  onLogout,
  statusSlot,
  searchPlaceholder = 'खोजें…',
  onSearch,
  orgSwitcher,
  topActions,
  children,
}: KaryaKshetraShellProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="ns-root ns-workspace" data-collapsed={collapsed || undefined}>
      <a className="ns-skip-link" href="#main-content">
        मुख्य सामग्री पर जाएँ
      </a>
      <aside className="ns-sidebar" aria-label="कार्यक्षेत्र नेविगेशन">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="ns-brand-mark" aria-hidden="true" />
          <span className="ns-nav-label" style={{ fontWeight: 750 }}>
            {brand}
          </span>
          <button
            type="button"
            className="ns-icon-btn"
            style={{ marginLeft: 'auto', width: 32, height: 32 }}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'साइडबार खोलें' : 'साइडबार समेटें'}
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? '»' : '«'}
          </button>
        </div>

        <nav className="ns-sidebar-nav" aria-label="मुख्य">
          {navItems.map((item, i) => {
            const inner = (
              <>
                {item.icon ? <span aria-hidden="true">{item.icon}</span> : null}
                <span className="ns-nav-label">{item.label}</span>
              </>
            );
            const key = `${item.label}-${i}`;
            return item.href ? (
              <a
                key={key}
                className="ns-nav-item"
                href={item.href}
                title={item.label}
                aria-current={item.active ? 'page' : undefined}
              >
                {inner}
              </a>
            ) : (
              <button
                key={key}
                type="button"
                className="ns-nav-item"
                title={item.label}
                aria-current={item.active ? 'page' : undefined}
                onClick={item.onClick}
              >
                {inner}
              </button>
            );
          })}
        </nav>

        {recentItems ? <div className="ns-sidebar-extra">{recentItems}</div> : null}

        <div className="ns-sidebar-foot">
          {statusSlot ? <div className="ns-sidebar-extra">{statusSlot}</div> : null}
          {user ? (
            <div className="ns-usercard">
              <span className="ns-avatar" aria-hidden="true">
                {user.initials}
              </span>
              <span className="ns-nav-label" style={{ minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: 700, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user.name}
                </span>
                <span style={{ display: 'block', color: 'var(--muted)', fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user.email}
                </span>
              </span>
              {onLogout ? (
                <button
                  type="button"
                  className="ns-icon-btn"
                  style={{ marginLeft: 'auto' }}
                  aria-label="लॉगआउट"
                  title="लॉगआउट"
                  onClick={onLogout}
                >
                  ⏻
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </aside>

      <div style={{ minWidth: 0 }}>
        <header className="ns-topbar">
          <div className="ns-topbar-search" role="search">
            <input
              className="ns-input"
              type="search"
              aria-label={searchPlaceholder}
              placeholder={searchPlaceholder}
              onChange={(e) => onSearch?.(e.target.value)}
            />
          </div>
          {orgSwitcher}
          {topActions}
        </header>
        <main id="main-content" className="ns-main" tabIndex={-1}>
          <div className="ns-section-head">
            <div>
              <h1>{title}</h1>
              {description ? <p>{description}</p> : null}
            </div>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
