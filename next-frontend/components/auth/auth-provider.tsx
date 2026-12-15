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

async function fetchSessionUser(): Promise<AuthUser | null> {
  try {
    const { data, response } = await bffFetch<AuthUser>("/api/auth/me", {
      method: "GET",
    });
    return response.ok && data ? data : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [status, setStatus] = React.useState<AuthStatus>("loading");

  const applySessionUser = React.useCallback((nextUser: AuthUser | null) => {
    setUser(nextUser);
    setStatus(nextUser ? "authenticated" : "unauthenticated");
  }, []);

  const refreshSession = React.useCallback(async () => {
    applySessionUser(await fetchSessionUser());
  }, [applySessionUser]);

  const clearSession = React.useCallback(() => {
    applySessionUser(null);
  }, [applySessionUser]);

  React.useEffect(() => {
    let active = true;

    fetchSessionUser().then((nextUser) => {
      if (active) {
        applySessionUser(nextUser);
      }
    });

    return () => {
      active = false;
    };
  }, [applySessionUser]);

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
