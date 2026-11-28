import { jwtVerify, SignJWT } from "jose";
import { ROLES, type UserRole } from "@/config/roles";
import type { SsoUser, UserInfo } from "../types";
import { getSigningKey } from "./keys";

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const AUTH_CODE_TTL_SECONDS = 60;
export const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;

/** Penerbit token: SSO_ISSUER bila diatur, kalau tidak origin dari proxy/request. */
export function getIssuer(request: Request): string {
  const configured = process.env.SSO_ISSUER?.trim().replace(/\/$/, "");
  if (configured) return configured;

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwardedHost) {
    return `${forwardedProto || "https"}://${forwardedHost}`;
  }

  return new URL(request.url).origin;
}

export async function signAccessToken(
  user: SsoUser,
  clientId: string,
  issuer: string,
): Promise<string> {
  const { privateKey, kid } = await getSigningKey();

  return new SignJWT({
    name: user.namaLengkap,
    email: user.email,
    nip: user.nip,
    role: user.role,
  })
    .setProtectedHeader({ alg: "RS256", kid, typ: "JWT" })
    .setSubject(user.id)
    .setAudience(clientId)
    .setIssuer(issuer)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(privateKey);
}

export async function signIdToken(
  user: SsoUser,
  clientId: string,
  issuer: string,
): Promise<string> {
  const { privateKey, kid } = await getSigningKey();
  const nowSec = Math.floor(Date.now() / 1000);

  return new SignJWT({
    name: user.namaLengkap,
    email: user.email,
    nip: user.nip,
    role: user.role,
    auth_time: nowSec,
  })
    .setProtectedHeader({ alg: "RS256", kid, typ: "JWT" })
    .setSubject(user.id)
    .setAudience(clientId)
    .setIssuer(issuer)
    .setIssuedAt(nowSec)
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(privateKey);
}

export interface VerifiedAccessClaims extends UserInfo {
  aud?: string;
}

/** Verifikasi tanda tangan, penerbit, dan kedaluwarsa beserta `aud`; null bila tidak valid. */
export async function verifyAccessTokenWithClaims(
  token: string,
  issuer: string,
): Promise<VerifiedAccessClaims | null> {
  const { publicKey } = await getSigningKey();

  try {
    const { payload } = await jwtVerify(token, publicKey, {
      issuer,
      algorithms: ["RS256"],
    });

    const role = payload.role as UserRole;
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      !ROLES.includes(role)
    ) {
      return null;
    }

    const aud =
      typeof payload.aud === "string"
        ? payload.aud
        : Array.isArray(payload.aud) && typeof payload.aud[0] === "string"
          ? payload.aud[0]
          : undefined;

    return {
      sub: payload.sub,
      name: typeof payload.name === "string" ? payload.name : "",
      email: payload.email,
      nip: typeof payload.nip === "string" ? payload.nip : "",
      role,
      aud,
    };
  } catch {
    return null;
  }
}

/** Verifikasi tanda tangan, penerbit, dan kedaluwarsa; null bila tidak valid. */
export async function verifyAccessToken(
  token: string,
  issuer: string,
): Promise<UserInfo | null> {
  const claims = await verifyAccessTokenWithClaims(token, issuer);
  if (!claims) return null;
  return {
    sub: claims.sub,
    name: claims.name,
    email: claims.email,
    nip: claims.nip,
    role: claims.role,
  };
}
