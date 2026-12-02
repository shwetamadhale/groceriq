import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/useAuth";

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function signUpForReal() {
    logout();
    navigate("/register");
  }

  return (
    <>
      {user?.isDemo && (
        <div className="demo-banner" role="status">
          You&apos;re exploring a demo account with sample data. It resets after 24 hours.{" "}
          <button className="link-btn" onClick={signUpForReal}>
            Create a real account
          </button>
        </div>
      )}

      <header className="app-header">
        <div>
          <h1>Hi {user?.name ?? "there"}!</h1>
          <p className="tagline">Here&apos;s what you have right now</p>
        </div>
        <div className="header-actions">
          <Link className="link-btn" to="/" onClick={logout}>
            Home
          </Link>
          <button className="btn btn-ghost" onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      <nav className="app-nav" aria-label="Main">
        <NavLink to="/app" end>
          Pantry
        </NavLink>
        <NavLink to="/app/meals">Meals</NavLink>
        <NavLink to="/app/shopping">Shopping</NavLink>
        <NavLink to="/app/insights">Insights</NavLink>
      </nav>

      <Outlet />
    </>
  );
}