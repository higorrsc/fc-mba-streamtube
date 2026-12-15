import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Sign in | StreamTube",
  description: "Sign in to your StreamTube account",
};

export default function LoginPage() {
  return (
    <AuthCard
      title="Sign in"
      footer={{
        prompt: "Don't have an account?",
        linkLabel: "Sign up",
        href: "/signup",
      }}
    >
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
