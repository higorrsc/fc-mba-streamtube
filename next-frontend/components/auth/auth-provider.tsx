"use client";

import * as React from "react";
import type { components } from "@/lib/api/schema";
import { bffFetch } from "@/lib/bff/client";

export type AuthUser = components["schemas"]["AuthUserResponseDto"];
export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  refreshSession: () => Promise<void>;
  clearSession: () => void;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [status, setStatus] = React.useState<AuthStatus>("loading");

  const refreshSession = React.useCallback(async () => {
    const { data, response } = await bffFetch<AuthUser>("/api/auth/me", {
      method: "GET",
    });

    if (response.ok && data) {
      setUser(data);
      setStatus("authenticated");
      return;
    }

    setUser(null);
    setStatus("unauthenticated");
  }, []);

  const clearSession = React.useCallback(() => {
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  React.useEffect(() => {
    let active = true;

    bffFetch<AuthUser>("/api/auth/me", { method: "GET" })
      .then(({ data, response }) => {
        if (!active) return;
        if (response.ok && data) {
          setUser(data);
          setStatus("authenticated");
        } else {
          setUser(null);
          setStatus("unauthenticated");
        }
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        setStatus("unauthenticated");
      });

    return () => {
      active = false;
    };
  }, []);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      refreshSession,
      clearSession,
    }),
    [user, status, refreshSession, clearSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
