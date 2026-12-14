import { NextRequest, NextResponse } from "next/server";
import { createApiClient } from "@/lib/api/client";
import { forwardUpstreamCookies } from "@/lib/bff/auth-cookies";

type UpstreamResult = {
  data?: unknown;
  error?: unknown;
  response: Response;
};

export function createUpstreamClient(request: NextRequest) {
  const cookie = request.headers.get("cookie");
  return createApiClient({
    headers: cookie ? { cookie } : undefined,
  });
}

export async function parseJsonBody<T>(
  request: NextRequest,
): Promise<{ body: T; error?: never } | { body?: never; error: NextResponse }> {
  try {
    const body = (await request.json()) as T;
    return { body };
  } catch {
    return {
      error: NextResponse.json(
        {
          statusCode: 400,
          error: "VALIDATION_ERROR",
          message: "Invalid JSON request body",
        },
        { status: 400 },
      ),
    };
  }
}

export function toBffResponse(result: UpstreamResult): NextResponse {
  const headers = new Headers();
  forwardUpstreamCookies(result.response.headers, headers);

  if (result.response.status === 204) {
    return new NextResponse(null, { status: 204, headers });
  }

  const payload = result.error !== undefined ? result.error : result.data;
  return NextResponse.json(payload ?? null, {
    status: result.response.status,
    headers,
  });
}
