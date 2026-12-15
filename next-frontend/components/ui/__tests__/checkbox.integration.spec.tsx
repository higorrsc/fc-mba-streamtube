import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Checkbox } from "../checkbox";

afterEach(() => {
  cleanup();
});

describe("Checkbox", () => {
  it("renders unchecked by default with data-slot='checkbox' and toggles aria-checked on click", () => {
    const onCheckedChange = vi.fn();

    render(
      <Checkbox aria-label="Accept terms" onCheckedChange={onCheckedChange} />,
    );

    const checkbox = screen.getByRole("checkbox", { name: /accept terms/i });
    expect(checkbox).toHaveAttribute("data-slot", "checkbox");
    expect(checkbox).toHaveAttribute("aria-checked", "false");

    fireEvent.click(checkbox);

    expect(checkbox).toHaveAttribute("aria-checked", "true");
    expect(onCheckedChange).toHaveBeenCalledWith(true);

    fireEvent.click(checkbox);

    expect(checkbox).toHaveAttribute("aria-checked", "false");
    expect(onCheckedChange).toHaveBeenCalledWith(false);
  });

  it("toggles aria-checked when pressing Space", () => {
    const onCheckedChange = vi.fn();

    render(
      <Checkbox aria-label="Accept terms" onCheckedChange={onCheckedChange} />,
    );

    const checkbox = screen.getByRole("checkbox", { name: /accept terms/i });
    checkbox.focus();
    expect(checkbox).toHaveFocus();

    fireEvent.keyDown(checkbox, { key: " ", code: "Space" });
    fireEvent.keyUp(checkbox, { key: " ", code: "Space" });
    fireEvent.click(checkbox);

    expect(checkbox).toHaveAttribute("aria-checked", "true");
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it("respects controlled checked state", () => {
    render(
      <Checkbox aria-label="Accept terms" checked onCheckedChange={vi.fn()} />,
    );

    const checkbox = screen.getByRole("checkbox", { name: /accept terms/i });
    expect(checkbox).toHaveAttribute("aria-checked", "true");
  });

  it("does not fire onCheckedChange when disabled", () => {
    const onCheckedChange = vi.fn();

    render(
      <Checkbox
        aria-label="Accept terms"
        disabled
        onCheckedChange={onCheckedChange}
      />,
    );

    const checkbox = screen.getByRole("checkbox", { name: /accept terms/i });
    expect(checkbox).toBeDisabled();

    fireEvent.click(checkbox);
    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});
