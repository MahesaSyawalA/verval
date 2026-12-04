import { NextResponse, type NextRequest } from "next/server";
import { handleRouteError } from "@/lib/http";
import { PRIVILEGED_ROLES } from "@/config/roles";
import { requireServerSession } from "@/lib/session";
import { getKaprodiDashboardSummary } from "@/modules/dashboard/server/dashboard.service";

export async function GET(request: NextRequest) {
  try {
    await requireServerSession(PRIVILEGED_ROLES);
    const tahunParam = request.nextUrl.searchParams.get("tahun");
    const parsedYear = tahunParam ? Number(tahunParam) : undefined;
    const tahun =
      parsedYear && Number.isInteger(parsedYear) && parsedYear >= 2020
        ? parsedYear
        : undefined;
    const data = await getKaprodiDashboardSummary(new Date(), tahun);
    return NextResponse.json({ data, error: null }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
