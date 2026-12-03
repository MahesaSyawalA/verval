import { NextResponse, type NextRequest } from "next/server";
import { apiError, formatZodError, handleRouteError } from "@/lib/http";
import { protectPayload } from "@/lib/security";
import { PRIVILEGED_ROLES, STAFF_ROLES } from "@/config/roles";
import { requireServerSession } from "@/lib/session";
import {
  createAgendaRapatSchema,
  updateStatusRapatSchema,
} from "@/modules/rapat/schemas/rapat.schema";
import {
  changeRapatStatus,
  getRapatDetailForUser,
  updateAgendaRapat,
} from "@/modules/rapat/server/rapat.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const session = await requireServerSession(STAFF_ROLES);
    const { id } = await context.params;
    const data = await getRapatDetailForUser(id, session);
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
    const parsed = updateStatusRapatSchema.safeParse(body);

    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Status rapat tidak valid.",
        400,
        formatZodError(parsed.error),
      );
    }

    const data = await changeRapatStatus(id, parsed.data.statusRapat, session);

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const session = await requireServerSession(PRIVILEGED_ROLES);
    const { id } = await context.params;
    const rawBody = await request.json().catch(() => null);
    const body = protectPayload(rawBody);
    const parsed = createAgendaRapatSchema.safeParse(body);

    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data pembaruan agenda rapat tidak valid.",
        400,
        formatZodError(parsed.error),
      );
    }

    const data = await updateAgendaRapat(id, parsed.data, session);
    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
