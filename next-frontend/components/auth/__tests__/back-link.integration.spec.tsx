import { afterEach, describe, it, expect } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { BackLink } from "../back-link";

afterEach(() => {
  cleanup();
});

describe("BackLink", () => {
  it("renders a link with the provided href and aria-label", () => {
    render(<BackLink href="/login" aria-label="Voltar para o login" />);

    const link = screen.getByRole("link", { name: "Voltar para o login" });
    expect(link).toHaveAttribute("href", "/login");
  });

  it("renders optional label text alongside the icon", () => {
    render(
      <BackLink
        href="/signup"
        aria-label="Voltar para cadastro"
        label="Voltar"
      />,
    );

    const link = screen.getByRole("link", { name: "Voltar para cadastro" });
    expect(link).toHaveAttribute("href", "/signup");
    expect(link).toHaveTextContent("Voltar");
  });
});
