import { NextResponse, type NextRequest } from "next/server";
import { apiError, formatZodError, handleRouteError } from "@/lib/http";
import { hasDangerousRichText, sanitizeRichHtml } from "@/lib/rich-text";
import { sanitizeString } from "@/lib/security";
import { STAFF_ROLES } from "@/config/roles";
import { requireServerSession } from "@/lib/session";
import { saveNotulensiSchema } from "@/modules/notulensi/schemas/notulensi.schema";
import { saveNotulensiRapat } from "@/modules/notulensi/server/notulensi.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const session = await requireServerSession(STAFF_ROLES);
    const { id } = await context.params;
    const rawBody = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;

    if (!rawBody || typeof rawBody !== "object") {
      return apiError("VALIDATION_ERROR", "Data notulensi rapat tidak valid.", 400);
    }

    const richFields = [
      "agendaPembahasan",
      "halDibahas",
      "keputusan",
      "tindakLanjut",
    ] as const;

    for (const key of richFields) {
      const val = rawBody[key];
      if (typeof val === "string" && hasDangerousRichText(val)) {
        return apiError(
          "BAD_REQUEST",
          "Input notulensi mengandung pola berbahaya yang tidak diizinkan.",
          400,
        );
      }
    }

    const sanitizedBody = {
      ...rawBody,
      agendaPembahasan:
        typeof rawBody.agendaPembahasan === "string"
          ? sanitizeRichHtml(rawBody.agendaPembahasan)
          : "",
      halDibahas:
        typeof rawBody.halDibahas === "string"
          ? sanitizeRichHtml(rawBody.halDibahas)
          : "",
      keputusan:
        typeof rawBody.keputusan === "string"
          ? sanitizeRichHtml(rawBody.keputusan)
          : "",
      tindakLanjut:
        typeof rawBody.tindakLanjut === "string"
          ? sanitizeRichHtml(rawBody.tindakLanjut)
          : "",
      ...(typeof rawBody.fileLampiran === "string"
        ? { fileLampiran: sanitizeString(rawBody.fileLampiran) }
        : {}),
    };

    const parsed = saveNotulensiSchema.safeParse(sanitizedBody);

    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Data notulensi rapat tidak valid.",
        400,
        formatZodError(parsed.error),
      );
    }

    const data = await saveNotulensiRapat(id, parsed.data, session);
    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
