import { ArrowLeft, Check, LockKeyhole, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { StatusChip } from '@/shared/components/status-chip';
import { cn, initials } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

const ADMIN_COPY = [
  'Billing, stock work and daily operations',
  'Borrow payments and accounting vouchers',
  'Reports and accounting views (statement rules apply)',
];

const STATEMENT_COPY = [
  'New Sale, Sale Bills and daily billing',
  'Inventory, purchases and Borrow',
  'Analytics, Monthly Report and other accounting views',
];

/** Friendly gate shown when Staff opens a page reserved for the Admin. */
export function AccessDeniedPage({ area, variant = 'admin', onReturn }) {
  const { currentUser, isAdmin, permissions } = useAuth();
  const navigate = useNavigate();
  const bullets = variant === 'statements' ? STATEMENT_COPY : ADMIN_COPY;

  const description =
    variant === 'statements'
      ? `${area ?? 'This report'} is limited to Admins unless statement access is granted to Staff. Ask the shop owner to grant "Profit report & statements" permission.`
      : `Access Restricted: Only the Shop Owner (Admin) can access ${area ?? 'this area'}. Staff can handle daily billing and stock work, but cannot open settings, backups, imports, the barcode counter, or user management.`;

  return (
    <div
      role="alert"
      className="page-enter mx-auto flex max-w-[620px] flex-col items-center px-2 py-8 text-center sm:py-16"
    >
      <div className="relative mb-6">
        <span
          className="absolute inset-0 -m-5 rounded-[32px] border border-dashed border-line-strong"
          aria-hidden="true"
        />
        <span
          className="absolute inset-0 -m-2 rounded-[24px] border border-line bg-surface/60"
          aria-hidden="true"
        />
        <span className="relative flex size-16 items-center justify-center rounded-[22px] bg-ink text-white shadow-[0_18px_35px_-18px_rgba(19,35,31,0.75)] dark:bg-brand-600">
          <LockKeyhole className="size-6" strokeWidth={2} aria-hidden="true" />
          <span className="absolute -right-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full bg-sand-300 text-ink ring-4 ring-canvas dark:text-[#13231f]">
            <ShieldAlert className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
          </span>
        </span>
      </div>

      <StatusChip
        status="Restricted area"
        tone="neutral"
        dot={false}
        icon={<LockKeyhole className="size-3" aria-hidden="true" />}
      />
      <h1 className="mt-3 font-display text-[27px] font-bold leading-tight tracking-[-0.035em] text-ink sm:text-[32px]">
        Access Restricted
      </h1>
      <p className="mt-3 max-w-[540px] text-[13.5px] leading-relaxed text-muted">{description}</p>

      <div className="mt-7 w-full rounded-2xl border border-line bg-surface p-4 text-left shadow-[0_14px_35px_-28px_rgba(19,35,31,0.35)] sm:p-5">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              'flex size-10 shrink-0 items-center justify-center rounded-xl text-[13px] font-extrabold ring-1',
              isAdmin ? 'bg-ink text-white ring-ink/10 dark:bg-brand-600' : 'bg-sand-100 text-sand-800 ring-sand-200'
            )}
          >
            {initials(currentUser?.name ?? 'Staff')}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-bold text-ink">
              Signed in as {isAdmin ? 'Admin' : 'Staff'}
            </p>
            <p className="mt-0.5 truncate text-[11.5px] text-muted">
              {currentUser?.name} · @{currentUser?.username}
            </p>
          </div>
          <StatusChip
            status={isAdmin ? 'Admin' : 'Staff'}
            tone={isAdmin ? 'brand' : 'sand'}
            size="sm"
            dot={false}
          />
        </div>

        <div className="my-4 h-px bg-line" />

        <p className="text-[10.5px] font-bold uppercase tracking-[0.13em] text-muted">
          Available in Staff mode
        </p>
        <ul className="mt-2.5 space-y-2">
          {bullets.map((line) => (
            <li key={line} className="flex items-start gap-2.5 text-[12.5px] font-medium text-ink-soft">
              <span className="mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                <Check className="size-2.5" strokeWidth={3} aria-hidden="true" />
              </span>
              {line}
            </li>
          ))}
          {variant === 'statements' ? (
            <li className="flex items-start gap-2.5 text-[12.5px] font-medium text-ink-soft">
              <span className="mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                <Check className="size-2.5" strokeWidth={3} aria-hidden="true" />
              </span>
              {permissions?.canViewProfitAndStatements
                ? 'Statement access is currently ON.'
                : 'Statement access is currently OFF for this Staff account.'}
            </li>
          ) : null}
        </ul>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        <Button onClick={onReturn || (() => navigate('/dashboard'))}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Return to Dashboard
        </Button>
      </div>
    </div>
  );
}
