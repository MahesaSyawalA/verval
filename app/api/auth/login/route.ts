import { NextResponse, type NextRequest } from "next/server";
import { apiError, formatZodError, handleRouteError } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getSessionCookieOptions, signSessionToken } from "@/lib/session";
import { loginSchema } from "@/modules/auth/schemas/auth.schema";
import { authenticateUser } from "@/modules/auth/server/auth.service";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`login:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "BAD_REQUEST",
            message: "Terlalu banyak percobaan login. Silakan coba lagi sebentar.",
          },
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data login tidak valid.",
        400,
        formatZodError(parsed.error),
      );
    }

    const result = await authenticateUser(parsed.data);
    const token = await signSessionToken(result.user);

    const response = NextResponse.json(result, { status: 200 });
    response.cookies.set({
      ...getSessionCookieOptions(),
      value: token,
    });

    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
