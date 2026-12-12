import { apiHandler } from "@/lib/api";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return apiHandler(async () => {
    const session = await getSession();
    if (!session) return { user: null, workspace: null };
    return { user: session.user, workspace: session.workspace };
  });
}
