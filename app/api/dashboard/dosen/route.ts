import { NextResponse, type NextRequest } from "next/server";
import { handleRouteError } from "@/lib/http";
import { STAFF_ROLES } from "@/config/roles";
import { requireServerSession } from "@/lib/session";
import { getDosenDashboardSummary } from "@/modules/dashboard/server/dashboard.service";

export async function GET(request: NextRequest) {
  try {
    const session = await requireServerSession(STAFF_ROLES);
    const tahunParam = request.nextUrl.searchParams.get("tahun");
    const parsedYear = tahunParam ? Number(tahunParam) : undefined;
    const tahun =
      parsedYear && Number.isInteger(parsedYear) && parsedYear >= 2020
        ? parsedYear
        : undefined;
    const data = await getDosenDashboardSummary(session.id, new Date(), tahun);
    return NextResponse.json({ data, error: null }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
