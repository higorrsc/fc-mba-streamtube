import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { AuthFooter } from "@/components/auth/auth-footer";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { ArrowLeftIcon } from "@/components/icons/arrow-left-icon";
import { Card, CardContent } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";

export const metadata: Metadata = {
  title: "Reset password | StreamTube",
  description: "Request a password reset link for your StreamTube account",
};

export default function ForgotPasswordPage() {
  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-[448px] py-10">
        <CardContent className="flex flex-col items-center gap-[var(--spacing-6)]">
          <div className="flex w-full items-center justify-start">
            <IconButton asChild aria-label="Back to sign in">
              <Link href="/login">
                <ArrowLeftIcon />
              </Link>
            </IconButton>
          </div>

          <BrandLogo />

          <div className="flex flex-col items-center gap-[var(--spacing-1)] text-center">
            <h1 className="text-heading-h1 text-foreground">Reset password</h1>
            <p className="text-body-md text-muted-foreground">
              Enter your email and we&apos;ll send you a reset link
            </p>
          </div>

          <ForgotPasswordForm />

          <AuthFooter
            prompt="Remember your password?"
            linkLabel="Sign in"
            href="/login"
          />
        </CardContent>
      </Card>
    </main>
  );
}
