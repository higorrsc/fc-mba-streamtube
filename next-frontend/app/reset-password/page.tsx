import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Set new password | StreamTube",
  description: "Set a new password for your StreamTube account",
};

export default function ResetPasswordPage() {
  return (
    <AuthCard
      title="Set new password"
      subtitle="Choose a strong password for your account"
      footer={{
        prompt: "Remember your password?",
        linkLabel: "Sign in",
        href: "/login",
      }}
    >
      <Suspense fallback={null}>
        <ResetPasswordForm />
      </Suspense>
    </AuthCard>
  );
}
