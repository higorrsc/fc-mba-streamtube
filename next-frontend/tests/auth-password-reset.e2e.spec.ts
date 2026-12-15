import { expect, test } from "@playwright/test";
import { waitForEmailLink } from "./helpers/mailpit";

test.describe("auth-password-reset", () => {
  test("completes forgot-password, reset via Mailpit, and login with new password", async ({
    page,
    context,
  }) => {
    const uniqueEmail = `e2e-reset-${Date.now()}@example.com`;
    const initialPassword = "InitialPass123!";
    const newPassword = "UpdatedPass456!";

    await page.goto("/signup");
    await page.getByLabel("Email address").fill(uniqueEmail);
    await page.getByLabel("Password", { exact: true }).fill(initialPassword);
    await page.getByLabel("Confirm Password").fill(initialPassword);
    await page.getByRole("checkbox").click();
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(
      page.getByText(/check your email to confirm/i),
    ).toBeVisible();

    const confirmPath = await waitForEmailLink(context.request, {
      to: uniqueEmail,
      pathPattern: /\/confirm-account\?token=[A-Za-z0-9._~-]+/,
    });
    await page.goto(confirmPath);
    await expect(
      page.getByText(/your account has been confirmed/i),
    ).toBeVisible();

    await page.goto("/forgot-password");
    await page.getByLabel("Email address").fill(uniqueEmail);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: /if an account exists for that email/i }),
    ).toBeVisible();

    const resetPath = await waitForEmailLink(context.request, {
      to: uniqueEmail,
      pathPattern: /\/reset-password\?token=[A-Za-z0-9._~-]+/,
    });

    await page.goto(resetPath);
    await page.getByLabel("New password", { exact: true }).fill(newPassword);
    await page.getByLabel("Confirm new password").fill(newPassword);
    await page.getByRole("button", { name: "Reset password" }).click();

    await expect(
      page.getByText(/your password has been reset/i),
    ).toBeVisible();

    await page.getByRole("link", { name: "Go to Sign in" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel("Email address").fill(uniqueEmail);
    await page.getByLabel("Password").fill(newPassword);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/$/);
  });
});
