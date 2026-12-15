import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/mocks/server";
import { AuthProvider, useAuth } from "../auth-provider";

afterEach(() => {
  cleanup();
});

function AuthProbe() {
  const { user, status, refreshSession, clearSession } = useAuth();
  return (
    <div>
      <span data-testid="status">{status}</span>
      <span data-testid="email">{user?.email ?? "none"}</span>
      <button type="button" onClick={() => void refreshSession()}>
        Refresh
      </button>
      <button type="button" onClick={clearSession}>
        Clear
      </button>
    </div>
  );
}

describe("AuthProvider", () => {
  it("hydrates loading -> authenticated when GET /api/auth/me returns 200", async () => {
    server.use(
      http.get("*/api/auth/me", () =>
        HttpResponse.json({
          id: "user-1",
          email: "alice@example.com",
          channel: { id: "ch-1", handle: "alice", name: "Alice" },
        }),
      ),
    );

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    expect(screen.getByTestId("status")).toHaveTextContent("loading");

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated");
    });
    expect(screen.getByTestId("email")).toHaveTextContent("alice@example.com");

    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated");
    expect(screen.getByTestId("email")).toHaveTextContent("none");
  });

  it("hydrates loading -> unauthenticated when GET /api/auth/me returns 401 and refresh fails", async () => {
    server.use(
      http.get("*/api/auth/me", () =>
        HttpResponse.json(
          { statusCode: 401, error: "UNAUTHORIZED", message: "Unauthorized" },
          { status: 401 },
        ),
      ),
      http.post("*/api/auth/refresh", () =>
        HttpResponse.json(
          { statusCode: 401, error: "UNAUTHORIZED", message: "No refresh" },
          { status: 401 },
        ),
      ),
    );

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated");
    });
    expect(screen.getByTestId("email")).toHaveTextContent("none");
  });

  it("throws explicit error when useAuth is called outside AuthProvider", () => {
    expect(() => render(<AuthProbe />)).toThrow(
      "useAuth must be used within an AuthProvider",
    );
  });
});
