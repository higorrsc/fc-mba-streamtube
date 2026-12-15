import { afterEach, describe, it, expect, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { IconButton } from "../icon-button";

afterEach(() => {
  cleanup();
});

describe("IconButton", () => {
  it("renders a button with required aria-label, data-slot, and default type='button'", () => {
    render(
      <IconButton aria-label="Voltar">
        <span aria-hidden="true">←</span>
      </IconButton>,
    );

    const button = screen.getByRole("button", { name: "Voltar" });
    expect(button).toHaveAttribute("data-slot", "icon-button");
    expect(button).toHaveAttribute("type", "button");
    expect(button.className).toContain("focus-visible:ring-3");
  });

  it("supports variants and sizes via data attributes", () => {
    render(
      <IconButton aria-label="Fechar" variant="outline" size="lg">
        <span aria-hidden="true">×</span>
      </IconButton>,
    );

    const button = screen.getByRole("button", { name: "Fechar" });
    expect(button).toHaveAttribute("data-variant", "outline");
    expect(button).toHaveAttribute("data-size", "lg");
  });

  it("delegates props to child element when asChild is true without rendering a <button>", () => {
    render(
      <IconButton asChild aria-label="Voltar para login">
        <a href="/login">
          <span aria-hidden="true">←</span>
        </a>
      </IconButton>,
    );

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Voltar para login" });
    expect(link).toHaveAttribute("href", "/login");
    expect(link).toHaveAttribute("data-slot", "icon-button");
  });

  it("does not fire onClick when disabled", () => {
    const onClick = vi.fn();

    render(
      <IconButton aria-label="Desabilitado" disabled onClick={onClick}>
        <span aria-hidden="true">×</span>
      </IconButton>,
    );

    const button = screen.getByRole("button", { name: "Desabilitado" });
    expect(button).toBeDisabled();

    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});
