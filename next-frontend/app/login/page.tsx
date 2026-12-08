import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = {
  title: "Sign in | StreamTube",
  description: "Sign in to your StreamTube account",
};

export default function LoginPage() {
  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-background px-4 py-8">
      <section className="flex w-full max-w-[448px] min-w-[280px] flex-col items-center gap-6 rounded-[var(--radius-2)] border border-[var(--border)] bg-[var(--card)] px-6 py-10">
        <BrandLogo />

        <h1 className="text-heading-h1 text-[var(--foreground)] text-center">
          Sign in
        </h1>

        <LoginForm />

        <div className="flex w-full flex-col items-center gap-[var(--spacing-2)] text-body-md text-center">
          <p className="text-[var(--muted-foreground)]">
            Don&apos;t have an account?
          </p>
          <Link
            href="/signup"
            className="text-[var(--link)] hover:underline focus:outline-none focus:shadow-focus-ring rounded-[var(--radius-0-5)]"
          >
            Sign up
          </Link>
        </div>
      </section>
    </main>
  );
}
