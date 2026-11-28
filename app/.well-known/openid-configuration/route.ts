import { NextResponse, connection, type NextRequest } from "next/server";
import {
  SSO_CORS_HEADERS,
  corsPreflightResponse,
} from "@/modules/sso/server/oauth-error";
import { getIssuer } from "@/modules/sso/server/tokens";

export async function OPTIONS() {
  return corsPreflightResponse();
}

/**
 * OIDC Discovery endpoint (`/.well-known/openid-configuration`) agar library
 * OAuth2/OIDC standar (Auth.js, Laravel Socialite, oidc-client-ts, dll.)
 * dapat membaca konfigurasi endpoint SSO secara otomatis.
 */
export async function GET(request: NextRequest) {
  await connection();
  const issuer = getIssuer(request);

  return NextResponse.json(
    {
      issuer,
      authorization_endpoint: `${issuer}/api/sso/authorize`,
      token_endpoint: `${issuer}/api/sso/token`,
      userinfo_endpoint: `${issuer}/api/sso/userinfo`,
      jwks_uri: `${issuer}/api/sso/jwks`,
      end_session_endpoint: `${issuer}/api/sso/logout`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      subject_types_supported: ["public"],
      id_token_signing_alg_values_supported: ["RS256"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: [
        "client_secret_basic",
        "client_secret_post",
        "none",
      ],
      scopes_supported: ["openid", "profile", "email"],
      claims_supported: ["sub", "name", "email", "nip", "role"],
    },
    {
      headers: {
        ...SSO_CORS_HEADERS,
        "Cache-Control": "public, max-age=300",
      },
    },
  );
}
