import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/mocks/server";
import { ResetPasswordForm } from "../reset-password-form";

let currentToken: string | null = "valid-reset-token";

vi.mock("next/navigation", () => ({
  useSearchParams: () => ({
    get: (key: string) => (key === "token" ? currentToken : null),
  }),
}));

beforeEach(() => {
  currentToken = "valid-reset-token";
});

afterEach(() => {
  cleanup();
});

describe("ResetPasswordForm", () => {
  it("validates password and confirmPassword client-side without calling /api/auth/password-resets/confirm", async () => {
    let called = false;
    server.use(
      http.post("*/api/auth/password-resets/confirm", () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    render(<ResetPasswordForm />);

    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "short" },
    });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "different" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));

    await waitFor(() => {
      expect(screen.getByLabelText("New password")).toHaveAttribute(
        "aria-invalid",
        "true",
      );
    });
    expect(screen.getByLabelText("Confirm new password")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(called).toBe(false);
  });

  it("submits ConfirmPasswordResetDto and renders success confirmation with link to /login on 204", async () => {
    let sentBody: unknown;
    server.use(
      http.post("*/api/auth/password-resets/confirm", async ({ request }) => {
        sentBody = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );

    render(<ResetPasswordForm />);

    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "NewStrongPass123!" },
    });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "NewStrongPass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));

    await waitFor(() => {
      expect(
        screen.getByText(/your password has been reset/i),
      ).toBeInTheDocument();
    });
    expect(sentBody).toEqual({
      token: "valid-reset-token",
      password: "NewStrongPass123!",
    });
    expect(
      screen.getByRole("link", { name: "Go to Sign in" }),
    ).toHaveAttribute("href", "/login");
  });

  it("displays root.serverError alert when reset token is invalid or expired (400)", async () => {
    server.use(
      http.post("*/api/auth/password-resets/confirm", () =>
        HttpResponse.json(
          {
            statusCode: 400,
            error: "INVALID_TOKEN",
            message: "Invalid or expired reset token",
          },
          { status: 400 },
        ),
      ),
    );

    render(<ResetPasswordForm />);

    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "NewStrongPass123!" },
    });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "NewStrongPass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        /invalid or expired reset token/i,
      );
    });
  });

  it("renders alert and link to /forgot-password when token query param is missing", () => {
    currentToken = null;
    render(<ResetPasswordForm />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      /token is missing or invalid/i,
    );
    expect(
      screen.getByRole("link", { name: "Request a new reset link" }),
    ).toHaveAttribute("href", "/forgot-password");
  });
});
