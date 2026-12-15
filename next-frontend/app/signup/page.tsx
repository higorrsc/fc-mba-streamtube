import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = {
  title: "Create account | StreamTube",
  description: "Create your StreamTube account",
};

export default function SignupPage() {
  return (
    <AuthCard
      title="Create account"
      subtitle="Enter your details to get started"
      backLink={{ href: "/login", ariaLabel: "Back to sign in" }}
      footer={{
        prompt: "Already have an account?",
        linkLabel: "Sign in",
        href: "/login",
      }}
    >
      <SignupForm />
    </AuthCard>
  );
}
