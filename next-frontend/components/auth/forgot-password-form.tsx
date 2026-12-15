"use client";

import * as React from "react";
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

export function ForgotPasswordForm() {
  const [isSuccess, setIsSuccess] = React.useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  async function onSubmit(values: ForgotPasswordFormValues) {
    try {
      const { error, response } = await bffFetch<void>(
        "/api/auth/forgot-password",
        {
          method: "POST",
          body: JSON.stringify({ email: values.email }),
        },
      );

      if (response.ok) {
        setIsSuccess(true);
        return;
      }

      if (response.status === 400 && error?.error === "VALIDATION_ERROR") {
        const msg = Array.isArray(error.message)
          ? error.message.join(", ")
          : error.message;
        setError("email", {
          message: msg || "Enter a valid email address",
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
        message: "Unable to process your request right now. Please try again.",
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
        className="flex w-full flex-col gap-[var(--spacing-2)] rounded-[var(--radius-2)] border border-border bg-secondary/40 p-[var(--spacing-4)] text-center"
      >
        <p className="text-body-md font-medium text-foreground">
          If an account exists for that email, we&apos;ve sent a password reset
          link. Please check your inbox.
        </p>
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

      <Button type="submit" loading={isSubmitting} className="w-full">
        {isSubmitting ? "Sending..." : "Send reset link"}
      </Button>
    </form>
  );
}
