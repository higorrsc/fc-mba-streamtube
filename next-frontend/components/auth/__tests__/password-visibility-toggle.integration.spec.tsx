import * as React from "react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PasswordVisibilityToggle } from "../password-visibility-toggle";

afterEach(() => {
  cleanup();
});

describe("PasswordVisibilityToggle", () => {
  it("renders with aria-pressed='false' and aria-label='Show password' when hidden", () => {
    render(<PasswordVisibilityToggle visible={false} onToggle={vi.fn()} />);

    const button = screen.getByRole("button", { name: "Show password" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(button).toHaveAttribute("type", "button");
  });

  it("renders with aria-pressed='true' and aria-label='Hide password' when visible", () => {
    render(<PasswordVisibilityToggle visible={true} onToggle={vi.fn()} />);

    const button = screen.getByRole("button", { name: "Hide password" });
    expect(button).toHaveAttribute("aria-pressed", "true");
  });

  it("calls onToggle and updates aria-pressed and aria-label on click", () => {
    const onToggleSpy = vi.fn();

    function ControlledWrapper() {
      const [visible, setVisible] = React.useState(false);
      return (
        <PasswordVisibilityToggle
          visible={visible}
          onToggle={() => {
            onToggleSpy();
            setVisible((prev) => !prev);
          }}
        />
      );
    }

    render(<ControlledWrapper />);

    const button = screen.getByRole("button", { name: "Show password" });
    expect(button).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(button);

    expect(onToggleSpy).toHaveBeenCalledTimes(1);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(button).toHaveAttribute("aria-label", "Hide password");

    fireEvent.click(button);

    expect(onToggleSpy).toHaveBeenCalledTimes(2);
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(button).toHaveAttribute("aria-label", "Show password");
  });

  it("does not call onToggle when disabled", () => {
    const onToggle = vi.fn();

    render(
      <PasswordVisibilityToggle
        visible={false}
        onToggle={onToggle}
        disabled
      />,
    );

    const button = screen.getByRole("button", { name: "Show password" });
    expect(button).toBeDisabled();

    fireEvent.click(button);
    expect(onToggle).not.toHaveBeenCalled();
  });
});
