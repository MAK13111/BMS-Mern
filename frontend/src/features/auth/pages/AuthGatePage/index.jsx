import {
  ArrowRight,
  CircleAlert,
  CircleCheck,
  Eye,
  EyeOff,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Skeleton } from '@/shared/ui/skeleton';
import { AuthLayout } from '../../components/AuthLayout.jsx';
import { useAuth } from '../../state/AuthContext.jsx';

export default function AuthGatePage() {
  const {
    setupRequired,
    bootstrapError,
    loading,
    setupInitialAdmin,
    login,
    refreshSession,
  } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (loading) {
    return (
      <AuthLayout>
        <div className="card-surface p-7 sm:p-8">
          <Skeleton className="mb-5 size-12 rounded-2xl" />
          <Skeleton className="h-7 w-48" />
          <Skeleton className="mt-2 h-4 w-72" />
          <div className="mt-6 space-y-4">
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        </div>
      </AuthLayout>
    );
  }

  if (bootstrapError) {
    return (
      <AuthLayout>
        <div className="card-surface p-7 sm:p-8">
          <div className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-red-50 text-red-600 ring-1 ring-red-100 dark:text-red-400">
            <CircleAlert className="size-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-[24px] font-bold tracking-[-0.03em] text-ink">
            Backend Connection Error
          </h1>
          <p
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-[13px] font-medium text-red-700"
          >
            {bootstrapError}
          </p>
          <Button className="mt-6 w-full" size="lg" onClick={refreshSession}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Retry Connection
          </Button>
        </div>
      </AuthLayout>
    );
  }

  async function handleSetup(event) {
    event.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Username and password are required.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await setupInitialAdmin({ username: username.trim(), password, confirmPassword });
    } catch (err) {
      setError(err.message || 'Could not create Admin account');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Enter both username and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login({ username: username.trim(), password });
    } catch (err) {
      setError(err.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      {setupRequired ? (
        <div>
          <div className="mb-6 flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
            <ShieldCheck className="size-6" strokeWidth={2} aria-hidden="true" />
          </div>

          <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-brand-700">
            First-time setup · Step 1 of 1
          </p>
          <h1 className="mt-1.5 font-display text-[28px] font-bold leading-tight tracking-[-0.04em] text-ink sm:text-[31px]">
            Create Admin Account
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
            No users exist yet. Create the shop owner (Admin) account to unlock the system and manage staff access.
          </p>

          <form onSubmit={handleSetup} noValidate className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="setup-username">Username</Label>
              <div className="relative">
                <UserRound
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <Input
                  id="setup-username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setError('');
                  }}
                  placeholder="owner"
                  autoComplete="username"
                  required
                  className="pl-10"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="setup-password">Password</Label>
              <div className="relative">
                <LockKeyhole
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <Input
                  id="setup-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  placeholder="At least 6 characters"
                  autoComplete="new-password"
                  required
                  className="pl-10 pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-canvas hover:text-ink"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              <p className="flex items-center gap-1.5 text-[11px] text-muted">
                <CircleCheck
                  className={cn(
                    'size-3.5 shrink-0',
                    password.length >= 6 ? 'text-brand-600' : 'text-slate-300'
                  )}
                  aria-hidden="true"
                />
                Minimum 6 characters
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="setup-confirm">Confirm Password</Label>
              <div className="relative">
                <LockKeyhole
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <Input
                  id="setup-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setError('');
                  }}
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  required
                  className="pl-10 pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  className="absolute right-2 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-canvas hover:text-ink"
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirm ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] font-medium text-red-700"
              >
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}

            <Button type="submit" size="lg" loading={submitting} className="mt-2 w-full">
              Create Admin &amp; Sign In
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </form>
        </div>
      ) : (
        <div>
          <div className="mb-6 flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
            <LockKeyhole className="size-6" strokeWidth={2} aria-hidden="true" />
          </div>

          <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-brand-700">
            Welcome back
          </p>
          <h1 className="mt-1.5 font-display text-[28px] font-bold leading-tight tracking-[-0.04em] text-ink sm:text-[31px]">
            Sign In to BMS
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
            Sign in with your Admin or Staff account to open billing, inventory, and books.
          </p>

          <form onSubmit={handleLogin} noValidate className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="login-username">Username</Label>
              <div className="relative">
                <UserRound
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <Input
                  id="login-username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setError('');
                  }}
                  placeholder="Enter username"
                  autoComplete="username"
                  required
                  className="pl-10"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">Password</Label>
              <div className="relative">
                <LockKeyhole
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  placeholder="Enter password"
                  autoComplete="current-password"
                  required
                  className="pl-10 pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-canvas hover:text-ink"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] font-medium text-red-700"
              >
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}

            <Button type="submit" size="lg" loading={submitting} className="mt-2 w-full">
              Sign In
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </form>
        </div>
      )}
    </AuthLayout>
  );
}
