import { NextResponse, type NextRequest } from "next/server";
import { apiError, formatZodError, handleRouteError } from "@/lib/http";
import { protectPayload } from "@/lib/security";
import { STAFF_ROLES } from "@/config/roles";
import { requireServerSession } from "@/lib/session";
import {
  saveDaftarHadirBuktiSchema,
  submitPresensiSchema,
} from "@/modules/presensi/schemas/presensi.schema";
import {
  saveDaftarHadirBukti,
  submitPresensiRapat,
} from "@/modules/presensi/server/presensi.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const session = await requireServerSession(STAFF_ROLES);
    const { id } = await context.params;
    const rawBody = await request.json().catch(() => null);
    const body = protectPayload(rawBody);
    const parsed = submitPresensiSchema.safeParse(body);

    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data presensi rapat tidak valid.",
        400,
        formatZodError(parsed.error),
      );
    }

    const data = await submitPresensiRapat(id, parsed.data, session);
    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const session = await requireServerSession(STAFF_ROLES);
    const { id } = await context.params;
    const rawBody = await request.json().catch(() => null);
    const body = protectPayload(rawBody);
    const parsed = saveDaftarHadirBuktiSchema.safeParse(body);

    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data rekap & bukti daftar hadir tidak valid.",
        400,
        formatZodError(parsed.error),
      );
    }

    const data = await saveDaftarHadirBukti(id, parsed.data, session);
    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
