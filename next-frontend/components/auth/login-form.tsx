"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { components } from "@/lib/api/schema";
import { bffFetch } from "@/lib/bff/client";
import { loginSchema, type LoginFormValues } from "@/lib/auth/schemas";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AuthUser = components["schemas"]["AuthUserResponseDto"];

function resolveReturnTo(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
    return "/";
  }
  return raw;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshSession } = useAuth();

  const [unconfirmedEmail, setUnconfirmedEmail] = React.useState<string | null>(
    null,
  );
  const [resendState, setResendState] = React.useState<
    "idle" | "sending" | "sent" | "error"
  >("idle");
  const [resendMessage, setResendMessage] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: LoginFormValues) {
    setUnconfirmedEmail(null);
    setResendState("idle");
    setResendMessage(null);

    try {
      const { error, response } = await bffFetch<AuthUser>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: values.email,
          password: values.password,
        }),
      });

      if (response.ok) {
        await refreshSession();
        const target = resolveReturnTo(searchParams.get("returnTo"));
        router.push(target);
        router.refresh();
        return;
      }

      if (response.status === 403 && error?.error === "EMAIL_NOT_CONFIRMED") {
        setUnconfirmedEmail(values.email);
        return;
      }

      if (response.status === 401 || error?.error === "INVALID_CREDENTIALS") {
        setError("root.serverError", {
          message: "Invalid email or password",
        });
        return;
      }

      if (response.status === 400 && error?.error === "VALIDATION_ERROR") {
        const msg = Array.isArray(error.message)
          ? error.message.join(", ")
          : error.message;
        setError("root.serverError", {
          message: msg || "Please check your login details.",
        });
        return;
      }

      if (response.status === 429) {
        setError("root.serverError", {
          message: "Too many attempts. Please wait a moment and try again.",
        });
        return;
      }

      setError("root.serverError", {
        message: "Unable to sign in right now. Please try again.",
      });
    } catch {
      setError("root.serverError", {
        message: "Network error. Please check your connection and try again.",
      });
    }
  }

  async function handleResendConfirmation() {
    if (!unconfirmedEmail) return;
    setResendState("sending");
    setResendMessage(null);

    try {
      const { response } = await bffFetch<void>(
        "/api/auth/confirmations/resend",
        {
          method: "POST",
          body: JSON.stringify({ email: unconfirmedEmail }),
        },
      );

      if (response.ok) {
        setResendState("sent");
        setResendMessage(
          "Confirmation email sent! Please check your inbox.",
        );
        return;
      }

      if (response.status === 429) {
        setResendState("error");
        setResendMessage(
          "Too many resend attempts. Please wait a moment and try again.",
        );
        return;
      }

      setResendState("error");
      setResendMessage("Unable to resend confirmation email right now.");
    } catch {
      setResendState("error");
      setResendMessage("Network error while resending confirmation email.");
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="flex w-full flex-col gap-6"
    >
      {errors.root?.serverError?.message ? (
        <div
          role="alert"
          className="rounded-[var(--radius-1-5)] border border-destructive/40 bg-destructive/10 px-[var(--spacing-3)] py-[var(--spacing-2-5)] text-body-md text-destructive"
        >
          {errors.root.serverError.message}
        </div>
      ) : null}

      {unconfirmedEmail ? (
        <div
          role="alert"
          className="flex flex-col gap-[var(--spacing-2)] rounded-[var(--radius-1-5)] border border-destructive/40 bg-destructive/10 px-[var(--spacing-3)] py-[var(--spacing-2-5)] text-body-md text-destructive"
        >
          <p>Your email address is not confirmed yet.</p>
          <div className="flex flex-col items-start gap-[var(--spacing-1)]">
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0 text-link"
              disabled={resendState === "sending" || resendState === "sent"}
              onClick={handleResendConfirmation}
            >
              {resendState === "sending"
                ? "Sending..."
                : "Resend confirmation email"}
            </Button>
            {resendMessage ? (
              <p
                role="status"
                className={
                  resendState === "error"
                    ? "text-body-sm text-destructive"
                    : "text-body-sm text-foreground"
                }
              >
                {resendMessage}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="flex w-full flex-col gap-[var(--spacing-2)]">
        <Label htmlFor="email" className="whitespace-nowrap">
          Email address
        </Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="Enter your email"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
        {errors.email?.message ? (
          <p id="email-error" className="text-body-sm text-destructive">
            {errors.email.message}
          </p>
        ) : null}
      </div>

      <div className="flex w-full flex-col gap-[var(--spacing-2)]">
        <div className="flex w-full items-center justify-between gap-2">
          <Label htmlFor="password" className="whitespace-nowrap">
            Password
          </Label>
          <Link
            href="/forgot-password"
            className="rounded-[var(--radius-0-5)] text-body-md whitespace-nowrap text-link hover:underline focus:outline-none focus:shadow-focus-ring"
          >
            Forgot password?
          </Link>
        </div>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...register("password")}
        />
        {errors.password?.message ? (
          <p id="password-error" className="text-body-sm text-destructive">
            {errors.password.message}
          </p>
        ) : null}
      </div>

      <Button type="submit" loading={isSubmitting} className="w-full">
        {isSubmitting ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}
