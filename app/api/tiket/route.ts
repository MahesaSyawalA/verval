import { NextResponse, type NextRequest } from "next/server";
import { apiError, formatZodError, handleRouteError } from "@/lib/http";
import { protectPayload, sanitizeString } from "@/lib/security";
import { PRIVILEGED_ROLES, STAFF_ROLES } from "@/config/roles";
import { requireServerSession } from "@/lib/session";
import {
  createBatchTiketSchema,
  createTiketSchema,
} from "@/modules/tiket/schemas/tiket.schema";
import {
  createBatchTicketAssignments,
  createTicketAssignment,
  listDosenOptions,
  listTicketsForUser,
} from "@/modules/tiket/server/tiket.service";
import type { StatusTiketType } from "@/modules/tiket/types";

export async function GET(request: NextRequest) {
  try {
    const session = await requireServerSession(STAFF_ROLES);
    const { searchParams } = request.nextUrl;
    const status = (searchParams.get("status") as StatusTiketType) || undefined;
    const dosenId = searchParams.get("dosenId")
      ? sanitizeString(searchParams.get("dosenId"))
      : undefined;
    const rawSearch = searchParams.get("search");
    const search = rawSearch ? sanitizeString(rawSearch) : undefined;

    const [data, dosenOptions] = await Promise.all([
      listTicketsForUser(session, { status, dosenId, search }),
      listDosenOptions(),
    ]);

    return NextResponse.json({ data, dosenOptions }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireServerSession(PRIVILEGED_ROLES);
    const rawBody = await request.json().catch(() => null);
    const body = protectPayload(rawBody);

    if (
      body &&
      typeof body === "object" &&
      "assignments" in body &&
      Array.isArray((body as { assignments?: unknown }).assignments)
    ) {
      const parsedBatch = createBatchTiketSchema.safeParse(body);
      if (!parsedBatch.success) {
        return apiError(
          "VALIDATION_ERROR",
          "Data pembagian penugasan multi-dosen tidak valid.",
          400,
          formatZodError(parsedBatch.error),
        );
      }

      const data = await createBatchTicketAssignments(
        parsedBatch.data,
        session.id,
      );
      return NextResponse.json(
        { data, count: data.length },
        { status: 201 },
      );
    }

    const parsed = createTiketSchema.safeParse(body);

    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data penugasan tiket tidak valid.",
        400,
        formatZodError(parsed.error),
      );
    }

    const data = await createTicketAssignment(parsed.data, session.id);
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
