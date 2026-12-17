import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import Seal from '@/components/brand/Seal';

function Checking() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status">
      <Seal weights={{ A: 0.4, B: 0.35, C: 0.25 }} detail="mini" animate className="size-16" />
      <span className="sr-only">Checking your session</span>
    </div>
  );
}

/** Lets signed-in users through; sends everyone else to sign in and back afterwards. */
export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'checking') return <Checking />;
  if (status === 'signed-out') {
    return <Navigate to="/sign-in" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }
  return <Outlet />;
}

/** Sends signed-in users away from the sign-in and sign-up pages. */
export function RedirectIfSignedIn() {
  const { status } = useAuth();
  if (status === 'checking') return <Checking />;
  if (status === 'signed-in') return <Navigate to="/app" replace />;
  return <Outlet />;
}
