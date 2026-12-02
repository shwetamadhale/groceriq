import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, tokenStore } from "../api/client";
import { AuthContext, type AuthState, type User } from "./context";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  // We only need to wait if there is a saved token to verify
  const [loading, setLoading] = useState(() => tokenStore.get() !== null);

  // On first load: if a token is saved, ask the server who it belongs to
  useEffect(() => {
    if (!tokenStore.get()) return;

    api<{ user: User }>("/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);

  // If any request discovers the token is no longer valid, log out
  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener("auth:expired", onExpired);
    return () => window.removeEventListener("auth:expired", onExpired);
  }, []);

  const refresh = useCallback(async () => {
    const data = await api<{ user: User }>("/auth/me");
    setUser(data.user);
  }, []);

  const finishLogin = useCallback(
    async (token: string) => {
      tokenStore.set(token);
      await refresh();
    },
    [refresh]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const { token } = await api<{ token: string }>("/auth/login", {
        method: "POST",
        body: { email, password },
      });
      await finishLogin(token);
    },
    [finishLogin]
  );

  const register = useCallback(
    async (email: string, password: string, name?: string) => {
      const { token } = await api<{ token: string }>("/auth/register", {
        method: "POST",
        body: { email, password, ...(name && { name }) },
      });
      await finishLogin(token);
    },
    [finishLogin]
  );

  const demo = useCallback(async () => {
    const { token } = await api<{ token: string }>("/auth/demo", { method: "POST" });
    await finishLogin(token);
  }, [finishLogin]);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const value = useMemo<AuthState>(
    () => ({ user, loading, login, register, demo, logout, refresh }),
    [user, loading, login, register, demo, logout, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}