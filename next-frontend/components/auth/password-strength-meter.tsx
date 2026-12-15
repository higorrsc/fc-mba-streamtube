"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type PasswordStrengthLevel = "empty" | "weak" | "medium" | "strong";

export interface PasswordStrengthResult {
  score: number;
  level: PasswordStrengthLevel;
  label: string;
  helperText: string;
}

const DEFAULT_HELPER =
  "Use at least 8 characters with uppercase, lowercase, numbers, and symbols.";

export function calculatePasswordStrength(
  password: string,
): PasswordStrengthResult {
  if (!password) {
    return {
      score: 0,
      level: "empty",
      label: "",
      helperText: DEFAULT_HELPER,
    };
  }

  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (password.length < 8) {
    score = Math.min(score, 1) || 1;
  }

  if (score <= 1) {
    return {
      score: 1,
      level: "weak",
      label: "Weak",
      helperText: "Too weak — add more characters, numbers, or symbols.",
    };
  }

  if (score <= 3) {
    return {
      score,
      level: "medium",
      label: "Medium",
      helperText: "Getting stronger — mix uppercase, numbers, and symbols.",
    };
  }

  return {
    score: 4,
    level: "strong",
    label: "Strong",
    helperText: "Strong password.",
  };
}

export interface PasswordStrengthMeterProps {
  password: string;
  className?: string;
}

const BAR_COLORS: Record<PasswordStrengthLevel, string> = {
  empty: "bg-muted",
  weak: "bg-destructive",
  medium: "bg-foreground",
  strong: "bg-primary",
};

export function PasswordStrengthMeter({
  password,
  className,
}: PasswordStrengthMeterProps) {
  const { score, level, label, helperText } =
    calculatePasswordStrength(password);

  return (
    <div
      data-slot="password-strength-meter"
      data-strength={level}
      className={cn("flex flex-col gap-[var(--spacing-1-5)]", className)}
    >
      <div className="flex items-center gap-[var(--spacing-2)]">
        <div
          role="progressbar"
          aria-label="Password strength"
          aria-valuemin={0}
          aria-valuemax={4}
          aria-valuenow={score}
          className="grid flex-1 grid-cols-4 gap-[var(--spacing-1)]"
        >
          {[0, 1, 2, 3].map((index) => {
            const active = index < score;
            return (
              <span
                key={index}
                data-slot="password-strength-bar"
                data-active={active}
                className={cn(
                  "h-1.5 rounded-[var(--radius-full)] transition-colors",
                  active ? BAR_COLORS[level] : "bg-muted",
                )}
              />
            );
          })}
        </div>
        {label ? (
          <span
            data-slot="password-strength-label"
            className="text-body-sm font-medium text-foreground"
          >
            {label}
          </span>
        ) : null}
      </div>
      <p
        aria-live="polite"
        className="text-body-sm text-muted-foreground"
      >
        {helperText}
      </p>
    </div>
  );
}
