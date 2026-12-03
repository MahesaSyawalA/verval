import { NextResponse, type NextRequest } from "next/server";
import { STAFF_ROLES } from "@/config/roles";
import { handleRouteError } from "@/lib/http";
import { requireServerSession } from "@/lib/session";
import { generateDaftarHadirPdf } from "@/modules/rapat/server/rapat-pdf.service";
import { findKaprodiSigner } from "@/modules/rapat/server/rapat.repository";
import { getRapatDetailForUser } from "@/modules/rapat/server/rapat.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const session = await requireServerSession(STAFF_ROLES);
    const { id } = await context.params;
    const [rapat, kaprodi] = await Promise.all([
      getRapatDetailForUser(id, session),
      findKaprodiSigner(),
    ]);

    const pdfBytes = await generateDaftarHadirPdf(rapat, kaprodi, 2);
    const slug =
      rapat.judulRapat
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "rapat";

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="daftar-hadir-${slug}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
