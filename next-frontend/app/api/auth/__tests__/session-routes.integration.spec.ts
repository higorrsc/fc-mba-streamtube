import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST as registerPOST } from "../register/route";
import { POST as loginPOST } from "../login/route";
import { POST as refreshPOST } from "../refresh/route";
import { POST as logoutPOST } from "../logout/route";
import { GET as meGET } from "../me/route";

describe("BFF Auth Session & Registration Routes", () => {
  it("POST /api/auth/register forwards RegisterDto and returns 201 AuthUserResponseDto", async () => {
    const request = new NextRequest("http://localhost:3001/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "newuser@example.com",
        password: "StrongPass123!",
      }),
    });

    const response = await registerPOST(request);
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body).toMatchObject({
      email: "newuser@example.com",
      channel: expect.objectContaining({ handle: expect.any(String) }),
    });
  });

  it("POST /api/auth/register propagates 409 EMAIL_ALREADY_EXISTS and 400 VALIDATION_ERROR", async () => {
    const conflictReq = new NextRequest(
      "http://localhost:3001/api/auth/register",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "existing@example.com",
          password: "StrongPass123!",
        }),
      },
    );
    const conflictRes = await registerPOST(conflictReq);
    const conflictBody = await conflictRes.json();

    expect(conflictRes.status).toBe(409);
    expect(conflictBody).toMatchObject({
      statusCode: 409,
      error: "EMAIL_ALREADY_EXISTS",
    });

    const invalidReq = new NextRequest(
      "http://localhost:3001/api/auth/register",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "invalid-email",
          password: "StrongPass123!",
        }),
      },
    );
    const invalidRes = await registerPOST(invalidReq);
    const invalidBody = await invalidRes.json();

    expect(invalidRes.status).toBe(400);
    expect(invalidBody).toMatchObject({
      statusCode: 400,
      error: "VALIDATION_ERROR",
    });
  });

  it("POST /api/auth/login returns 200 and rewrites Set-Cookie Path=/auth to Path=/api/auth", async () => {
    const request = new NextRequest("http://localhost:3001/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "user@example.com",
        password: "StrongPass123!",
      }),
    });

    const response = await loginPOST(request);
    const body = await response.json();
    const cookies = response.headers.getSetCookie();

    expect(response.status).toBe(200);
    expect(body.email).toBe("user@example.com");
    expect(cookies).toEqual([
      "access_token=mock-access-token; Path=/; HttpOnly; SameSite=Lax",
      "refresh_token=mock-refresh-token; Path=/api/auth; HttpOnly; SameSite=Lax",
    ]);
  });

  it("POST /api/auth/refresh forwards cookie and rewrites rotated Set-Cookie Path=/auth to Path=/api/auth", async () => {
    const request = new NextRequest("http://localhost:3001/api/auth/refresh", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: "refresh_token=mock-refresh-token",
      },
    });

    const response = await refreshPOST(request);
    const cookies = response.headers.getSetCookie();

    expect(response.status).toBe(204);
    expect(cookies).toEqual([
      "access_token=mock-access-token-2; Path=/; HttpOnly; SameSite=Lax",
      "refresh_token=mock-refresh-token-2; Path=/api/auth; HttpOnly; SameSite=Lax",
    ]);
  });

  it("POST /api/auth/logout returns 204 and rewrites cleared Set-Cookie Path=/auth to Path=/api/auth", async () => {
    const request = new NextRequest("http://localhost:3001/api/auth/logout", {
      method: "POST",
      headers: {
        cookie: "access_token=mock-access-token; refresh_token=mock-refresh-token",
      },
    });

    const response = await logoutPOST(request);
    const cookies = response.headers.getSetCookie();

    expect(response.status).toBe(204);
    expect(cookies.some((c) => c.includes("Path=/api/auth"))).toBe(true);
  });

  it("GET /api/auth/me forwards access_token cookie and returns 200 or 401", async () => {
    const authedReq = new NextRequest("http://localhost:3001/api/auth/me", {
      method: "GET",
      headers: { cookie: "access_token=mock-access-token" },
    });
    const authedRes = await meGET(authedReq);
    const authedBody = await authedRes.json();

    expect(authedRes.status).toBe(200);
    expect(authedBody.email).toBe("user@example.com");

    const anonReq = new NextRequest("http://localhost:3001/api/auth/me", {
      method: "GET",
    });
    const anonRes = await meGET(anonReq);
    expect(anonRes.status).toBe(401);
  });
});
