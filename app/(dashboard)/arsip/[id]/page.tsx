import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { STAFF_ROLES } from "@/config/roles";
import { getServerSession } from "@/lib/session";
import { ArsipRapatDetailView } from "@/modules/rapat";
import { getRapatDetailForUser } from "@/modules/rapat/server/rapat.service";

interface ArsipDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: ArsipDetailPageProps): Promise<Metadata> {
  try {
    const [session, { id }] = await Promise.all([getServerSession(), params]);
    if (!session || !(STAFF_ROLES as readonly string[]).includes(session.role)) {
      return { title: "Detail Arsip Rapat" };
    }
    const rapat = await getRapatDetailForUser(id, session);
    return { title: `Arsip: ${rapat.judulRapat}` };
  } catch {
    return { title: "Detail Arsip Rapat" };
  }
}

async function ArsipDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [session, { id }] = await Promise.all([getServerSession(), params]);
  if (!session) {
    redirect("/login");
  }

  return (
    <ArsipRapatDetailView
      rapatId={id}
      currentUserId={session.id}
      currentUserRole={session.role}
    />
  );
}

export default function ArsipDetailPage({ params }: ArsipDetailPageProps) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
      <ArsipDetailContent params={params} />
    </Suspense>
  );
}
