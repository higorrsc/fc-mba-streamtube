"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      // TODO: Integrate with backend /auth/login endpoint
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-6">
      <div className="flex w-full flex-col gap-[var(--spacing-2)]">
        <label
          htmlFor="email"
          className="text-body-md text-foreground whitespace-nowrap"
        >
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email"
          className="h-9 w-full rounded-[var(--radius-1)] border border-border bg-input-background pl-[var(--spacing-4)] pr-[var(--spacing-2)] py-[var(--spacing-1-5)] text-body-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:shadow-focus-ring"
        />
      </div>

      <div className="flex w-full flex-col gap-[var(--spacing-2)]">
        <div className="flex w-full items-center justify-between gap-2">
          <label
            htmlFor="password"
            className="text-body-md text-foreground whitespace-nowrap"
          >
            Password
          </label>
          <Link
            href="/forgot-password"
            className="text-body-md text-link whitespace-nowrap hover:underline focus:outline-none focus:shadow-focus-ring rounded-[var(--radius-0-5)]"
          >
            Forgot password?
          </Link>
        </div>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your password"
          className="h-9 w-full rounded-[var(--radius-1)] border border-border bg-input-background pl-[var(--spacing-4)] pr-[var(--spacing-2)] py-[var(--spacing-1-5)] text-body-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:shadow-focus-ring"
        />
      </div>

      <Button
        type="submit"
        disabled={isSubmitting}
        className="h-auto w-full min-w-[80px] cursor-pointer rounded-[var(--radius-4)] bg-primary px-[var(--spacing-6)] py-[var(--spacing-2)] text-label-lg text-primary-foreground hover:bg-primary/90 focus-visible:border-transparent focus-visible:ring-0 focus-visible:shadow-focus-ring"
      >
        {isSubmitting ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}
