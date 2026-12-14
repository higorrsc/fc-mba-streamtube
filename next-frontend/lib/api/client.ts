import createClient from "openapi-fetch";
import { env } from "../env";
import type { paths } from "./schema";

export function createApiClient(options?: { headers?: HeadersInit }) {
  return createClient<paths>({
    baseUrl: env.API_BASE_URL,
    headers: options?.headers,
  });
}
