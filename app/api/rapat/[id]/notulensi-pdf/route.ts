import { NextResponse, type NextRequest } from "next/server";
import { STAFF_ROLES } from "@/config/roles";
import { handleRouteError } from "@/lib/http";
import { requireServerSession } from "@/lib/session";
import {
  generateNotulensiPdf,
  OFFICIAL_KAPRODI_SIGNER,
} from "@/modules/rapat/server/rapat-pdf.service";
import { getRapatDetailForUser } from "@/modules/rapat/server/rapat.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const session = await requireServerSession(STAFF_ROLES);
    const { id } = await context.params;
    const rapat = await getRapatDetailForUser(id, session);

    const pdfBytes = await generateNotulensiPdf(rapat, OFFICIAL_KAPRODI_SIGNER);
    const slug =
      rapat.judulRapat
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "rapat";
    const isDownload = request.nextUrl.searchParams.get("download") === "1";

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="notulensi-${slug}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
