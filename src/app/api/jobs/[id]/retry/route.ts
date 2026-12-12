import { NextRequest } from "next/server";
import { apiHandler, requireApiSession, ApiError } from "@/lib/api";
import { getJob } from "@/lib/job-service";
import { requeueJob } from "@/lib/publishing/runner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function POST(_request: NextRequest, { params }: Params) {
  return apiHandler(async () => {
    const session = await requireApiSession();
    const { id } = await params;
    await getJob(session.workspace.id, id); // ownership check

    try {
      await requeueJob(id);
    } catch (error) {
      throw new ApiError(
        error instanceof Error ? error.message : "Unable to retry this job.",
        409,
        "RETRY_FAILED",
      );
    }

    return getJob(session.workspace.id, id);
  });
}
