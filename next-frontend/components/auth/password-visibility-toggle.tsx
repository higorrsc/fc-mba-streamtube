"use client";

import * as React from "react";
import { EyeIcon } from "@/components/icons/eye-icon";
import { EyeOffIcon } from "@/components/icons/eye-off-icon";
import { cn } from "@/lib/utils";

export interface PasswordVisibilityToggleProps {
  visible: boolean;
  onToggle: () => void;
  disabled?: boolean;
  className?: string;
}

export function PasswordVisibilityToggle({
  visible,
  onToggle,
  disabled = false,
  className,
}: PasswordVisibilityToggleProps) {
  return (
    <button
      type="button"
      data-slot="password-visibility-toggle"
      aria-pressed={visible}
      aria-label={visible ? "Hide password" : "Show password"}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        "inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-2)] text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-red-700/50 disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
    >
      {visible ? <EyeOffIcon /> : <EyeIcon />}
    </button>
  );
}
