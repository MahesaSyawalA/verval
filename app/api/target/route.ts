import { NextResponse, type NextRequest } from "next/server";
import { apiError, formatZodError, handleRouteError } from "@/lib/http";
import { protectPayload, sanitizeString } from "@/lib/security";
import { PRIVILEGED_ROLES, STAFF_ROLES } from "@/config/roles";
import { requireServerSession } from "@/lib/session";
import { masterTargetSchema } from "@/modules/target/schemas/target.schema";
import {
  createMasterTarget,
  listMasterTargets,
} from "@/modules/target/server/target.service";
import {
  JENIS_HASIL_SKP_VALUES,
  KATEGORI_TARGET_VALUES,
  type JenisHasilSkpType,
  type KategoriTargetType,
} from "@/modules/target/types";

export async function GET(request: NextRequest) {
  try {
    await requireServerSession(STAFF_ROLES);
    const { searchParams } = request.nextUrl;
    const tahunParam = searchParams.get("tahun");
    const kategoriParam = searchParams.get("kategori");
    const jenisHasilParam = searchParams.get("jenisHasil");
    const rawSearch = searchParams.get("search");
    const search = rawSearch ? sanitizeString(rawSearch) : undefined;

    const kategori =
      kategoriParam &&
      (KATEGORI_TARGET_VALUES as readonly string[]).includes(kategoriParam)
        ? (kategoriParam as KategoriTargetType)
        : undefined;
    const jenisHasil =
      jenisHasilParam &&
      (JENIS_HASIL_SKP_VALUES as readonly string[]).includes(jenisHasilParam)
        ? (jenisHasilParam as JenisHasilSkpType)
        : undefined;

    const data = await listMasterTargets({
      tahun: tahunParam ? Number(tahunParam) : undefined,
      kategori,
      jenisHasil,
      search,
    });

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireServerSession(PRIVILEGED_ROLES);
    const rawBody = await request.json().catch(() => null);
    const body = protectPayload(rawBody);
    const parsed = masterTargetSchema.safeParse(body);

    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data master target tidak valid.",
        400,
        formatZodError(parsed.error),
      );
    }

    const data = await createMasterTarget(parsed.data);
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
