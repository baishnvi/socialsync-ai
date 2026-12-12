import type { Metadata } from "next";
import { requireSession } from "@/lib/auth";
import { getDashboardData } from "@/lib/post-service";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import type { DashboardData } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const session = await requireSession();
  const data = await getDashboardData(session.workspace.id);
  const serialised = JSON.parse(JSON.stringify(data)) as DashboardData;

  return (
    <DashboardView
      initialData={serialised}
      user={session.user}
      workspaceName={session.workspace.name}
    />
  );
}
