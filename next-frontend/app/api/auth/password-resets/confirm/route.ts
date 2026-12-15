import type { NextRequest } from "next/server";
import type { components } from "@/lib/api/schema";
import {
  createUpstreamClient,
  parseJsonBody,
  toBffResponse,
} from "@/lib/bff/proxy-auth";

export async function POST(request: NextRequest) {
  const parsed = await parseJsonBody<
    components["schemas"]["ConfirmPasswordResetDto"]
  >(request);
  if (parsed.error) return parsed.error;

  const client = createUpstreamClient(request);
  const result = await client.POST("/auth/password-resets/confirm", {
    body: parsed.body,
  });
  return toBffResponse(result);
}
