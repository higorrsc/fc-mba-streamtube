import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { AuthFooter } from "@/components/auth/auth-footer";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Set new password | StreamTube",
  description: "Set a new password for your StreamTube account",
};

export default function ResetPasswordPage() {
  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-[448px] py-10">
        <CardContent className="flex flex-col items-center gap-[var(--spacing-6)]">
          <BrandLogo />

          <div className="flex flex-col items-center gap-[var(--spacing-1)] text-center">
            <h1 className="text-heading-h1 text-foreground">
              Set new password
            </h1>
            <p className="text-body-md text-muted-foreground">
              Choose a strong password for your account
            </p>
          </div>

          <Suspense fallback={null}>
            <ResetPasswordForm />
          </Suspense>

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
