import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { AUTH_ROUTES, config, proxy } from "../proxy";

describe("proxy", () => {
  it("redirects authenticated users (access_token cookie present) away from AUTH_ROUTES to /", () => {
    for (const route of AUTH_ROUTES) {
      const req = new NextRequest(`http://localhost:3001${route}`, {
        headers: { cookie: "access_token=some-jwt" },
      });

      const res = proxy(req);

      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe("http://localhost:3001/");
    }
  });

  it("allows anonymous users on AUTH_ROUTES and public routes", () => {
    for (const route of [...AUTH_ROUTES, "/"]) {
      const req = new NextRequest(`http://localhost:3001${route}`);
      const res = proxy(req);

      expect(res.status).toBe(200);
      expect(res.headers.get("x-middleware-next")).toBe("1");
    }
  });

  it("allows authenticated users on public routes like /", () => {
    const req = new NextRequest("http://localhost:3001/", {
      headers: { cookie: "access_token=some-jwt" },
    });
    const res = proxy(req);

    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("excludes api, _next/static, _next/image, favicon.ico, and icons in config.matcher", () => {
    const [pattern] = config.matcher;
    expect(pattern).toContain("api");
    expect(pattern).toContain("_next/static");
    expect(pattern).toContain("_next/image");
    expect(pattern).toContain("favicon.ico");
    expect(pattern).toContain("icons");
  });
});
