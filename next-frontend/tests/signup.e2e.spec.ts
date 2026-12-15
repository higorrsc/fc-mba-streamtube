import { test, expect } from "./fixtures";

test.describe("signup", () => {
  // 1. Tela de cadastro (/signup)
  test("client-side-validation-blocks-submit", async ({ page }) => {
    let registerRequested = false;
    page.on("request", (req) => {
      if (req.url().includes("/api/auth/register")) {
        registerRequested = true;
      }
    });

    await page.goto("/signup");

    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Confirm Password")).toBeVisible();
    await expect(page.getByRole("checkbox")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Create account" }),
    ).toBeVisible();

    await page.getByLabel("Email address").fill("invalid-email");
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page.getByLabel("Confirm Password").fill("different");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByLabel("Email address")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(
      page.getByLabel("Password", { exact: true }),
    ).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("Confirm Password")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(page.getByRole("checkbox")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(registerRequested).toBe(false);
  });

  test("valid-signup-shows-loading-and-inline-confirmation", async ({
    page,
  }) => {
    await page.goto("/signup");

    await page.getByLabel("Email address").fill("newuser@example.com");
    await page.getByLabel("Password", { exact: true }).fill("StrongPass123!");
    await page.getByLabel("Confirm Password").fill("StrongPass123!");
    await page.getByRole("checkbox").click();

    const submitButton = page.getByRole("button", { name: "Create account" });
    await submitButton.click();

    await expect(
      page.getByText(/check your email to confirm/i),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /go to sign in/i }),
    ).toHaveAttribute("href", "/login");
  });

  test("duplicate-email-shows-field-error-with-login-link", async ({
    page,
  }) => {
    await page.goto("/signup");

    await page.getByLabel("Email address").fill("existing@example.com");
    await page.getByLabel("Password", { exact: true }).fill("StrongPass123!");
    await page.getByLabel("Confirm Password").fill("StrongPass123!");
    await page.getByRole("checkbox").click();

    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByLabel("Email address")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(page.getByText(/already registered/i)).toBeVisible();
    await expect(
      page.getByRole("link", { name: /sign in instead/i }),
    ).toHaveAttribute("href", "/login");
  });
});
