import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/mocks/server";
import { AuthProvider } from "../auth-provider";
import { LoginForm } from "../login-form";

const pushMock = vi.fn();
const refreshMock = vi.fn();
let currentReturnTo: string | null = null;

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
  useSearchParams: () => ({
    get: (key: string) => (key === "returnTo" ? currentReturnTo : null),
  }),
}));

beforeEach(() => {
  pushMock.mockReset();
  refreshMock.mockReset();
  currentReturnTo = null;
  server.use(
    http.get("*/api/auth/me", () =>
      HttpResponse.json(
        { statusCode: 401, error: "UNAUTHORIZED", message: "Unauthorized" },
        { status: 401 },
      ),
    ),
  );
});

afterEach(() => {
  cleanup();
});

function renderLoginForm() {
  return render(
    <AuthProvider>
      <LoginForm />
    </AuthProvider>,
  );
}

describe("LoginForm", () => {
  it("validates fields client-side and blocks submit without calling /api/auth/login", async () => {
    let called = false;
    server.use(
      http.post("*/api/auth/login", () => {
        called = true;
        return HttpResponse.json({}, { status: 200 });
      }),
    );

    renderLoginForm();

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "invalid-email" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(screen.getByLabelText("Email address")).toHaveAttribute(
        "aria-invalid",
        "true",
      );
    });
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(called).toBe(false);
  });

  it("submits LoginDto, refreshes AuthProvider session, and redirects to safe returnTo or /", async () => {
    currentReturnTo = "/studio";
    let meCalls = 0;
    let sentBody: unknown;

    server.use(
      http.get("*/api/auth/me", () => {
        meCalls += 1;
        if (meCalls === 1) {
          return HttpResponse.json(
            { statusCode: 401, error: "UNAUTHORIZED", message: "Unauthorized" },
            { status: 401 },
          );
        }
        return HttpResponse.json(
          {
            id: "00000000-0000-0000-0000-000000000001",
            email: "user@example.com",
            channel: null,
          },
          { status: 200 },
        );
      }),
      http.post("*/api/auth/login", async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json(
          {
            id: "00000000-0000-0000-0000-000000000001",
            email: "user@example.com",
            channel: null,
          },
          { status: 200 },
        );
      }),
    );

    renderLoginForm();

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "StrongPass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/studio");
    });
    expect(sentBody).toEqual({
      email: "user@example.com",
      password: "StrongPass123!",
    });
    expect(meCalls).toBeGreaterThanOrEqual(2);
    expect(refreshMock).toHaveBeenCalled();
  });

  it("rejects unsafe protocol-relative returnTo and redirects to /", async () => {
    currentReturnTo = "//evil.example.com";

    server.use(
      http.post("*/api/auth/login", () =>
        HttpResponse.json(
          {
            id: "00000000-0000-0000-0000-000000000001",
            email: "user@example.com",
            channel: null,
          },
          { status: 200 },
        ),
      ),
    );

    renderLoginForm();

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "StrongPass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/");
    });
  });

  it("displays generic alert on 401 INVALID_CREDENTIALS", async () => {
    server.use(
      http.post("*/api/auth/login", () =>
        HttpResponse.json(
          {
            statusCode: 401,
            error: "INVALID_CREDENTIALS",
            message: "Invalid credentials",
          },
          { status: 401 },
        ),
      ),
    );

    renderLoginForm();

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "wrong-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Invalid email or password",
      );
    });
  });

  it("displays resend CTA on 403 EMAIL_NOT_CONFIRMED and dispatches resend request", async () => {
    let resendBody: unknown;
    server.use(
      http.post("*/api/auth/login", () =>
        HttpResponse.json(
          {
            statusCode: 403,
            error: "EMAIL_NOT_CONFIRMED",
            message: "Email not confirmed",
          },
          { status: 403 },
        ),
      ),
      http.post("*/api/auth/confirmations/resend", async ({ request }) => {
        resendBody = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );

    renderLoginForm();

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "unconfirmed@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "StrongPass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    const resendButton = await screen.findByRole("button", {
      name: "Resend confirmation email",
    });
    fireEvent.click(resendButton);

    await waitFor(() => {
      expect(
        screen.getByText(/confirmation email sent/i),
      ).toBeInTheDocument();
    });
    expect(resendBody).toEqual({ email: "unconfirmed@example.com" });
  });
});
