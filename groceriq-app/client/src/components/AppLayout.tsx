import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/useAuth";

export default function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="app-header">
        <div>
          <h1>Hi {user?.name ?? "there"}!</h1>
          <p className="tagline">Here&apos;s what you have right now</p>
        </div>
        <button className="btn btn-ghost" onClick={logout}>
          Log out
        </button>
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