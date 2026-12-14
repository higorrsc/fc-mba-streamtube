import type { components } from "../api/schema";

export type ApiErrorEnvelope = components["schemas"]["ApiErrorEnvelope"];

export async function bffFetch<TRes>(
  input: string,
  init?: RequestInit,
): Promise<{ data?: TRes; error?: ApiErrorEnvelope; response: Response }> {
  const response = await fetch(input, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });

  const body =
    response.status === 204
      ? undefined
      : await response.json().catch(() => undefined);

  return response.ok
    ? { data: body as TRes, response }
    : { error: body as ApiErrorEnvelope, response };
}
