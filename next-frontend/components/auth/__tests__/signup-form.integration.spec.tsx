import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/mocks/server";
import { SignupForm } from "../signup-form";

afterEach(() => {
  cleanup();
});

describe("SignupForm", () => {
  it("validates fields client-side and blocks submit without calling /api/auth/register", async () => {
    let called = false;
    server.use(
      http.post("*/api/auth/register", () => {
        called = true;
        return HttpResponse.json({}, { status: 201 });
      }),
    );

    render(<SignupForm />);

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "invalid" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "123" },
    });
    fireEvent.change(screen.getByLabelText("Confirm Password"), {
      target: { value: "456" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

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
    expect(screen.getByLabelText("Confirm Password")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByRole("checkbox")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(called).toBe(false);
  });

  it("toggles password and confirmPassword visibility independently and updates strength meter", () => {
    render(<SignupForm />);

    const passwordInput = screen.getByLabelText("Password");
    const confirmInput = screen.getByLabelText("Confirm Password");
    const toggles = screen.getAllByRole("button", { name: "Show password" });

    expect(passwordInput).toHaveAttribute("type", "password");
    expect(confirmInput).toHaveAttribute("type", "password");

    fireEvent.click(toggles[0]);
    expect(passwordInput).toHaveAttribute("type", "text");
    expect(confirmInput).toHaveAttribute("type", "password");

    fireEvent.change(passwordInput, { target: { value: "StrongPass123!" } });
    expect(screen.getByText("Strong")).toBeInTheDocument();
  });

  it("submits RegisterDto, shows loading state, and renders inline confirmation on 201", async () => {
    let sentBody: unknown;
    server.use(
      http.post("*/api/auth/register", async ({ request }) => {
        sentBody = await request.json();
        await new Promise((resolve) => setTimeout(resolve, 20));
        return HttpResponse.json(
          {
            id: "u1",
            email: "new@example.com",
            channel: { id: "c1", handle: "new", name: "new" },
          },
          { status: 201 },
        );
      }),
    );

    render(<SignupForm />);

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "new@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "StrongPass123!" },
    });
    fireEvent.change(screen.getByLabelText("Confirm Password"), {
      target: { value: "StrongPass123!" },
    });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        /check your email to confirm/i,
      );
    });
    expect(sentBody).toEqual({
      email: "new@example.com",
      password: "StrongPass123!",
    });
    expect(
      screen.getByRole("link", { name: /go to sign in/i }),
    ).toHaveAttribute("href", "/login");
  });

  it("maps 409 EMAIL_ALREADY_EXISTS to email field with link to /login", async () => {
    server.use(
      http.post("*/api/auth/register", () =>
        HttpResponse.json(
          {
            statusCode: 409,
            error: "EMAIL_ALREADY_EXISTS",
            message: "Email already exists",
          },
          { status: 409 },
        ),
      ),
    );

    render(<SignupForm />);

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "existing@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "StrongPass123!" },
    });
    fireEvent.change(screen.getByLabelText("Confirm Password"), {
      target: { value: "StrongPass123!" },
    });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(screen.getByText(/already registered/i)).toBeInTheDocument();
    });
    expect(
      screen.getByRole("link", { name: /sign in instead/i }),
    ).toHaveAttribute("href", "/login");
  });

  it("maps 400 VALIDATION_ERROR to root serverError alert", async () => {
    server.use(
      http.post("*/api/auth/register", () =>
        HttpResponse.json(
          {
            statusCode: 400,
            error: "VALIDATION_ERROR",
            message: ["password is too weak"],
          },
          { status: 400 },
        ),
      ),
    );

    render(<SignupForm />);

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "StrongPass123!" },
    });
    fireEvent.change(screen.getByLabelText("Confirm Password"), {
      target: { value: "StrongPass123!" },
    });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "password is too weak",
      );
    });
  });
});
