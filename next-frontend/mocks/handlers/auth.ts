import { http } from "@/mocks/http";
import type { components } from "@/lib/api/schema";

type AuthUser = components["schemas"]["AuthUserResponseDto"];

const DEFAULT_USER: AuthUser = {
  id: "00000000-0000-0000-0000-000000000001",
  email: "user@example.com",
  channel: {
    id: "00000000-0000-0000-0000-000000000010",
    handle: "user",
    name: "User",
  },
};

function buildSessionHeaders(accessToken: string, refreshToken: string): Headers {
  const headers = new Headers();
  headers.append(
    "set-cookie",
    `access_token=${accessToken}; Path=/; HttpOnly; SameSite=Lax`,
  );
  headers.append(
    "set-cookie",
    `refresh_token=${refreshToken}; Path=/auth; HttpOnly; SameSite=Lax`,
  );
  return headers;
}

export const authHandlers = [
  http.post("/auth/register", async ({ request, response }) => {
    const body = (await request.json().catch(() => ({}))) as Partial<
      components["schemas"]["RegisterDto"]
    >;

    if (!body.email || !body.email.includes("@")) {
      return response(400).json({
        statusCode: 400,
        error: "VALIDATION_ERROR",
        message: ["email must be an email"],
      });
    }

    if (body.email === "existing@example.com") {
      return response(409).json({
        statusCode: 409,
        error: "EMAIL_ALREADY_EXISTS",
        message: "Email already exists",
      });
    }

    return response(201).json({
      ...DEFAULT_USER,
      email: body.email,
    });
  }),

  http.post("/auth/login", async ({ request, response }) => {
    const body = (await request.json().catch(() => ({}))) as Partial<
      components["schemas"]["LoginDto"]
    >;

    if (!body.email || !body.email.includes("@") || !body.password) {
      return response(400).json({
        statusCode: 400,
        error: "VALIDATION_ERROR",
        message: ["email and password are required"],
      });
    }

    if (body.email === "unconfirmed@example.com") {
      return response(403).json({
        statusCode: 403,
        error: "EMAIL_NOT_CONFIRMED",
        message: "Email not confirmed",
      });
    }

    if (body.password === "wrong-password") {
      return response(401).json({
        statusCode: 401,
        error: "INVALID_CREDENTIALS",
        message: "Invalid credentials",
      });
    }

    const headers = buildSessionHeaders(
      "mock-access-token",
      "mock-refresh-token",
    );

    return response(200).json(
      {
        ...DEFAULT_USER,
        email: body.email,
      },
      { headers },
    );
  }),

  http.post("/auth/refresh", ({ request, response }) => {
    const cookie = request.headers.get("cookie") ?? "";
    if (!cookie.includes("refresh_token=")) {
      return response(401).json({
        statusCode: 401,
        error: "UNAUTHORIZED",
        message: "Missing refresh token",
      });
    }

    const headers = buildSessionHeaders(
      "mock-access-token-2",
      "mock-refresh-token-2",
    );
    return response(204).empty({ headers });
  }),

  http.post("/auth/logout", ({ response }) => {
    const headers = new Headers();
    headers.append(
      "set-cookie",
      "access_token=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax",
    );
    headers.append(
      "set-cookie",
      "refresh_token=; Path=/auth; Max-Age=0; HttpOnly; SameSite=Lax",
    );
    return response(204).empty({ headers });
  }),

  http.get("/auth/me", ({ request, response }) => {
    const cookie = request.headers.get("cookie") ?? "";
    if (!cookie.includes("access_token=")) {
      return response(401).json({
        statusCode: 401,
        error: "UNAUTHORIZED",
        message: "Unauthorized",
      });
    }

    return response(200).json(DEFAULT_USER);
  }),

  http.post("/auth/password-resets", async ({ request, response }) => {
    const body = (await request.json().catch(() => ({}))) as Partial<
      components["schemas"]["RequestPasswordResetDto"]
    >;

    if (!body.email || !body.email.includes("@")) {
      return response(400).json({
        statusCode: 400,
        error: "VALIDATION_ERROR",
        message: ["email must be an email"],
      });
    }

    return response(204).empty();
  }),

  http.post("/auth/confirmations", async ({ request, response }) => {
    const body = (await request.json().catch(() => ({}))) as Partial<
      components["schemas"]["ConfirmAccountDto"]
    >;

    if (!body.token) {
      return response(400).json({
        statusCode: 400,
        error: "VALIDATION_ERROR",
        message: ["token should not be empty"],
      });
    }

    if (body.token === "invalid-token") {
      return response(409).json({
        statusCode: 409,
        error: "INVALID_TOKEN",
        message: "Invalid, expired, or already used confirmation token",
      });
    }

    return response(204).empty();
  }),

  http.post("/auth/confirmations/resend", async ({ request, response }) => {
    const body = (await request.json().catch(() => ({}))) as Partial<
      components["schemas"]["ResendConfirmationDto"]
    >;

    if (!body.email || !body.email.includes("@")) {
      return response(400).json({
        statusCode: 400,
        error: "VALIDATION_ERROR",
        message: ["email must be an email"],
      });
    }

    return response(204).empty();
  }),

  http.post(
    "/auth/password-resets/confirm",
    async ({ request, response }) => {
      const body = (await request.json().catch(() => ({}))) as Partial<
        components["schemas"]["ConfirmPasswordResetDto"]
      >;

      if (!body.token || !body.password) {
        return response(400).json({
          statusCode: 400,
          error: "VALIDATION_ERROR",
          message: ["token and password are required"],
        });
      }

      if (body.token === "invalid-token") {
        return response(400).json({
          statusCode: 400,
          error: "INVALID_TOKEN",
          message: "Invalid or expired reset token",
        });
      }

      return response(204).empty();
    },
  ),
];
