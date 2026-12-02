import { createContext } from "react";

export type User = {
  id: string;
  email: string;
  name: string | null;
  isDemo: boolean;
  preferences: { onboardingDone: boolean } | null;
};

export type AuthState = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name?: string) => Promise<void>;
  demo: () => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
};

export const AuthContext = createContext<AuthState | null>(null);