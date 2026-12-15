import type { NextRequest } from "next/server";
import { createUpstreamClient, toBffResponse } from "@/lib/bff/proxy-auth";

export async function POST(request: NextRequest) {
  const client = createUpstreamClient(request);
  const result = await client.POST("/auth/refresh");
  return toBffResponse(result);
}
