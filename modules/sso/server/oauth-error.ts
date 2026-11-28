import { NextResponse } from "next/server";

export type OAuthErrorCode =
  | "invalid_request"
  | "invalid_client"
  | "invalid_grant"
  | "unauthorized_client"
  | "unsupported_grant_type"
  | "unsupported_response_type"
  | "access_denied"
  | "invalid_token"
  | "server_error";

/** Galat berformat OAuth 2.0 (`error` + `error_description`). */
export class OAuthError extends Error {
  constructor(
    public readonly code: OAuthErrorCode,
    description: string,
    public readonly status: number = 400,
  ) {
    super(description);
    this.name = "OAuthError";
  }
}

export const OAUTH_NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  Pragma: "no-cache",
} as const;

export const SSO_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
} as const;

export function corsPreflightResponse(): NextResponse {
  return new NextResponse(null, { status: 204, headers: SSO_CORS_HEADERS });
}

export function oauthErrorResponse(
  error: unknown,
  extraHeaders: Record<string, string> = {},
): NextResponse {
  // Error kontrol internal Next (mis. keluar dari prerender karena memakai cookies())
  // harus dilempar kembali, bukan dijadikan respons 500.
  if (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string"
  ) {
    throw error;
  }

  if (error instanceof OAuthError) {
    return NextResponse.json(
      { error: error.code, error_description: error.message },
      {
        status: error.status,
        headers: {
          ...OAUTH_NO_STORE_HEADERS,
          ...extraHeaders,
          ...(error.status === 401 && error.code === "invalid_token"
            ? { "WWW-Authenticate": 'Bearer error="invalid_token"' }
            : {}),
        },
      },
    );
  }

  console.error("[SSO Error]", error);
  return NextResponse.json(
    { error: "server_error", error_description: "Terjadi kesalahan pada server SSO." },
    { status: 500, headers: { ...OAUTH_NO_STORE_HEADERS, ...extraHeaders } },
  );
}
