import { expect, test } from "@playwright/test";

test.describe("auth-session-proxy", () => {
  test("persists session on reload and redirects authenticated user from /login and /signup", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel("Email address").fill("user@example.com");
    await page.getByLabel("Password").fill("StrongPass123!");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/$/);

    await page.reload();
    await expect(page).toHaveURL(/\/$/);

    await page.goto("/login");
    await expect(page).toHaveURL(/\/$/);

    await page.goto("/signup");
    await expect(page).toHaveURL(/\/$/);
  });
});
