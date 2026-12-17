import {
  Bell,
  ChevronDown,
  Keyboard,
  LogOut,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  UserRound,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { StatusChip } from '@/shared/components/status-chip';
import { cn, initials } from '@/shared/lib/utils';
import { useToast } from '@/shared/toast/ToastProvider.jsx';
import { useTheme } from '@/shared/theme/ThemeProvider.jsx';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';

const NOTIFICATIONS = [
  {
    id: 'n1',
    tone: 'bg-amber-500',
    title: 'Low stock alert',
    detail: 'Check Inventory for items nearing minimum threshold',
    time: 'Live counter',
  },
  {
    id: 'n2',
    tone: 'bg-brand-500',
    title: 'Borrow dues ready',
    detail: 'Track customer receivables and supplier payables in Borrow tabs',
    time: 'Today',
  },
];

export function Topbar({ onOpenSidebar, onOpenSearch }) {
  const { currentUser, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(true);

  if (!currentUser) return null;

  async function handleLogout() {
    await logout();
    toast({
      title: 'Signed out',
      description: 'You have been securely signed out of BMS.',
      variant: 'info',
      duration: 3000,
    });
    navigate('/login', { replace: true });
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line bg-surface/88 px-4 backdrop-blur-xl sm:px-6 lg:px-7 xl:px-9">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-ink-soft transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className="hidden h-10 min-w-0 items-center gap-2.5 rounded-xl border border-line bg-canvas/70 px-3.5 text-left text-[12.5px] font-medium text-muted transition-[border-color,background-color] hover:border-line-strong hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 md:flex md:w-56 xl:w-72 2xl:w-80"
          aria-label="Search screens (Command or Control + K)"
        >
          <Search className="size-4 shrink-0 text-muted" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate">Search anything…</span>
          <kbd className="hidden shrink-0 rounded-md border border-line bg-surface px-1.5 py-0.5 font-sans text-[10px] font-bold text-muted shadow-[0_1px_1px_rgba(19,35,31,0.04)] lg:inline-block">
            ⌘K
          </kbd>
        </button>
        <button
          type="button"
          onClick={onOpenSearch}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 md:hidden"
          aria-label="Search screens"
        >
          <Search className="size-4.5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        <StatusChip
          status={isAdmin ? 'Admin' : 'Staff'}
          tone={isAdmin ? 'brand' : 'sand'}
          size="sm"
          dot={false}
          icon={
            isAdmin ? (
              <ShieldCheck className="size-3" strokeWidth={2.4} aria-hidden="true" />
            ) : (
              <UserRound className="size-3" strokeWidth={2.4} aria-hidden="true" />
            )
          }
          className="hidden sm:inline-flex"
        />

        <div className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />

        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex size-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40"
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? (
            <Sun className="size-[18px]" aria-hidden="true" />
          ) : (
            <Moon className="size-[18px]" aria-hidden="true" />
          )}
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="relative inline-flex size-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 data-[state=open]:bg-canvas"
              aria-label={unread ? 'Notifications, 2 unread' : 'Notifications'}
            >
              <Bell className="size-[18px]" aria-hidden="true" />
              {unread ? (
                <span
                  className="absolute right-2.5 top-2.5 size-2 rounded-full bg-clay-500 ring-2 ring-surface"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[min(344px,calc(100vw-1.25rem))] p-0">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <div>
                <p className="text-[13px] font-bold text-ink">Notifications</p>
                <p className="text-[10.5px] text-muted">A quick snapshot of counter activity.</p>
              </div>
              {unread ? (
                <button
                  type="button"
                  onClick={() => setUnread(false)}
                  className="rounded-lg px-2 py-1 text-[10.5px] font-bold text-brand-700 transition-colors hover:bg-brand-50"
                >
                  Mark all read
                </button>
              ) : (
                <StatusChip status="All caught up" tone="success" size="sm" />
              )}
            </div>
            <div className="p-1.5">
              {NOTIFICATIONS.map((note) => (
                <div
                  key={note.id}
                  className="flex items-start gap-3 rounded-xl px-2.5 py-2.5 hover:bg-canvas"
                >
                  <span className="mt-1.5 flex size-5 shrink-0 items-center justify-center">
                    <span className={cn('size-2 rounded-full', note.tone)} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-semibold leading-snug text-ink">{note.title}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-muted">{note.detail}</p>
                    <p className="mt-1 text-[10px] font-medium text-muted">{note.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex h-11 items-center gap-2.5 rounded-xl border border-transparent px-1.5 transition-colors hover:border-line hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 data-[state=open]:border-line data-[state=open]:bg-canvas"
              aria-label={`Account menu for ${currentUser.name}`}
            >
              <span
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-[11px] text-[11px] font-extrabold tracking-[0.02em] ring-1',
                  isAdmin
                    ? 'bg-ink text-white ring-ink/10 dark:bg-brand-600 dark:ring-brand-600/30'
                    : 'bg-sand-100 text-sand-800 ring-sand-200'
                )}
              >
                {initials(currentUser.name)}
              </span>
              <span className="hidden min-w-0 text-left xl:block">
                <span className="block max-w-[110px] truncate text-[12.5px] font-bold leading-4 text-ink">
                  {currentUser.name}
                </span>
                <span className="block text-[10.5px] font-medium leading-4 text-muted">
                  {isAdmin ? 'Shop Owner' : 'Staff'}
                </span>
              </span>
              <ChevronDown
                className="hidden size-3.5 shrink-0 text-muted xl:block"
                aria-hidden="true"
              />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[260px] p-1.5">
            <div className="flex items-center gap-3 px-2.5 pb-2 pt-2">
              <span
                className={cn(
                  'flex size-10 shrink-0 items-center justify-center rounded-xl text-[13px] font-extrabold ring-1',
                  isAdmin
                    ? 'bg-ink text-white ring-ink/10 dark:bg-brand-600 dark:ring-brand-600/30'
                    : 'bg-sand-100 text-sand-800 ring-sand-200'
                )}
              >
                {initials(currentUser.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold text-ink">{currentUser.name}</p>
                <p className="truncate text-[11px] text-muted">@{currentUser.username}</p>
              </div>
            </div>
            <div className="px-2.5 pb-2">
              <StatusChip
                status={isAdmin ? 'Admin · Full access' : 'Staff · Daily operations'}
                tone={isAdmin ? 'brand' : 'sand'}
                size="sm"
                icon={
                  isAdmin ? (
                    <ShieldCheck className="size-3" strokeWidth={2.4} aria-hidden="true" />
                  ) : (
                    <UserRound className="size-3" strokeWidth={2.4} aria-hidden="true" />
                  )
                }
              />
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Workspace</DropdownMenuLabel>
            <DropdownMenuItem onSelect={onOpenSearch}>
              <Keyboard aria-hidden="true" />
              Quick jump palette (⌘K)
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem tone="danger" onSelect={handleLogout}>
              <LogOut aria-hidden="true" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
