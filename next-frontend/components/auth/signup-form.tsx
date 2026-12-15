"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordStrengthMeter } from "@/components/auth/password-strength-meter";
import { PasswordVisibilityToggle } from "@/components/auth/password-visibility-toggle";
import { TermsCheckbox } from "@/components/auth/terms-checkbox";

export function SignupForm() {
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [acceptedTerms, setAcceptedTerms] = React.useState(false);

  return (
    <form className="flex w-full flex-col gap-[var(--spacing-5)]">
      <div className="flex w-full flex-col gap-[var(--spacing-2)]">
        <Label htmlFor="fullName">Full Name</Label>
        <Input
          id="fullName"
          name="fullName"
          type="text"
          autoComplete="name"
          placeholder="Enter your full name"
        />
      </div>

      <div className="flex w-full flex-col gap-[var(--spacing-2)]">
        <Label htmlFor="email">Email address</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="Enter your email"
        />
      </div>

      <div className="flex w-full flex-col gap-[var(--spacing-2)]">
        <Label htmlFor="password">Password</Label>
        <div className="relative flex items-center">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Create a password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="pr-10"
          />
          <PasswordVisibilityToggle
            visible={showPassword}
            onToggle={() => setShowPassword((prev) => !prev)}
            className="absolute right-1"
          />
        </div>
        <PasswordStrengthMeter password={password} />
      </div>

      <div className="flex w-full flex-col gap-[var(--spacing-2)]">
        <Label htmlFor="confirmPassword">Confirm Password</Label>
        <div className="relative flex items-center">
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type={showConfirmPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Confirm your password"
            className="pr-10"
          />
          <PasswordVisibilityToggle
            visible={showConfirmPassword}
            onToggle={() => setShowConfirmPassword((prev) => !prev)}
            className="absolute right-1"
          />
        </div>
      </div>

      <TermsCheckbox
        checked={acceptedTerms}
        onCheckedChange={setAcceptedTerms}
      />

      <Button type="submit" className="w-full">
        Create account
      </Button>
    </form>
  );
}
