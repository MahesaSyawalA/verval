// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    connection: vi.fn().mockResolvedValue(undefined),
  };
});
import { GET as getDiscovery, OPTIONS as optionsDiscovery } from "@/app/.well-known/openid-configuration/route";
import { GET as getJwks, OPTIONS as optionsJwks } from "@/app/api/sso/jwks/route";
import { OPTIONS as optionsToken } from "@/app/api/sso/token/route";
import { OPTIONS as optionsUserinfo } from "@/app/api/sso/userinfo/route";
import { checkRateLimit, resetRateLimitForTests } from "@/lib/rate-limit";
import { resetSigningKeyForTests } from "../server/keys";
import { getUserInfo, type SsoDeps } from "../server/sso.service";
import { signAccessToken } from "../server/tokens";
import type { SsoClient, SsoUser } from "../types";

describe("SSO Hardening: CORS, OIDC Discovery, UserInfo Client Check, & Rate Limit", () => {
  beforeEach(() => {
    resetSigningKeyForTests();
    resetRateLimitForTests();
  });

  it("exposes CORS preflight headers on SSO endpoints", async () => {
    for (const handler of [optionsToken, optionsUserinfo, optionsJwks, optionsDiscovery]) {
      const res = await handler();
      expect(res.status).toBe(204);
      expect(res.headers.get("access-control-allow-origin")).toBe("*");
      expect(res.headers.get("access-control-allow-methods")).toContain("POST");
    }

    const jwksRes = await getJwks();
    expect(jwksRes.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("serves OIDC discovery metadata and respects x-forwarded-host", async () => {
    const req = new NextRequest("http://internal:3000/.well-known/openid-configuration", {
      headers: {
        "x-forwarded-host": "sso.prodi.ac.id",
        "x-forwarded-proto": "https",
      },
    });
    const res = await getDiscovery(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");

    const body = await res.json();
    expect(body.issuer).toBe("https://sso.prodi.ac.id");
    expect(body.authorization_endpoint).toBe("https://sso.prodi.ac.id/api/sso/authorize");
    expect(body.token_endpoint).toBe("https://sso.prodi.ac.id/api/sso/token");
    expect(body.userinfo_endpoint).toBe("https://sso.prodi.ac.id/api/sso/userinfo");
    expect(body.jwks_uri).toBe("https://sso.prodi.ac.id/api/sso/jwks");
    expect(body.code_challenge_methods_supported).toEqual(["S256"]);
  });

  it("rejects getUserInfo when client is inactive or user role is no longer allowed", async () => {
    const user: SsoUser = {
      id: "u-1",
      nip: "123",
      namaLengkap: "Dosen Test",
      email: "dosen@upi.edu",
      role: "Dosen",
    };
    const client: SsoClient = {
      id: "db-1",
      clientId: "modul-x",
      name: "Modul X",
      description: null,
      launchUrl: "https://x.test/login",
      secretHash: null,
      redirectUris: ["https://x.test/cb"],
      postLogoutRedirectUris: [],
      allowedRoles: ["Dosen"],
      isActive: true,
    };

    const deps = {
      findUser: async () => user,
      findClient: async () => client,
    } as unknown as SsoDeps;

    const token = await signAccessToken(user, "modul-x", "https://sso.test");
    const okInfo = await getUserInfo(token, "https://sso.test", deps);
    expect(okInfo.sub).toBe("u-1");

    // Nonaktifkan klien -> harus ditolak
    client.isActive = false;
    await expect(getUserInfo(token, "https://sso.test", deps)).rejects.toThrow();

    // Aktifkan lagi tapi hapus role Dosen -> harus ditolak
    client.isActive = true;
    client.allowedRoles = ["Kaprodi"];
    await expect(getUserInfo(token, "https://sso.test", deps)).rejects.toThrow();
  });

  it("enforces sliding-window rate limits", () => {
    const t0 = 1_000_000;
    expect(checkRateLimit("login:1.2.3.4", 2, 60_000, t0).allowed).toBe(true);
    expect(checkRateLimit("login:1.2.3.4", 2, 60_000, t0 + 100).allowed).toBe(true);
    const blocked = checkRateLimit("login:1.2.3.4", 2, 60_000, t0 + 200);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Setelah window lewat, diizinkan lagi
    expect(checkRateLimit("login:1.2.3.4", 2, 60_000, t0 + 61_000).allowed).toBe(true);
  });
});
