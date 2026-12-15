import { createOpenApiHttp } from "openapi-msw";
import { env } from "@/lib/env";
import type { paths } from "@/lib/api/schema";

const baseUrl =
  typeof window === "undefined"
    ? env.API_BASE_URL
    : (process.env.API_BASE_URL ?? "http://host.docker.internal:3000");

export const http = createOpenApiHttp<paths>({ baseUrl });
