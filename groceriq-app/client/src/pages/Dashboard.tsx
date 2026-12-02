import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../auth/useAuth";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [total, setTotal] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    api<{ total: number }>("/pantry?limit=1")
      .then((data) => {
        if (!cancelled) setTotal(data.total);
      })
      .catch(() => {
        if (!cancelled) setTotal(null);
      });

    return () => {
      cancelled = true;
    };
  }, []);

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

      <main className="app-main">
        <p>
          {total === null
            ? "Loading your pantry…"
            : `You have ${total} item${total === 1 ? "" : "s"} in your pantry.`}
        </p>
      </main>
    </>
  );
}