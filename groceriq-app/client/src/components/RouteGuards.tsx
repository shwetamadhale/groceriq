import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth/useAuth";

// Must be logged in
export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div className="center">Loading…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

// Must be logged OUT (login and register pages)
export function PublicOnlyRoute() {
  const { user, loading } = useAuth();

  if (loading) return <div className="center">Loading…</div>;
  if (user) return <Navigate to="/app" replace />;
  return <Outlet />;
}

// The main app is only for users who finished onboarding
export function RequireOnboarding() {
  const { user } = useAuth();

  if (user && !user.preferences?.onboardingDone) {
    return <Navigate to="/onboarding" replace />;
  }
  return <Outlet />;
}

// The onboarding page is only for users who have NOT finished it
export function OnboardingOnly() {
  const { user } = useAuth();

  if (user?.preferences?.onboardingDone) {
    return <Navigate to="/app" replace />;
  }
  return <Outlet />;
}