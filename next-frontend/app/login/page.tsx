import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { LoginForm } from "@/components/LoginForm";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Sign in | StreamTube",
  description: "Sign in to your StreamTube account",
};

export default function LoginPage() {
  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-[448px] py-10">
        <CardContent className="flex flex-col items-center gap-6">
          <BrandLogo />

          <h1 className="text-heading-h1 text-center text-foreground">
            Sign in
          </h1>

          <LoginForm />

          <div className="flex w-full flex-col items-center gap-[var(--spacing-2)] text-center text-body-md">
            <p className="w-full text-muted-foreground">
              Don&apos;t have an account?
            </p>
            <Link
              href="/signup"
              className="w-full rounded-[var(--radius-0-5)] text-link hover:underline focus:outline-none focus:shadow-focus-ring"
            >
              Sign up
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
