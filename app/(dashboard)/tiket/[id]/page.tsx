import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { STAFF_ROLES } from "@/config/roles";
import { getServerSession } from "@/lib/session";
import { DosenTicketDetail, KaprodiTicketDetail } from "@/modules/tiket";
import { getTicketDetailForUser } from "@/modules/tiket/server/tiket.service";

interface TiketDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: TiketDetailPageProps): Promise<Metadata> {
  try {
    const [session, { id }] = await Promise.all([getServerSession(), params]);
    if (!session || !(STAFF_ROLES as readonly string[]).includes(session.role)) {
      return { title: "Detail Tiket" };
    }
    const ticket = await getTicketDetailForUser(id, session);
    return { title: `Tiket ${ticket.kodeTiket}` };
  } catch {
    return { title: "Detail Tiket" };
  }
}

async function TiketDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [session, { id }] = await Promise.all([getServerSession(), params]);
  if (!session) {
    redirect("/login");
  }

  if (session.role === "Dosen") {
    return (
      <DosenTicketDetail ticketId={id} userFullName={session.namaLengkap} />
    );
  }

  return (
    <KaprodiTicketDetail ticketId={id} userFullName={session.namaLengkap} />
  );
}

export default function TiketDetailPage({ params }: TiketDetailPageProps) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
      <TiketDetailContent params={params} />
    </Suspense>
  );
}
