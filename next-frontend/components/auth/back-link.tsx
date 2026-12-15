"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeftIcon } from "@/components/icons/arrow-left-icon";
import { cn } from "@/lib/utils";

export interface BackLinkProps {
  href: string;
  "aria-label"?: string;
  label?: string;
  className?: string;
  children?: React.ReactNode;
}

export function BackLink({
  href,
  "aria-label": ariaLabel = "Voltar",
  label,
  className,
  children,
}: BackLinkProps) {
  return (
    <Link
      href={href}
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center gap-[var(--spacing-2)] rounded-[var(--radius-2)] text-body-md text-foreground transition-opacity outline-none hover:opacity-80 focus-visible:ring-3 focus-visible:ring-red-700/50",
        className,
      )}
    >
      <ArrowLeftIcon />
      {children ?? (label ? <span>{label}</span> : null)}
    </Link>
  );
}
