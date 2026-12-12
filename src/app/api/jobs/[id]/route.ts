import { NextRequest } from "next/server";
import { apiHandler, requireApiSession } from "@/lib/api";
import { getJob } from "@/lib/job-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  return apiHandler(async () => {
    const session = await requireApiSession();
    const { id } = await params;
    return getJob(session.workspace.id, id);
  });
}
