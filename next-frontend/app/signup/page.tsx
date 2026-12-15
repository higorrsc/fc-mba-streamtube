import type { Metadata } from "next";
import { BrandLogo } from "@/components/BrandLogo";
import { AuthFooter } from "@/components/auth/auth-footer";
import { BackLink } from "@/components/auth/back-link";
import { SignupForm } from "@/components/auth/signup-form";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Create account | StreamTube",
  description: "Create your StreamTube account",
};

export default function SignupPage() {
  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-[448px] py-10">
        <CardContent className="flex flex-col items-center gap-[var(--spacing-6)]">
          <div className="flex w-full items-center justify-start">
            <BackLink href="/login" aria-label="Back to sign in" />
          </div>

          <BrandLogo />

          <div className="flex flex-col items-center gap-[var(--spacing-1)] text-center">
            <h1 className="text-heading-h1 text-foreground">Create account</h1>
            <p className="text-body-md text-muted-foreground">
              Enter your details to get started
            </p>
          </div>

          <SignupForm />

          <AuthFooter
            prompt="Already have an account?"
            linkLabel="Sign in"
            href="/login"
          />
        </CardContent>
      </Card>
    </main>
  );
}
