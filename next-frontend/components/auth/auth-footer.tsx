import Link from "next/link";
import { cn } from "@/lib/utils";

export interface AuthFooterProps {
  prompt: string;
  linkLabel: string;
  href: string;
  className?: string;
}

export function AuthFooter({
  prompt,
  linkLabel,
  href,
  className,
}: AuthFooterProps) {
  return (
    <div
      data-slot="auth-footer"
      className={cn(
        "flex w-full flex-col items-center gap-[var(--spacing-2)] text-center text-body-md",
        className,
      )}
    >
      <p className="w-full text-muted-foreground">{prompt}</p>
      <Link
        href={href}
        className="w-full rounded-[var(--radius-0-5)] text-link hover:underline focus:outline-none focus:shadow-focus-ring"
      >
        {linkLabel}
      </Link>
    </div>
  );
}
