import { NextResponse, connection } from "next/server";
import { getSigningKey } from "@/modules/sso/server/keys";
import {
  SSO_CORS_HEADERS,
  corsPreflightResponse,
} from "@/modules/sso/server/oauth-error";

export async function OPTIONS() {
  return corsPreflightResponse();
}

/** Kunci publik untuk memverifikasi access token (RS256). */
export async function GET() {
  // Tandai dinamis: tanpa ini Cache Components bisa membekukan hasilnya saat build.
  await connection();

  const { publicJwk } = await getSigningKey();
  return NextResponse.json(
    { keys: [publicJwk] },
    { headers: { ...SSO_CORS_HEADERS, "Cache-Control": "public, max-age=300" } },
  );
}
