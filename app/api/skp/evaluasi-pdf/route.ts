import { NextResponse, type NextRequest } from "next/server";
import { isPrivilegedRole, STAFF_ROLES } from "@/config/roles";
import { AppError, handleRouteError } from "@/lib/http";
import { requireServerSession } from "@/lib/session";
import { fetchEvaluasiSkpDosenData } from "@/modules/target/server/skp-pdf.repository";
import { generateEvaluasiSkpPdf } from "@/modules/target/server/skp-pdf.service";

export async function GET(request: NextRequest) {
  try {
    const session = await requireServerSession(STAFF_ROLES);
    const { searchParams } = request.nextUrl;
    const requestedDosenId = searchParams.get("dosenId")?.trim();
    const tahunParam = searchParams.get("tahun");
    const parsedYear = tahunParam ? Number(tahunParam) : undefined;
    const tahun =
      parsedYear && Number.isInteger(parsedYear) && parsedYear >= 2020
        ? parsedYear
        : undefined;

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
        "Anda hanya dapat mengunduh dokumen Evaluasi SKP milik Anda sendiri.",
        403,
      );
    }

    const data = await fetchEvaluasiSkpDosenData(targetDosenId, tahun);
    if (!data) {
      throw new AppError("NOT_FOUND", "Data dosen tidak ditemukan.", 404);
    }

    const pdfBytes = await generateEvaluasiSkpPdf(data);
    const slug =
      data.dosen.namaLengkap
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "dosen";
    const isDownload = searchParams.get("download") === "1";

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="evaluasi-skp-${slug}-${data.tahun}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
