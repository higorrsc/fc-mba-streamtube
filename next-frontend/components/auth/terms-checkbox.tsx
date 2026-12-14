"use client";

import * as React from "react";
import Link from "next/link";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface TermsCheckboxProps {
  id?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  error?: string;
  disabled?: boolean;
  className?: string;
}

export function TermsCheckbox({
  id,
  checked,
  onCheckedChange,
  error,
  disabled = false,
  className,
}: TermsCheckboxProps) {
  const generatedId = React.useId();
  const checkboxId = id ?? generatedId;
  const errorId = `${checkboxId}-error`;

  return (
    <div
      data-slot="terms-checkbox"
      className={cn("flex flex-col gap-[var(--spacing-1-5)]", className)}
    >
      <div className="flex items-start gap-[var(--spacing-2-5)]">
        <Checkbox
          id={checkboxId}
          checked={checked}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onCheckedChange={(value) => onCheckedChange(value === true)}
          className="mt-0.5"
        />
        <Label
          htmlFor={checkboxId}
          className="block cursor-pointer text-body-sm leading-snug text-muted-foreground"
        >
          I agree to the{" "}
          <Link
            href="/terms"
            className="font-medium text-link underline-offset-4 hover:underline"
          >
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link
            href="/privacy"
            className="font-medium text-link underline-offset-4 hover:underline"
          >
            Privacy Policy
          </Link>
        </Label>
      </div>
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="text-body-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
