import * as React from "react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TermsCheckbox } from "../terms-checkbox";

afterEach(() => {
  cleanup();
});

describe("TermsCheckbox", () => {
  it("renders checkbox, terms and privacy links, and toggles state on click", () => {
    const onChangeSpy = vi.fn();

    function ControlledWrapper() {
      const [checked, setChecked] = React.useState(false);
      return (
        <TermsCheckbox
          checked={checked}
          onCheckedChange={(next) => {
            onChangeSpy(next);
            setChecked(next);
          }}
        />
      );
    }

    render(<ControlledWrapper />);

    const checkbox = screen.getByRole("checkbox");
    expect(checkbox).toHaveAttribute("aria-checked", "false");

    expect(
      screen.getByRole("link", { name: "Terms of Service" }),
    ).toHaveAttribute("href", "/terms");
    expect(
      screen.getByRole("link", { name: "Privacy Policy" }),
    ).toHaveAttribute("href", "/privacy");

    fireEvent.click(checkbox);

    expect(onChangeSpy).toHaveBeenCalledWith(true);
    expect(checkbox).toHaveAttribute("aria-checked", "true");
  });

  it("toggles acceptance when clicking the label text", () => {
    const onCheckedChange = vi.fn();

    render(<TermsCheckbox checked={false} onCheckedChange={onCheckedChange} />);

    const labelText = screen.getByText(/i agree to the/i);
    fireEvent.click(labelText);

    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it("displays inline error message and sets aria-invalid when error is provided", () => {
    render(
      <TermsCheckbox
        checked={false}
        onCheckedChange={vi.fn()}
        error="You must accept the terms"
      />,
    );

    const checkbox = screen.getByRole("checkbox");
    expect(checkbox).toHaveAttribute("aria-invalid", "true");

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("You must accept the terms");
  });
});
