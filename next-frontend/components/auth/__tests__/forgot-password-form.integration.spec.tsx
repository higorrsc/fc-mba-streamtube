import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/mocks/server";
import { ForgotPasswordForm } from "../forgot-password-form";

afterEach(() => {
  cleanup();
});

describe("ForgotPasswordForm", () => {
  it("validates email client-side and blocks submit without calling /api/auth/forgot-password", async () => {
    let called = false;
    server.use(
      http.post("*/api/auth/forgot-password", () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    render(<ForgotPasswordForm />);

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "not-an-email" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));

    await waitFor(() => {
      expect(screen.getByLabelText("Email address")).toHaveAttribute(
        "aria-invalid",
        "true",
      );
    });
    expect(called).toBe(false);
  });

  it("submits RequestPasswordResetDto and displays neutral confirmation on 204", async () => {
    let sentBody: unknown;
    server.use(
      http.post("*/api/auth/forgot-password", async ({ request }) => {
        sentBody = await request.json();
        await new Promise((resolve) => setTimeout(resolve, 20));
        return new HttpResponse(null, { status: 204 });
      }),
    );

    render(<ForgotPasswordForm />);

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "user@example.com" },
    });
    const submitButton = screen.getByRole("button", { name: "Send reset link" });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(submitButton).toBeDisabled();
    });

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(/if an account exists for that email/i);
    expect(sentBody).toEqual({ email: "user@example.com" });
  });

  it("maps 400 VALIDATION_ERROR to the email field", async () => {
    server.use(
      http.post("*/api/auth/forgot-password", () =>
        HttpResponse.json(
          {
            statusCode: 400,
            error: "VALIDATION_ERROR",
            message: ["email must be an email"],
          },
          { status: 400 },
        ),
      ),
    );

    render(<ForgotPasswordForm />);

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "user@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));

    await waitFor(() => {
      expect(screen.getByLabelText("Email address")).toHaveAttribute(
        "aria-invalid",
        "true",
      );
    });
    expect(screen.getByText("email must be an email")).toBeInTheDocument();
  });

  it("displays root.serverError alert on 429 rate limit", async () => {
    server.use(
      http.post("*/api/auth/forgot-password", () =>
        HttpResponse.json(
          {
            statusCode: 429,
            error: "TOO_MANY_REQUESTS",
            message: "Rate limit exceeded",
          },
          { status: 429 },
        ),
      ),
    );

    render(<ForgotPasswordForm />);

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "user@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        /too many attempts/i,
      );
    });
  });
});
