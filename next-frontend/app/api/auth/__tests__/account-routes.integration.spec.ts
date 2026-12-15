import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST as forgotPasswordPOST } from "../forgot-password/route";
import { POST as confirmationsPOST } from "../confirmations/route";
import { POST as resendConfirmationPOST } from "../confirmations/resend/route";
import { POST as resetConfirmPOST } from "../password-resets/confirm/route";

describe("BFF Auth Account Recovery & Confirmation Routes", () => {
  it("POST /api/auth/forgot-password forwards RequestPasswordResetDto and returns 204", async () => {
    const request = new NextRequest(
      "http://localhost:3001/api/auth/forgot-password",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "user@example.com" }),
      },
    );

    const response = await forgotPasswordPOST(request);
    expect(response.status).toBe(204);
  });

  it("POST /api/auth/confirmations returns 204 for valid token and 409 for invalid token", async () => {
    const validReq = new NextRequest(
      "http://localhost:3001/api/auth/confirmations",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: "valid-token" }),
      },
    );
    const validRes = await confirmationsPOST(validReq);
    expect(validRes.status).toBe(204);

    const invalidReq = new NextRequest(
      "http://localhost:3001/api/auth/confirmations",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: "invalid-token" }),
      },
    );
    const invalidRes = await confirmationsPOST(invalidReq);
    const invalidBody = await invalidRes.json();

    expect(invalidRes.status).toBe(409);
    expect(invalidBody).toMatchObject({
      statusCode: 409,
      error: "INVALID_TOKEN",
    });
  });

  it("POST /api/auth/confirmations/resend returns 204 on valid email and 400 on invalid email", async () => {
    const validReq = new NextRequest(
      "http://localhost:3001/api/auth/confirmations/resend",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "user@example.com" }),
      },
    );
    const validRes = await resendConfirmationPOST(validReq);
    expect(validRes.status).toBe(204);

    const invalidReq = new NextRequest(
      "http://localhost:3001/api/auth/confirmations/resend",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "not-an-email" }),
      },
    );
    const invalidRes = await resendConfirmationPOST(invalidReq);
    expect(invalidRes.status).toBe(400);
  });

  it("POST /api/auth/password-resets/confirm returns 204 on valid token and 400 on invalid token", async () => {
    const validReq = new NextRequest(
      "http://localhost:3001/api/auth/password-resets/confirm",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: "valid-reset-token",
          password: "NewStrongPass123!",
        }),
      },
    );
    const validRes = await resetConfirmPOST(validReq);
    expect(validRes.status).toBe(204);

    const invalidReq = new NextRequest(
      "http://localhost:3001/api/auth/password-resets/confirm",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: "invalid-token",
          password: "NewStrongPass123!",
        }),
      },
    );
    const invalidRes = await resetConfirmPOST(invalidReq);
    expect(invalidRes.status).toBe(400);
  });
});
