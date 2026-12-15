import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { ConfirmAccountView } from "@/components/auth/confirm-account-view";

export const metadata: Metadata = {
  title: "Confirm account | StreamTube",
  description: "Confirm your StreamTube account email address",
};

export default function ConfirmAccountPage() {
  return (
    <AuthCard
      title="Confirm account"
      footer={{
        prompt: "Already confirmed?",
        linkLabel: "Sign in",
        href: "/login",
      }}
    >
      <Suspense fallback={null}>
        <ConfirmAccountView />
      </Suspense>
    </AuthCard>
  );
}
