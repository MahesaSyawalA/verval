import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { STAFF_ROLES } from "@/config/roles";
import { getServerSession } from "@/lib/session";
import { DaftarHadirView } from "@/modules/presensi";
import { getRapatDetailForUser } from "@/modules/rapat/server/rapat.service";

interface RapatDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: RapatDetailPageProps): Promise<Metadata> {
  try {
    const [session, { id }] = await Promise.all([getServerSession(), params]);
    if (!session || !(STAFF_ROLES as readonly string[]).includes(session.role)) {
      return { title: "Detail Rapat" };
    }
    const rapat = await getRapatDetailForUser(id, session);
    return { title: rapat.judulRapat };
  } catch {
    return { title: "Detail Rapat" };
  }
}

async function RapatDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [session, { id }] = await Promise.all([getServerSession(), params]);
  if (!session) {
    redirect("/login");
  }

  return (
    <DaftarHadirView
      rapatId={id}
      currentUserId={session.id}
      currentUserRole={session.role}
    />
  );
}

export default function RapatDetailPage({ params }: RapatDetailPageProps) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
      <RapatDetailContent params={params} />
    </Suspense>
  );
}
