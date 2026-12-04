import { NextResponse, type NextRequest } from "next/server";
import { PRIVILEGED_ROLES } from "@/config/roles";
import { apiError, formatZodError, handleRouteError } from "@/lib/http";
import { protectPayload } from "@/lib/security";
import { requireServerSession } from "@/lib/session";
import { bulkImportTargetsSchema } from "@/modules/target/schemas/target.schema";
import { importMasterTargetsBulk } from "@/modules/target/server/target.service";

export async function POST(request: NextRequest) {
  try {
    await requireServerSession(PRIVILEGED_ROLES);
    const rawBody = await request.json().catch(() => null);
    const body = protectPayload(rawBody);
    const parsed = bulkImportTargetsSchema.safeParse(body);

    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Format data impor master target tidak valid.",
        400,
        formatZodError(parsed.error),
      );
    }

    const result = await importMasterTargetsBulk(parsed.data.items);
    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
