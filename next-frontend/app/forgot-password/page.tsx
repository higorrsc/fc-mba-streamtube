import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "Reset password | StreamTube",
  description: "Request a password reset link for your StreamTube account",
};

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Reset password"
      subtitle="Enter your email and we'll send you a reset link"
      backLink={{ href: "/login", ariaLabel: "Back to sign in" }}
      footer={{
        prompt: "Remember your password?",
        linkLabel: "Sign in",
        href: "/login",
      }}
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
