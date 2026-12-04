import { NextResponse, type NextRequest } from "next/server";
import { apiError, formatZodError, handleRouteError } from "@/lib/http";
import { protectPayload } from "@/lib/security";
import { PRIVILEGED_ROLES, STAFF_ROLES } from "@/config/roles";
import { requireServerSession } from "@/lib/session";
import { updateSuratTugasSchema } from "@/modules/tiket/schemas/tiket.schema";
import {
  getTicketDetailForUser,
  updateTicketSuratTugas,
} from "@/modules/tiket/server/tiket.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const session = await requireServerSession(STAFF_ROLES);
    const { id } = await context.params;
    const data = await getTicketDetailForUser(id, session);
    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const session = await requireServerSession(PRIVILEGED_ROLES);
    const { id } = await context.params;
    const rawBody = await request.json().catch(() => null);
    const body = protectPayload(rawBody);
    const parsed = updateSuratTugasSchema.safeParse(body);

    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data berkas surat penugasan tidak valid.",
        400,
        formatZodError(parsed.error),
      );
    }

    const data = await updateTicketSuratTugas(
      id,
      parsed.data.fileSuratTugas,
      session,
    );
    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
