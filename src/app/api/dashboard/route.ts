import { apiHandler, requireApiSession } from "@/lib/api";
import { getDashboardData } from "@/lib/post-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return apiHandler(async () => {
    const session = await requireApiSession();
    return getDashboardData(session.workspace.id);
  });
}
