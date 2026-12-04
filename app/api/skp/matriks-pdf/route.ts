import { NextResponse, type NextRequest } from "next/server";
import { PRIVILEGED_ROLES } from "@/config/roles";
import { handleRouteError } from "@/lib/http";
import { requireServerSession } from "@/lib/session";
import { fetchMatriksPeranHasilData } from "@/modules/target/server/skp-pdf.repository";
import { generateMatriksPeranHasilPdf } from "@/modules/target/server/skp-pdf.service";

export async function GET(request: NextRequest) {
  try {
    await requireServerSession(PRIVILEGED_ROLES);
    const { searchParams } = request.nextUrl;
    const tahunParam = searchParams.get("tahun");
    const parsedYear = tahunParam ? Number(tahunParam) : undefined;
    const tahun =
      parsedYear && Number.isInteger(parsedYear) && parsedYear >= 2020
        ? parsedYear
        : undefined;
    const displayYear = tahun ?? new Date().getFullYear();

    const rows = await fetchMatriksPeranHasilData(tahun);
    const pdfBytes = await generateMatriksPeranHasilPdf(rows, displayYear);
    const isDownload = searchParams.get("download") === "1";

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="matriks-peran-hasil-${displayYear}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
