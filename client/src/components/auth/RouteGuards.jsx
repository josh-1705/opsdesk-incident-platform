import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

function SessionLoader() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 text-slate-700 dark:bg-zinc-950 dark:text-zinc-300">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs dark:bg-indigo-600">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
      <p className="text-xs font-medium tracking-wide text-slate-500 dark:text-zinc-400">
        Verifying OpsDesk session...
      </p>
    </div>
  );
}

export function ProtectedRoute() {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <SessionLoader />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

export function GuestRoute() {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <SessionLoader />;
  }

  if (isAuthenticated) {
    const from = location.state?.from;
    const destination = from ? `${from.pathname}${from.search || ''}` : '/';
    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
}
