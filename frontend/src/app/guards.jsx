import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { AccessDeniedPage } from '@/features/access';
import { AuthGatePage, useAuth } from '@/features/auth';
import { navAccessFor } from './navigation.js';

/** Sends unauthenticated guests to the AuthGatePage before rendering protected routes. */
export function ProtectedRoute() {
  const { currentUser, loading, setupRequired } = useAuth();
  const location = useLocation();

  if (loading || setupRequired || !currentUser) {
    return <AuthGatePage />;
  }
  return <Outlet context={{ from: location }} />;
}

/** Redirects signed-in users away from auth routes back to the dashboard or target location. */
export function GuestOnlyRoute() {
  const { currentUser, loading } = useAuth();
  if (!loading && currentUser) {
    return <Navigate to="/dashboard" replace />;
  }
  return <AuthGatePage />;
}

/** Renders the AccessDeniedPage instead of restricted content for Staff. */
export function RequireNavAccess({ item, adminOnly, statements, area, children }) {
  const { role, permissions } = useAuth();
  const target = item ?? { adminOnly, statements, label: area };
  const access = navAccessFor(target, role, permissions.canViewProfitAndStatements);
  if (access === 'hidden') {
    return <AccessDeniedPage area={target.label || area} variant="admin" />;
  }
  if (access === 'locked') {
    return <AccessDeniedPage area={target.label || area} variant="statements" />;
  }
  return <>{children}</>;
}
