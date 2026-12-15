import { afterEach, describe, it, expect } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { PasswordStrengthMeter } from "../password-strength-meter";

afterEach(() => {
  cleanup();
});

describe("PasswordStrengthMeter", () => {
  it("renders 0 active bars and default helper text when password is empty", () => {
    const { container } = render(<PasswordStrengthMeter password="" />);

    const meter = container.querySelector(
      '[data-slot="password-strength-meter"]',
    );
    expect(meter).toHaveAttribute("data-strength", "empty");

    const progress = screen.getByRole("progressbar", {
      name: "Password strength",
    });
    expect(progress).toHaveAttribute("aria-valuenow", "0");

    const activeBars = container.querySelectorAll(
      '[data-slot="password-strength-bar"][data-active="true"]',
    );
    expect(activeBars).toHaveLength(0);
    expect(
      screen.getByText(/use at least 8 characters/i),
    ).toBeInTheDocument();
  });

  it("transitions from Weak to Medium to Strong as password complexity increases", () => {
    const { container, rerender } = render(
      <PasswordStrengthMeter password="abc" />,
    );

    expect(screen.getByText("Weak")).toBeInTheDocument();
    expect(
      container.querySelectorAll(
        '[data-slot="password-strength-bar"][data-active="true"]',
      ),
    ).toHaveLength(1);

    rerender(<PasswordStrengthMeter password="Abcdefgh1" />);

    expect(screen.getByText("Medium")).toBeInTheDocument();
    expect(
      container.querySelectorAll(
        '[data-slot="password-strength-bar"][data-active="true"]',
      ),
    ).toHaveLength(3);

    rerender(<PasswordStrengthMeter password="Abcdefgh1!" />);

    expect(screen.getByText("Strong")).toBeInTheDocument();
    expect(
      container.querySelectorAll(
        '[data-slot="password-strength-bar"][data-active="true"]',
      ),
    ).toHaveLength(4);
    expect(screen.getByText(/strong password/i)).toBeInTheDocument();
  });
});
