"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { bffFetch } from "@/lib/bff/client";
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from "@/lib/auth/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordStrengthMeter } from "@/components/auth/password-strength-meter";
import { PasswordVisibilityToggle } from "@/components/auth/password-visibility-toggle";

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";

  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [isSuccess, setIsSuccess] = React.useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  });

  const passwordValue = watch("password") ?? "";

  async function onSubmit(values: ResetPasswordFormValues) {
    try {
      const { error, response } = await bffFetch<void>(
        "/api/auth/password-resets/confirm",
        {
          method: "POST",
          body: JSON.stringify({
            token,
            password: values.password,
          }),
        },
      );

      if (response.ok) {
        setIsSuccess(true);
        return;
      }

      if (response.status === 400) {
        const msg = Array.isArray(error?.message)
          ? error.message.join(", ")
          : error?.message;
        setError("root.serverError", {
          message:
            msg || "This password reset link is invalid or has expired.",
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
        message: "Unable to reset your password right now. Please try again.",
      });
    } catch {
      setError("root.serverError", {
        message: "Network error. Please check your connection and try again.",
      });
    }
  }

  if (!token) {
    return (
      <div className="flex w-full flex-col items-center gap-[var(--spacing-4)] text-center">
        <div
          role="alert"
          className="w-full rounded-[var(--radius-1-5)] border border-destructive/40 bg-destructive/10 px-[var(--spacing-3)] py-[var(--spacing-2-5)] text-body-md text-destructive"
        >
          Password reset token is missing or invalid.
        </div>
        <Link
          href="/forgot-password"
          className="text-body-md font-medium text-link underline-offset-4 hover:underline"
        >
          Request a new reset link
        </Link>
      </div>
    );
  }

  if (isSuccess) {
    return (
      <div
        role="status"
        className="flex w-full flex-col items-center gap-[var(--spacing-4)] rounded-[var(--radius-2)] border border-border bg-secondary/40 p-[var(--spacing-4)] text-center"
      >
        <p className="text-body-md font-medium text-foreground">
          Your password has been reset! You can now sign in with your new
          password.
        </p>
        <Button asChild className="w-full">
          <Link href="/login">Go to Sign in</Link>
        </Button>
      </div>
    );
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

      <div className="flex w-full flex-col gap-[var(--spacing-2)]">
        <Label htmlFor="password" className="whitespace-nowrap">
          New password
        </Label>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Enter your new password"
            className="pr-10"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? "password-error" : undefined}
            {...register("password")}
          />
          <PasswordVisibilityToggle
            visible={showPassword}
            onToggle={() => setShowPassword((prev) => !prev)}
            className="absolute top-1/2 right-2 -translate-y-1/2"
          />
        </div>
        {errors.password?.message ? (
          <p id="password-error" className="text-body-sm text-destructive">
            {errors.password.message}
          </p>
        ) : null}
        <PasswordStrengthMeter password={passwordValue} />
      </div>

      <div className="flex w-full flex-col gap-[var(--spacing-2)]">
        <Label htmlFor="confirmPassword" className="whitespace-nowrap">
          Confirm new password
        </Label>
        <div className="relative">
          <Input
            id="confirmPassword"
            type={showConfirmPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Confirm your new password"
            className="pr-10"
            aria-invalid={errors.confirmPassword ? true : undefined}
            aria-describedby={
              errors.confirmPassword ? "confirmPassword-error" : undefined
            }
            {...register("confirmPassword")}
          />
          <PasswordVisibilityToggle
            visible={showConfirmPassword}
            onToggle={() => setShowConfirmPassword((prev) => !prev)}
            className="absolute top-1/2 right-2 -translate-y-1/2"
          />
        </div>
        {errors.confirmPassword?.message ? (
          <p
            id="confirmPassword-error"
            className="text-body-sm text-destructive"
          >
            {errors.confirmPassword.message}
          </p>
        ) : null}
      </div>

      <Button type="submit" loading={isSubmitting} className="w-full">
        {isSubmitting ? "Resetting password..." : "Reset password"}
      </Button>
    </form>
  );
}
