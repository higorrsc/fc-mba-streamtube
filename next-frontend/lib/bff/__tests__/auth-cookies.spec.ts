import { describe, expect, it } from "vitest";
import {
  forwardUpstreamCookies,
  rewriteAuthCookiePath,
} from "../auth-cookies";

describe("auth-cookies", () => {
  it("rewrites Path=/auth to Path=/api/auth while preserving cookie attributes", () => {
    const raw =
      "refresh_token=abc123; Path=/auth; HttpOnly; SameSite=Lax; Max-Age=604800";

    expect(rewriteAuthCookiePath(raw)).toBe(
      "refresh_token=abc123; Path=/api/auth; HttpOnly; SameSite=Lax; Max-Age=604800",
    );
  });

  it("leaves non-/auth cookie paths unchanged", () => {
    const raw = "access_token=xyz; Path=/; HttpOnly; SameSite=Lax";
    expect(rewriteAuthCookiePath(raw)).toBe(raw);
  });

  it("forwards and rewrites multiple Set-Cookie headers from upstream to target", () => {
    const upstream = new Headers();
    upstream.append("set-cookie", "access_token=a1; Path=/; HttpOnly");
    upstream.append(
      "set-cookie",
      "refresh_token=r1; Path=/auth; HttpOnly; SameSite=Lax",
    );

    const target = new Headers();
    forwardUpstreamCookies(upstream, target);

    expect(target.getSetCookie()).toEqual([
      "access_token=a1; Path=/; HttpOnly",
      "refresh_token=r1; Path=/api/auth; HttpOnly; SameSite=Lax",
    ]);
  });
});
