import type * as React from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { AuthFooter, type AuthFooterProps } from "@/components/auth/auth-footer";
import { BackLink } from "@/components/auth/back-link";
import { Card, CardContent } from "@/components/ui/card";

export interface AuthCardProps {
  title: string;
  subtitle?: string;
  backLink?: {
    href: string;
    ariaLabel: string;
  };
  footer: AuthFooterProps;
  children: React.ReactNode;
}

export function AuthCard({
  title,
  subtitle,
  backLink,
  footer,
  children,
}: AuthCardProps) {
  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-[448px] py-10">
        <CardContent className="flex flex-col items-center gap-[var(--spacing-6)]">
          {backLink ? (
            <div className="flex w-full items-center justify-start">
              <BackLink href={backLink.href} aria-label={backLink.ariaLabel} />
            </div>
          ) : null}

          <BrandLogo />

          {subtitle ? (
            <div className="flex flex-col items-center gap-[var(--spacing-1)] text-center">
              <h1 className="text-heading-h1 text-foreground">{title}</h1>
              <p className="text-body-md text-muted-foreground">{subtitle}</p>
            </div>
          ) : (
            <h1 className="text-heading-h1 text-center text-foreground">
              {title}
            </h1>
          )}

          {children}

          <AuthFooter {...footer} />
        </CardContent>
      </Card>
    </main>
  );
}
