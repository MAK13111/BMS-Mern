import { ArrowUpRight, CornerDownLeft, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { EmptyState } from '@/shared/components/empty-state';
import { Modal } from '@/shared/components/modal';
import { SearchBox } from '@/shared/components/search-box';
import { cn } from '@/shared/lib/utils';
import { ALL_NAV_ITEMS, navAccessFor } from './navigation.js';

export function CommandPalette({ open, onOpenChange }) {
  const { role, permissions } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef(null);

  const available = useMemo(
    () =>
      ALL_NAV_ITEMS.filter(
        (item) => navAccessFor(item, role, permissions.canViewProfitAndStatements) === 'visible'
      ),
    [permissions.canViewProfitAndStatements, role]
  );

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return available.slice(0, 9);
    return available
      .filter((item) => {
        const haystack = [item.label, item.section, ...(item.keywords ?? [])]
          .join(' ')
          .toLowerCase();
        return needle.split(/\s+/).every((token) => haystack.includes(token));
      })
      .slice(0, 9);
  }, [available, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const activeNode = listRef.current?.querySelector(`[data-cmd-index="${activeIndex}"]`);
    activeNode?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  function go(to) {
    onOpenChange(false);
    navigate(to);
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => Math.min(current + 1, Math.max(0, results.length - 1)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => Math.max(0, current - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const item = results[activeIndex];
      if (item) go(item.to);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Jump to a screen"
      description="Search the modules you can open, or pick one from the list."
      className="max-w-[560px]"
      headerClassName="px-5 py-4"
      bodyClassName="p-0"
    >
      <div className="border-b border-line px-4 py-3.5">
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder="Search sales, stock, reports…"
          size="lg"
          autoFocus
          onKeyDown={handleKeyDown}
          aria-label="Search screens"
          aria-controls="command-results"
          aria-activedescendant={results[activeIndex] ? `cmd-option-${activeIndex}` : undefined}
        />
      </div>

      <div
        ref={listRef}
        id="command-results"
        role="listbox"
        aria-label="Screens"
        className="max-h-[360px] overflow-y-auto p-2"
      >
        {results.length === 0 ? (
          <EmptyState
            compact
            icon={Search}
            title="No screens match your search"
            description="Try words like “sale”, “stock”, “borrow” or “ledger”."
          />
        ) : (
          results.map((item, index) => {
            const Icon = item.icon;
            const active = index === activeIndex;
            return (
              <button
                key={item.to}
                id={`cmd-option-${index}`}
                data-cmd-index={index}
                role="option"
                aria-selected={active}
                type="button"
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => go(item.to)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40',
                  active ? 'bg-brand-50' : 'hover:bg-canvas'
                )}
              >
                <span
                  className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-[11px] ring-1',
                    active
                      ? 'bg-surface text-brand-700 ring-brand-200'
                      : 'bg-canvas text-ink-soft ring-line'
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold text-ink">{item.label}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted">
                    {item.section} · {item.to}
                  </span>
                </span>
                {active ? (
                  <span className="flex shrink-0 items-center gap-1 text-[10px] font-bold uppercase tracking-[0.08em] text-brand-700">
                    <CornerDownLeft className="size-3" aria-hidden="true" />
                    Open
                  </span>
                ) : (
                  <ArrowUpRight className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
                )}
              </button>
            );
          })
        )}
      </div>

      <div className="flex items-center justify-between border-t border-line bg-surface-subtle px-4 py-2.5 text-[10.5px] font-medium text-muted">
        <span className="flex items-center gap-2">
          <kbd className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-sans text-[10px] font-bold">
            ↑
          </kbd>
          <kbd className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-sans text-[10px] font-bold">
            ↓
          </kbd>
          to move
        </span>
        <span className="flex items-center gap-2">
          <kbd className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-sans text-[10px] font-bold">
            Enter
          </kbd>
          to open
          <kbd className="ml-2 rounded-md border border-line bg-surface px-1.5 py-0.5 font-sans text-[10px] font-bold">
            Esc
          </kbd>
          to close
        </span>
      </div>
    </Modal>
  );
}
