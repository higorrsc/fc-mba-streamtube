import { expect, test } from "@playwright/test";
import { waitForEmailLink } from "./helpers/mailpit";

test.describe("auth-signup-confirm", () => {
  test("completes signup, email confirmation via Mailpit, and login", async ({
    page,
    context,
  }) => {
    const uniqueEmail = `e2e-signup-${Date.now()}@example.com`;
    const password = "StrongPass123!";

    await page.goto("/signup");
    await page.getByLabel("Email address").fill(uniqueEmail);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm Password").fill(password);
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

    await page.getByRole("link", { name: "Go to Sign in" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel("Email address").fill(uniqueEmail);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/$/);
  });
});
