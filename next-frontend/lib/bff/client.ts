import type { components } from "../api/schema";

export type ApiErrorEnvelope = components["schemas"]["ApiErrorEnvelope"];

export function formatApiErrorMessage(
  error: ApiErrorEnvelope | undefined,
  fallback: string,
): string {
  const msg = Array.isArray(error?.message)
    ? error.message.join(", ")
    : error?.message;
  return msg || fallback;
}

const REFRESH_EXCLUDED_PATHS = new Set([
  "/api/auth/refresh",
  "/api/auth/logout",
]);

let inflightRefresh: Promise<boolean> | null = null;

function isRefreshExcluded(input: string): boolean {
  const pathname = input.split("?")[0];
  return REFRESH_EXCLUDED_PATHS.has(pathname);
}

async function refreshSessionOnce(): Promise<boolean> {
  if (!inflightRefresh) {
    inflightRefresh = fetch("/api/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        inflightRefresh = null;
      });
  }
  return inflightRefresh;
}

async function performFetch(input: string, init?: RequestInit): Promise<Response> {
  return fetch(input, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
}

export async function bffFetch<TRes>(
  input: string,
  init?: RequestInit,
): Promise<{ data?: TRes; error?: ApiErrorEnvelope; response: Response }> {
  let response = await performFetch(input, init);

  if (response.status === 401 && !isRefreshExcluded(input)) {
    const refreshed = await refreshSessionOnce();
    if (refreshed) {
      response = await performFetch(input, init);
    }
  }

  const body =
    response.status === 204
      ? undefined
      : await response.json().catch(() => undefined);

  return response.ok
    ? { data: body as TRes, response }
    : { error: body as ApiErrorEnvelope, response };
}
