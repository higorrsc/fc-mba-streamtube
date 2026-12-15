import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/mocks/server";
import { ConfirmAccountView } from "../confirm-account-view";

let currentToken: string | null = "valid-token";

vi.mock("next/navigation", () => ({
  useSearchParams: () => ({
    get: (key: string) => (key === "token" ? currentToken : null),
  }),
}));

beforeEach(() => {
  currentToken = "valid-token";
});

afterEach(() => {
  cleanup();
});

describe("ConfirmAccountView", () => {
  it("dispatches POST /api/auth/confirmations once under StrictMode and renders success link to /login", async () => {
    let confirmCalls = 0;
    let sentBody: unknown;

    server.use(
      http.post("*/api/auth/confirmations", async ({ request }) => {
        confirmCalls += 1;
        sentBody = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );

    render(
      <React.StrictMode>
        <ConfirmAccountView />
      </React.StrictMode>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/your account has been confirmed/i),
      ).toBeInTheDocument();
    });

    expect(confirmCalls).toBe(1);
    expect(sentBody).toEqual({ token: "valid-token" });
    expect(
      screen.getByRole("link", { name: "Go to Sign in" }),
    ).toHaveAttribute("href", "/login");
  });

  it("shows inline resend form on 409 and dispatches POST /api/auth/confirmations/resend", async () => {
    let resendBody: unknown;
    currentToken = "expired-token";

    server.use(
      http.post("*/api/auth/confirmations", () =>
        HttpResponse.json(
          {
            statusCode: 409,
            error: "TOKEN_EXPIRED",
            message: "Token expired",
          },
          { status: 409 },
        ),
      ),
      http.post("*/api/auth/confirmations/resend", async ({ request }) => {
        resendBody = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );

    render(<ConfirmAccountView />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/invalid, expired/i);
    });

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "user@example.com" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Resend confirmation email" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText(/confirmation email sent/i),
      ).toBeInTheDocument();
    });
    expect(resendBody).toEqual({ email: "user@example.com" });
  });

  it("handles missing token without calling /api/auth/confirmations", () => {
    currentToken = null;
    let called = false;
    server.use(
      http.post("*/api/auth/confirmations", () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    render(<ConfirmAccountView />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      /token is missing or invalid/i,
    );
    expect(called).toBe(false);
    expect(
      screen.getByRole("button", { name: "Resend confirmation email" }),
    ).toBeInTheDocument();
  });
});
