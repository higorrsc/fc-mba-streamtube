import { createOpenApiHttp } from "openapi-msw";
import { env } from "@/lib/env";
import type { paths } from "@/lib/api/schema";

export const http = createOpenApiHttp<paths>({ baseUrl: env.API_BASE_URL });
