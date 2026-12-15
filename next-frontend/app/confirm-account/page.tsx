import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { AuthFooter } from "@/components/auth/auth-footer";
import { ConfirmAccountView } from "@/components/auth/confirm-account-view";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Confirm account | StreamTube",
  description: "Confirm your StreamTube account email address",
};

export default function ConfirmAccountPage() {
  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-[448px] py-10">
        <CardContent className="flex flex-col items-center gap-[var(--spacing-6)]">
          <BrandLogo />

          <h1 className="text-heading-h1 text-center text-foreground">
            Confirm account
          </h1>

          <Suspense fallback={null}>
            <ConfirmAccountView />
          </Suspense>

          <AuthFooter
            prompt="Already confirmed?"
            linkLabel="Sign in"
            href="/login"
          />
        </CardContent>
      </Card>
    </main>
  );
}
