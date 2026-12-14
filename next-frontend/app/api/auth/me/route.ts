import type { NextRequest } from "next/server";
import { createUpstreamClient, toBffResponse } from "@/lib/bff/proxy-auth";

export async function GET(request: NextRequest) {
  const client = createUpstreamClient(request);
  const result = await client.GET("/auth/me");
  return toBffResponse(result);
}
