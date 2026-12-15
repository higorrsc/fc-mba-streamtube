import { test, expect } from "./fixtures";

test.describe("login", () => {
  // 1. Tela de login (/login)
  test("valid-login-updates-session-and-redirects", async ({ page }) => {
    await page.goto("/login");

    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();

    await page.getByLabel("Email address").fill("user@example.com");
    await page.getByLabel("Password").fill("StrongPass123!");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/$/);
  });

  test("invalid-credentials-shows-generic-alert", async ({ page }) => {
    await page.goto("/login");

    await page.getByLabel("Email address").fill("user@example.com");
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();

    const alert = page
      .getByRole("alert")
      .filter({ hasText: /invalid email or password/i });
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(/invalid email or password/i);
  });

  test("unconfirmed-email-shows-resend-cta-and-confirms-resend", async ({
    page,
  }) => {
    await page.goto("/login");

    await page.getByLabel("Email address").fill("unconfirmed@example.com");
    await page.getByLabel("Password").fill("StrongPass123!");
    await page.getByRole("button", { name: "Sign in" }).click();

    const alert = page
      .getByRole("alert")
      .filter({ hasText: /not confirmed/i });
    await expect(alert).toBeVisible();
    const resendButton = alert.getByRole("button", {
      name: "Resend confirmation email",
    });
    await expect(resendButton).toBeVisible();

    const resendRequestPromise = page.waitForRequest(
      (req) =>
        req.url().includes("/api/auth/confirmations/resend") &&
        req.method() === "POST",
    );
    await resendButton.click();
    const resendRequest = await resendRequestPromise;
    expect(resendRequest.postDataJSON()).toEqual({
      email: "unconfirmed@example.com",
    });

    await expect(
      page.getByText(/confirmation email sent/i),
    ).toBeVisible();
  });
});
