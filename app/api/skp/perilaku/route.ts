import { NextResponse, type NextRequest } from "next/server";
import { isPrivilegedRole, PRIVILEGED_ROLES, STAFF_ROLES } from "@/config/roles";
import { apiError, AppError, formatZodError, handleRouteError } from "@/lib/http";
import { protectPayload } from "@/lib/security";
import { requireServerSession } from "@/lib/session";
import { saveEvaluasiPerilakuSkpSchema } from "@/modules/target/perilaku-kerja";
import {
  findEvaluasiPerilakuSkp,
  upsertEvaluasiPerilakuSkp,
} from "@/modules/target/server/perilaku-skp.repository";

function resolveYear(param: string | null): number {
  const parsed = param ? Number(param) : NaN;
  if (Number.isInteger(parsed) && parsed >= 2020 && parsed <= 2100) {
    return parsed;
  }
  return new Date().getFullYear();
}

export async function GET(request: NextRequest) {
  try {
    const session = await requireServerSession(STAFF_ROLES);
    const { searchParams } = request.nextUrl;
    const requestedDosenId = searchParams.get("dosenId")?.trim();
    const tahun = resolveYear(searchParams.get("tahun"));

    const targetDosenId = isPrivilegedRole(session.role)
      ? requestedDosenId || session.id
      : session.id;

    if (
      !isPrivilegedRole(session.role) &&
      requestedDosenId &&
      requestedDosenId !== session.id
    ) {
      throw new AppError(
        "FORBIDDEN",
        "Anda hanya dapat melihat evaluasi perilaku kerja milik Anda sendiri.",
        403,
      );
    }

    const record = await findEvaluasiPerilakuSkp(targetDosenId, tahun);
    return NextResponse.json(
      {
        data: record,
        hasEvaluated: Boolean(record),
        tahun,
      },
      { status: 200 },
    );
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireServerSession(PRIVILEGED_ROLES);
    const rawBody = await request.json().catch(() => null);
    const body = protectPayload(rawBody);
    const parsed = saveEvaluasiPerilakuSkpSchema.safeParse(body);

    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data evaluasi perilaku kerja SKP tidak valid.",
        400,
        formatZodError(parsed.error),
      );
    }

    const data = await upsertEvaluasiPerilakuSkp(parsed.data, session.id);
    return NextResponse.json({ data, hasEvaluated: true }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
