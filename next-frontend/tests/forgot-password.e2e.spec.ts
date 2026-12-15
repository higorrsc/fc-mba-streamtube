import { test, expect } from "./fixtures";

test.describe("forgot-password", () => {
  // 1. Tela de solicitação de recuperação de senha (/forgot-password)
  test("valid-email-submits-and-shows-neutral-confirmation", async ({
    page,
  }) => {
    await page.goto("/forgot-password");

    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Send reset link" }),
    ).toBeVisible();

    await page.getByLabel("Email address").fill("user@example.com");

    const requestPromise = page.waitForRequest(
      (req) =>
        req.url().includes("/api/auth/forgot-password") &&
        req.method() === "POST",
    );
    await page.getByRole("button", { name: "Send reset link" }).click();
    const req = await requestPromise;
    expect(req.postDataJSON()).toEqual({ email: "user@example.com" });

    await expect(
      page
        .getByRole("status")
        .filter({ hasText: /if an account exists for that email/i }),
    ).toBeVisible();
  });

  test("invalid-email-shows-inline-error-without-request", async ({ page }) => {
    let requested = false;
    page.on("request", (req) => {
      if (req.url().includes("/api/auth/forgot-password")) {
        requested = true;
      }
    });

    await page.goto("/forgot-password");

    await page.getByLabel("Email address").fill("invalid-email");
    await page.getByRole("button", { name: "Send reset link" }).click();

    await expect(page.getByLabel("Email address")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(requested).toBe(false);
  });
});
