import { NextResponse, type NextRequest } from "next/server";
import { PRIVILEGED_ROLES } from "@/config/roles";
import { apiError, formatZodError, handleRouteError } from "@/lib/http";
import { protectPayload } from "@/lib/security";
import { requireServerSession } from "@/lib/session";
import { evaluateTiketSchema } from "@/modules/tiket/schemas/tiket.schema";
import { evaluateTicketSkp } from "@/modules/tiket/server/tiket.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const session = await requireServerSession(PRIVILEGED_ROLES);
    const { id } = await context.params;
    const rawBody = await request.json().catch(() => null);
    const body = protectPayload(rawBody);
    const parsed = evaluateTiketSchema.safeParse(body);

    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data evaluasi akhir tahun SKP tidak valid.",
        400,
        formatZodError(parsed.error),
      );
    }

    const data = await evaluateTicketSkp(id, parsed.data, session);
    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
