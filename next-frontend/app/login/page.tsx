import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { AuthFooter } from "@/components/auth/auth-footer";
import { LoginForm } from "@/components/auth/login-form";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Sign in | StreamTube",
  description: "Sign in to your StreamTube account",
};

export default function LoginPage() {
  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-[448px] py-10">
        <CardContent className="flex flex-col items-center gap-[var(--spacing-6)]">
          <BrandLogo />

          <h1 className="text-heading-h1 text-center text-foreground">
            Sign in
          </h1>

          <Suspense fallback={null}>
            <LoginForm />
          </Suspense>

          <AuthFooter
            prompt="Don't have an account?"
            linkLabel="Sign up"
            href="/signup"
          />
        </CardContent>
      </Card>
    </main>
  );
}
