import { NextRequest } from "next/server";
import { apiHandler, requireApiSession } from "@/lib/api";
import { listJobsQuerySchema } from "@/lib/validation";
import { listJobs } from "@/lib/job-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return apiHandler(async () => {
    const session = await requireApiSession();
    const query = Object.fromEntries(request.nextUrl.searchParams.entries());
    const parsed = listJobsQuerySchema.parse(query);
    return listJobs(session.workspace.id, parsed);
  });
}
