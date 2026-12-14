/**
 * Rewrites upstream `Path=/auth` cookie scope to `Path=/api/auth` so the
 * browser attaches `refresh_token` to BFF Route Handlers under `/api/auth/*`.
 */
export function rewriteAuthCookiePath(setCookieHeader: string): string {
  return setCookieHeader.replace(/;\s*Path=\/auth\b/i, "; Path=/api/auth");
}

export function getSetCookieHeaders(headers: Headers): string[] {
  if (typeof headers.getSetCookie === "function") {
    return headers.getSetCookie();
  }
  const single = headers.get("set-cookie");
  return single ? [single] : [];
}

export function forwardUpstreamCookies(
  upstreamHeaders: Headers,
  targetHeaders: Headers,
): void {
  for (const cookie of getSetCookieHeaders(upstreamHeaders)) {
    targetHeaders.append("set-cookie", rewriteAuthCookiePath(cookie));
  }
}
