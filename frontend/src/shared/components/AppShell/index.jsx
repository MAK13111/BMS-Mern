import { useState } from 'react';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
} from 'lucide-react';
import Badge from '../Badge/index.jsx';
import './AppShell.css';

/**
 * Authenticated BMS Application Shell implementing DESIGN.md Section 4 layout:
 * collapsible dark sidebar, 52px fixed topbar, and responsive tablet/mobile drawer.
 */
function AppShell({
  shopName = 'BMS Store',
  navGroups = [],
  activePath = '',
  onNavigate,
  user = { username: 'Admin', role: 'Admin' },
  lowStockCount = 0,
  theme = 'light',
  onToggleTheme,
  onOpenSearch,
  onQuickAdd,
  onOpenAlerts,
  onLogout,
  children,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = (user?.username || 'B').slice(0, 2).toUpperCase();

  return (
    <div
      className={[
        'bms-shell',
        collapsed ? 'bms-shell--collapsed' : '',
        mobileOpen ? 'bms-shell--mobile-open' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {mobileOpen ? (
        <div
          className="bms-shell__backdrop"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside className="bms-sidebar" aria-label="Primary navigation">
        <div className="bms-sidebar__brand">
          <div className="bms-sidebar__logo">
            <span className="bms-sidebar__mark" aria-hidden="true">
              BMS
            </span>
            {!collapsed ? <span>BMS</span> : null}
          </div>
          <button
            type="button"
            className="bms-sidebar__collapse"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((prev) => !prev)}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        <nav className="bms-sidebar__nav">
          {navGroups.map((group, gIdx) => (
            <div key={group.label || gIdx} className="bms-sidebar__group">
              {group.label ? <div className="bms-sidebar__group-label">{group.label}</div> : null}
              {group.items.map((item) => {
                const isActive = activePath === item.path;
                return (
                  <button
                    key={item.path}
                    type="button"
                    title={collapsed ? item.label : undefined}
                    className={[
                      'bms-sidebar__item',
                      isActive ? 'bms-sidebar__item--active' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => {
                      onNavigate?.(item.path);
                      setMobileOpen(false);
                    }}
                  >
                    {item.icon ? <span aria-hidden="true">{item.icon}</span> : null}
                    <span className="bms-sidebar__item-label">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      <header className="bms-topbar">
        <div className="bms-topbar__left">
          <button
            type="button"
            className="bms-topbar__menu-btn"
            aria-label="Open navigation menu"
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={18} aria-hidden="true" />
          </button>
          <span className="bms-topbar__shop">{shopName}</span>
        </div>

        <div className="bms-topbar__actions">
          {onOpenSearch ? (
            <button
              type="button"
              className="bms-topbar__search"
              onClick={onOpenSearch}
              aria-label="Search workspace"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Search size={14} aria-hidden="true" />
                <span>Search...</span>
              </span>
              <kbd>Ctrl+K</kbd>
            </button>
          ) : null}

          {onQuickAdd ? (
            <button
              type="button"
              className="bms-topbar__icon-btn bms-topbar__icon-btn--primary"
              aria-label="Quick create"
              onClick={onQuickAdd}
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          ) : null}

          {onToggleTheme ? (
            <button
              type="button"
              className="bms-topbar__icon-btn"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              onClick={onToggleTheme}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          ) : null}

          {onOpenAlerts ? (
            <button
              type="button"
              className="bms-topbar__icon-btn"
              aria-label="Low stock alerts"
              onClick={onOpenAlerts}
            >
              <Bell size={16} aria-hidden="true" />
              {lowStockCount > 0 ? (
                <span className="bms-topbar__alert-count tabular-nums">{lowStockCount}</span>
              ) : null}
            </button>
          ) : null}

          <div className="bms-topbar__user">
            <span className="bms-topbar__avatar" aria-hidden="true">
              {initials}
            </span>
            <span>{user?.username || 'User'}</span>
            <Badge variant={user?.role === 'Admin' ? 'Admin' : 'Staff'} showDot={false}>
              {user?.role || 'Staff'}
            </Badge>
            {onLogout ? (
              <button
                type="button"
                className="bms-sidebar__collapse"
                style={{ color: 'var(--color-text-secondary)' }}
                aria-label="Sign out"
                title="Sign out"
                onClick={onLogout}
              >
                <LogOut size={15} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="bms-main">
        <div className="bms-main__inner">{children}</div>
      </main>
    </div>
  );
}

export default AppShell;
