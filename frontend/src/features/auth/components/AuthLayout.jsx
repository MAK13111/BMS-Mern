import { Check, Moon, ScanLine, Sparkles, Sun } from 'lucide-react';
import { useTheme } from '@/shared/theme/ThemeProvider.jsx';
import { BrandMark } from '@/shared/components/brand-mark';
import { SHOP_INFO } from '@/shared/mock/shop';

const HIGHLIGHTS = [
  'Fast POS billing with barcodes and Old Data stock',
  'Purchases, borrow, exchanges and returns in one place',
  'Reports and double-entry accounting that stay in step',
];

const BARS = [38, 62, 46, 78, 56, 88, 68];

export function AuthLayout({ children }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-[minmax(0,46%)_minmax(0,54%)]">
      <aside className="auth-art relative hidden min-h-dvh flex-col overflow-hidden p-10 text-white lg:flex xl:p-14">
        <div className="dot-grid pointer-events-none absolute inset-0 opacity-35" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -right-28 top-[18%] size-80 rounded-full border border-white/10"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-10 top-[24%] size-48 rounded-full border border-white/10"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-16 size-72 rounded-full bg-brand-500/20 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex items-center gap-3">
          <BrandMark size="md" className="bg-white/10 ring-white/25 shadow-none backdrop-blur-sm" />
          <div>
            <p className="font-display text-[19px] font-extrabold leading-tight tracking-[-0.02em]">
              {SHOP_INFO.name}
            </p>
            <p className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-white/50">
              Business Management Suite
            </p>
          </div>
        </div>

        <div className="relative my-auto max-w-[540px] py-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/8 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#ead9b9] backdrop-blur-sm">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Retail, made clear
          </span>
          <h1 className="mt-5 font-display text-[38px] font-bold leading-[1.06] tracking-[-0.045em] xl:text-[47px]">
            Run the shop floor.
            <br />
            <span className="text-[#ead9b9]">Not the paperwork.</span>
          </h1>
          <p className="mt-5 max-w-[440px] text-[14px] leading-relaxed text-white/70">
            One calm place for billing, stock, borrowing and books — built for a retail shop that never
            stops moving.
          </p>

          <ul className="mt-7 space-y-3">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-start gap-3 text-[13px] font-medium text-white/85">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-400/20 text-brand-200 ring-1 ring-brand-300/25 dark:text-brand-800 dark:ring-brand-400/35">
                  <Check className="size-3" strokeWidth={2.8} aria-hidden="true" />
                </span>
                {item}
              </li>
            ))}
          </ul>

          <div className="mt-9 grid max-w-[470px] grid-cols-[1.12fr_0.88fr] gap-3.5">
            <div className="rounded-2xl border border-white/12 bg-white/[0.08] p-4 shadow-[0_20px_50px_-28px_rgba(0,0,0,0.7)] backdrop-blur-md">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-white/55">
                  Today&apos;s sales
                </span>
                <span className="tnum rounded-full bg-brand-400/20 px-2 py-0.5 text-[10px] font-bold text-brand-100 dark:text-brand-900">
                  +12.4%
                </span>
              </div>
              <p className="tnum mt-2 font-display text-[25px] font-bold tracking-[-0.03em]">
                ₹28,450.00
              </p>
              <div className="mt-4 flex h-14 items-end gap-1.5" aria-hidden="true">
                {BARS.map((height, index) => (
                  <span
                    key={index}
                    style={{ height: `${height}%` }}
                    className={
                      index === 5
                        ? 'flex-1 rounded-t-[4px] bg-sand-300'
                        : 'flex-1 rounded-t-[4px] bg-white/22'
                    }
                  />
                ))}
              </div>
              <div className="mt-2 flex justify-between text-[9px] font-semibold uppercase tracking-[0.1em] text-white/35">
                <span>10 am</span>
                <span>8 pm</span>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-white/12 bg-white/[0.06] p-4 backdrop-blur-md">
              <div>
                <div className="flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-[0.13em] text-[#ead9b9]">
                  <ScanLine className="size-3.5" aria-hidden="true" />
                  Just scanned
                </div>
                <p className="mt-2.5 text-[12.5px] font-bold leading-snug">Oxford Club Shirt</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-white/50">Men · Size L · 1 pc</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[11px]">
                <span className="text-white/50">Bill total</span>
                <span className="tnum font-bold">₹3,498.00</span>
              </div>
            </div>
          </div>
        </div>

        <div className="relative flex items-center justify-between text-[10.5px] font-medium text-white/40">
          <span>Server-verified authentication &amp; roles</span>
          <span>Made for Indian retail</span>
        </div>
      </aside>

      <main className="relative flex min-h-dvh flex-col">
        <button
          type="button"
          onClick={toggleTheme}
          className="absolute right-5 top-5 z-10 inline-flex size-10 items-center justify-center rounded-xl border border-line bg-surface text-muted shadow-[0_1px_2px_rgba(19,35,31,0.04)] transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 lg:right-6 lg:top-6"
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? (
            <Sun className="size-[18px]" aria-hidden="true" />
          ) : (
            <Moon className="size-[18px]" aria-hidden="true" />
          )}
        </button>

        <div className="flex items-center justify-between pl-5 pr-16 pt-5 lg:hidden">
          <div className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <div>
              <p className="font-display text-[16px] font-extrabold leading-tight tracking-[-0.02em]">
                {SHOP_INFO.name}
              </p>
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted">
                Business Management Suite
              </p>
            </div>
          </div>
          <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
            BMS
          </span>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-10 lg:px-12 xl:px-20">
          <div className="page-enter w-full max-w-[448px]">{children}</div>
        </div>

        <p className="px-5 pb-5 text-center text-[10.5px] leading-relaxed text-muted lg:px-10">
          Vastraa BMS · Role-enforced retail accounting &amp; POS
        </p>
      </main>
    </div>
  );
}
