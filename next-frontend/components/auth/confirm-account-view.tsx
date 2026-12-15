"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { bffFetch } from "@/lib/bff/client";
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from "@/lib/auth/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ConfirmState = "loading" | "success" | "error";

export function ConfirmAccountView() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";

  const triggeredRef = React.useRef(false);
  const [state, setState] = React.useState<ConfirmState>(() =>
    token ? "loading" : "error",
  );
  const [errorMessage, setErrorMessage] = React.useState<string>(() =>
    token ? "" : "Confirmation token is missing or invalid.",
  );
  const [resendSuccess, setResendSuccess] = React.useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  React.useEffect(() => {
    if (!token) {
      setState("error");
      setErrorMessage("Confirmation token is missing or invalid.");
      return;
    }

    if (triggeredRef.current) return;
    triggeredRef.current = true;

    bffFetch<void>("/api/auth/confirmations", {
      method: "POST",
      body: JSON.stringify({ token }),
    })
      .then(({ error, response }) => {
        if (response.ok) {
          setState("success");
          return;
        }

        setState("error");
        if (response.status === 409) {
          setErrorMessage(
            "This confirmation link is invalid, expired, or has already been used.",
          );
          return;
        }
        if (response.status === 400) {
          const msg = Array.isArray(error?.message)
            ? error.message.join(", ")
            : error?.message;
          setErrorMessage(msg || "Confirmation token is invalid.");
          return;
        }
        if (response.status === 429) {
          setErrorMessage(
            "Too many attempts. Please wait a moment and try again.",
          );
          return;
        }
        setErrorMessage("Unable to confirm your account right now.");
      })
      .catch(() => {
        setState("error");
        setErrorMessage("Network error while confirming your account.");
      });
  }, [token]);

  async function onResendSubmit(values: ForgotPasswordFormValues) {
    setResendSuccess(false);
    try {
      const { error, response } = await bffFetch<void>(
        "/api/auth/confirmations/resend",
        {
          method: "POST",
          body: JSON.stringify({ email: values.email }),
        },
      );

      if (response.ok) {
        setResendSuccess(true);
        return;
      }

      if (response.status === 400 && error?.error === "VALIDATION_ERROR") {
        const msg = Array.isArray(error.message)
          ? error.message.join(", ")
          : error.message;
        setError("email", { message: msg || "Enter a valid email address" });
        return;
      }

      if (response.status === 429) {
        setError("root.serverError", {
          message: "Too many attempts. Please wait a moment and try again.",
        });
        return;
      }

      setError("root.serverError", {
        message: "Unable to resend confirmation email right now.",
      });
    } catch {
      setError("root.serverError", {
        message: "Network error. Please check your connection and try again.",
      });
    }
  }

  if (state === "loading") {
    return (
      <div
        role="status"
        className="w-full rounded-[var(--radius-2)] border border-border bg-secondary/40 p-[var(--spacing-4)] text-center text-body-md text-foreground"
      >
        Confirming your account...
      </div>
    );
  }

  if (state === "success") {
    return (
      <div
        role="status"
        className="flex w-full flex-col items-center gap-[var(--spacing-4)] rounded-[var(--radius-2)] border border-border bg-secondary/40 p-[var(--spacing-4)] text-center"
      >
        <p className="text-body-md font-medium text-foreground">
          Your account has been confirmed! You can now sign in.
        </p>
        <Button asChild className="w-full">
          <Link href="/login">Go to Sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-[var(--spacing-5)]">
      <div
        role="alert"
        className="rounded-[var(--radius-1-5)] border border-destructive/40 bg-destructive/10 px-[var(--spacing-3)] py-[var(--spacing-2-5)] text-body-md text-destructive"
      >
        {errorMessage}
      </div>

      {resendSuccess ? (
        <div
          role="status"
          className="rounded-[var(--radius-2)] border border-border bg-secondary/40 p-[var(--spacing-4)] text-center text-body-md font-medium text-foreground"
        >
          Confirmation email sent! Please check your inbox.
        </div>
      ) : (
        <form
          onSubmit={handleSubmit(onResendSubmit)}
          noValidate
          className="flex w-full flex-col gap-4"
        >
          {errors.root?.serverError?.message ? (
            <div
              role="alert"
              className="rounded-[var(--radius-1-5)] border border-destructive/40 bg-destructive/10 px-[var(--spacing-3)] py-[var(--spacing-2-5)] text-body-md text-destructive"
            >
              {errors.root.serverError.message}
            </div>
          ) : null}

          <div className="flex w-full flex-col gap-[var(--spacing-2)]">
            <Label htmlFor="resend-email" className="whitespace-nowrap">
              Email address
            </Label>
            <Input
              id="resend-email"
              type="email"
              autoComplete="email"
              placeholder="Enter your email"
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? "resend-email-error" : undefined}
              {...register("email")}
            />
            {errors.email?.message ? (
              <p
                id="resend-email-error"
                className="text-body-sm text-destructive"
              >
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <Button type="submit" loading={isSubmitting} className="w-full">
            {isSubmitting ? "Sending..." : "Resend confirmation email"}
          </Button>
        </form>
      )}
    </div>
  );
}
