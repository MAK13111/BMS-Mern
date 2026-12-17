import { ChevronDown, LockKeyhole, X } from 'lucide-react';
import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { BrandMark } from '@/shared/components/brand-mark';
import { cn } from '@/shared/lib/utils';
import { SHOP_INFO } from '@/shared/mock/shop';
import { NAV_TABS, navAccessFor } from './navigation.js';

export function Sidebar({ onNavigate, onClose, showClose = false }) {
  const { role, permissions } = useAuth();
  const { pathname } = useLocation();
  const [overrides, setOverrides] = useState({
    pathname,
    values: {},
  });
  const tabsOpenState = overrides.pathname === pathname ? overrides.values : {};

  const tabs = NAV_TABS.flatMap((tab) => {
    if (tab.adminOnly && role !== 'admin') return [];
    const items = tab.items.filter(
      (item) => navAccessFor(item, role, permissions.canViewProfitAndStatements) !== 'hidden'
    );
    return items.length > 0 ? [{ ...tab, items }] : [];
  });

  const activeTabId =
    tabs.find((tab) => tab.to === pathname || tab.items.some((item) => item.to === pathname))?.id ??
    null;

  function isOpen(tab) {
    return tabsOpenState[tab.id] ?? tab.id === activeTabId;
  }

  function toggleTab(tab) {
    setOverrides({ pathname, values: { ...tabsOpenState, [tab.id]: !isOpen(tab) } });
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <div className="flex h-[72px] shrink-0 items-center justify-between gap-3 border-b border-line/70 px-5">
        <div className="flex min-w-0 items-center gap-3">
          <BrandMark size="md" />
          <div className="min-w-0">
            <p className="truncate font-display text-[19px] font-extrabold leading-tight tracking-[-0.03em] text-ink">
              {SHOP_INFO.name}
            </p>
            <p className="mt-0.5 truncate text-[9.5px] font-bold uppercase tracking-[0.16em] text-muted">
              BMS · Retail suite
            </p>
          </div>
        </div>
        {showClose ? (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40"
            aria-label="Close navigation menu"
          >
            <X className="size-4.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <nav aria-label="Main navigation" className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;

            if (tab.to) {
              return (
                <li key={tab.id}>
                  <NavLink
                    to={tab.to}
                    end
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group flex h-10 items-center gap-3 rounded-xl px-3 text-[13.5px] font-bold transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40',
                        isActive
                          ? 'bg-brand-600 text-white shadow-[0_10px_20px_-12px_rgba(15,122,104,0.95)]'
                          : 'text-ink-soft hover:bg-canvas hover:text-ink'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={cn(
                            'size-[18px] shrink-0 transition-colors',
                            isActive ? 'text-white' : 'text-muted group-hover:text-ink'
                          )}
                          strokeWidth={isActive ? 2.2 : 1.9}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1 truncate">{tab.label}</span>
                        {isActive ? (
                          <span
                            className="size-1.5 shrink-0 rounded-full bg-sand-300"
                            aria-hidden="true"
                          />
                        ) : null}
                      </>
                    )}
                  </NavLink>
                </li>
              );
            }

            const open = isOpen(tab);
            const active = tab.id === activeTabId;

            return (
              <li key={tab.id}>
                <button
                  type="button"
                  onClick={() => toggleTab(tab)}
                  aria-expanded={open}
                  aria-controls={open ? `nav-tab-${tab.id}` : undefined}
                  className={cn(
                    'group flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[13.5px] font-bold transition-[background-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40',
                    active
                      ? 'bg-brand-50 text-brand-900'
                      : open
                        ? 'bg-canvas/70 text-ink'
                        : 'text-ink-soft hover:bg-canvas hover:text-ink'
                  )}
                >
                  <Icon
                    className={cn(
                      'size-[18px] shrink-0 transition-colors',
                      active ? 'text-brand-700' : 'text-muted group-hover:text-ink'
                    )}
                    strokeWidth={active ? 2.2 : 1.9}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate">{tab.label}</span>
                  {tab.adminOnly ? (
                    <LockKeyhole className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
                  ) : null}
                  {active ? (
                    <span className="size-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden="true" />
                  ) : null}
                  <ChevronDown
                    className={cn(
                      'size-4 shrink-0 text-muted transition-transform duration-200',
                      open && 'rotate-180'
                    )}
                    strokeWidth={2.2}
                    aria-hidden="true"
                  />
                </button>

                {open ? (
                  <ul
                    id={`nav-tab-${tab.id}`}
                    className="ml-[21px] mt-1 space-y-0.5 border-l border-line pb-1.5 pl-3"
                  >
                    {tab.items.map((item) => {
                      const access = navAccessFor(
                        item,
                        role,
                        permissions.canViewProfitAndStatements
                      );
                      const ItemIcon = item.icon;

                      if (access === 'locked') {
                        return (
                          <li key={item.to}>
                            <div
                              aria-disabled="true"
                              title="Admin access or statement permission required"
                              className="flex h-9 cursor-not-allowed items-center gap-2.5 rounded-[10px] px-2.5 text-[12.5px] font-semibold text-muted"
                            >
                              <ItemIcon
                                className="size-[15px] shrink-0 opacity-60"
                                strokeWidth={1.9}
                                aria-hidden="true"
                              />
                              <span className="min-w-0 flex-1 truncate">{item.label}</span>
                              <LockKeyhole className="size-3.5 shrink-0" aria-hidden="true" />
                              <span className="sr-only">Admin access required</span>
                            </div>
                          </li>
                        );
                      }

                      return (
                        <li key={item.to}>
                          <NavLink
                            to={item.to}
                            end
                            onClick={onNavigate}
                            className={({ isActive }) =>
                              cn(
                                'group flex h-9 items-center gap-2.5 rounded-[10px] px-2.5 text-[12.5px] font-semibold transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40',
                                isActive
                                  ? 'bg-brand-600 text-white shadow-[0_8px_16px_-10px_rgba(15,122,104,0.9)]'
                                  : 'text-ink-soft hover:bg-canvas hover:text-ink'
                              )
                            }
                          >
                            {({ isActive }) => (
                              <>
                                <ItemIcon
                                  className={cn(
                                    'size-[15px] shrink-0 transition-colors',
                                    isActive ? 'text-white' : 'text-muted group-hover:text-ink'
                                  )}
                                  strokeWidth={isActive ? 2.2 : 1.9}
                                  aria-hidden="true"
                                />
                                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                              </>
                            )}
                          </NavLink>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="shrink-0 px-3 pb-4 pt-1">
        <div className="rounded-2xl border border-brand-100 bg-brand-50/80 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-brand-900">
              {role === 'admin' ? 'Owner Console' : 'Staff Counter'}
            </span>
            <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-bold text-brand-700 ring-1 ring-brand-100">
              {role === 'admin' ? 'Admin' : 'Staff'}
            </span>
          </div>
          <p className="mt-1.5 text-[10.5px] leading-relaxed text-brand-950/65">
            Press <kbd className="rounded border border-brand-200 bg-surface px-1 font-sans text-[9.5px] font-bold">⌘K</kbd> anytime to jump straight to any screen.
          </p>
        </div>
      </div>
    </div>
  );
}
