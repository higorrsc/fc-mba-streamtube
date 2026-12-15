"use client";

import * as React from "react";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { components } from "@/lib/api/schema";
import { bffFetch } from "@/lib/bff/client";
import { signupSchema, type SignupFormValues } from "@/lib/auth/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordStrengthMeter } from "@/components/auth/password-strength-meter";
import { PasswordVisibilityToggle } from "@/components/auth/password-visibility-toggle";
import { TermsCheckbox } from "@/components/auth/terms-checkbox";

type AuthUser = components["schemas"]["AuthUserResponseDto"];

export function SignupForm() {
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [isSuccess, setIsSuccess] = React.useState(false);
  const [emailConflict, setEmailConflict] = React.useState(false);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
      termsAccepted: false,
    },
  });

  const passwordValue = watch("password") ?? "";

  async function onSubmit(values: SignupFormValues) {
    setEmailConflict(false);

    try {
      const { error, response } = await bffFetch<AuthUser>(
        "/api/auth/register",
        {
          method: "POST",
          body: JSON.stringify({
            email: values.email,
            password: values.password,
          }),
        },
      );

      if (response.ok) {
        setIsSuccess(true);
        return;
      }

      if (response.status === 409 && error?.error === "EMAIL_ALREADY_EXISTS") {
        setEmailConflict(true);
        setError("email", {
          message: "This email is already registered.",
        });
        return;
      }

      if (response.status === 400 && error?.error === "VALIDATION_ERROR") {
        const msg = Array.isArray(error.message)
          ? error.message.join(", ")
          : error.message;
        setError("root.serverError", {
          message: msg || "Please check your registration details.",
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
        message: "Unable to create your account right now. Please try again.",
      });
    } catch {
      setError("root.serverError", {
        message: "Network error. Please check your connection and try again.",
      });
    }
  }

  if (isSuccess) {
    return (
      <div
        role="status"
        className="flex w-full flex-col gap-[var(--spacing-3)] rounded-[var(--radius-2)] border border-border bg-secondary/40 p-[var(--spacing-4)] text-center"
      >
        <p className="text-body-md font-medium text-foreground">
          Account created! Please check your email to confirm and activate your
          account.
        </p>
        <Link
          href="/login"
          className="text-body-md font-medium text-link underline-offset-4 hover:underline"
        >
          Go to Sign in
        </Link>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="flex w-full flex-col gap-[var(--spacing-5)]"
    >
      {errors.root?.serverError?.message ? (
        <div
          role="alert"
          className="rounded-[var(--radius-1)] border border-destructive bg-destructive/10 px-[var(--spacing-3)] py-[var(--spacing-2)] text-body-sm text-destructive-text"
        >
          {errors.root.serverError.message}
        </div>
      ) : null}

      <div className="flex w-full flex-col gap-[var(--spacing-2)]">
        <Label htmlFor="fullName">Full Name</Label>
        <Input
          id="fullName"
          type="text"
          autoComplete="name"
          placeholder="Enter your full name"
          disabled={isSubmitting}
          aria-invalid={errors.fullName ? true : undefined}
          {...register("fullName")}
        />
        {errors.fullName?.message ? (
          <p role="alert" className="text-body-sm text-destructive">
            {errors.fullName.message}
          </p>
        ) : null}
      </div>

      <div className="flex w-full flex-col gap-[var(--spacing-2)]">
        <Label htmlFor="email">Email address</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="Enter your email"
          disabled={isSubmitting}
          aria-invalid={errors.email ? true : undefined}
          {...register("email")}
        />
        {errors.email?.message ? (
          <p role="alert" className="text-body-sm text-destructive">
            {errors.email.message}{" "}
            {emailConflict ? (
              <Link
                href="/login"
                className="font-medium text-link underline-offset-4 hover:underline"
              >
                Sign in instead
              </Link>
            ) : null}
          </p>
        ) : null}
      </div>

      <div className="flex w-full flex-col gap-[var(--spacing-2)]">
        <Label htmlFor="password">Password</Label>
        <div className="relative flex items-center">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Create a password"
            disabled={isSubmitting}
            aria-invalid={errors.password ? true : undefined}
            className="pr-10"
            {...register("password")}
          />
          <PasswordVisibilityToggle
            visible={showPassword}
            onToggle={() => setShowPassword((prev) => !prev)}
            disabled={isSubmitting}
            className="absolute right-1"
          />
        </div>
        <PasswordStrengthMeter password={passwordValue} />
        {errors.password?.message ? (
          <p role="alert" className="text-body-sm text-destructive">
            {errors.password.message}
          </p>
        ) : null}
      </div>

      <div className="flex w-full flex-col gap-[var(--spacing-2)]">
        <Label htmlFor="confirmPassword">Confirm Password</Label>
        <div className="relative flex items-center">
          <Input
            id="confirmPassword"
            type={showConfirmPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Confirm your password"
            disabled={isSubmitting}
            aria-invalid={errors.confirmPassword ? true : undefined}
            className="pr-10"
            {...register("confirmPassword")}
          />
          <PasswordVisibilityToggle
            visible={showConfirmPassword}
            onToggle={() => setShowConfirmPassword((prev) => !prev)}
            disabled={isSubmitting}
            className="absolute right-1"
          />
        </div>
        {errors.confirmPassword?.message ? (
          <p role="alert" className="text-body-sm text-destructive">
            {errors.confirmPassword.message}
          </p>
        ) : null}
      </div>

      <Controller
        control={control}
        name="termsAccepted"
        render={({ field }) => (
          <TermsCheckbox
            checked={field.value}
            onCheckedChange={field.onChange}
            disabled={isSubmitting}
            error={errors.termsAccepted?.message}
          />
        )}
      />

      <Button
        type="submit"
        loading={isSubmitting}
        disabled={isSubmitting}
        className="w-full"
      >
        Create account
      </Button>
    </form>
  );
}
