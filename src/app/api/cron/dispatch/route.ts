import { NextRequest } from "next/server";
import { env } from "@/lib/env";
import { runSweep } from "@/lib/publishing/runner";
import { apiHandler, ApiError } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Optional serverless cron entry point (Vercel Cron / Render Cron / GitHub
 * Actions). The long-running worker uses the same sweep internally.
 * Protected by CRON_SECRET so it can never be triggered anonymously.
 */
export async function POST(request: NextRequest) {
  return apiHandler(async () => {
    if (!env.cronSecret) {
      throw new ApiError("Cron endpoint is disabled.", 404, "CRON_DISABLED");
    }
    const provided =
      request.headers.get("x-cron-secret") ??
      request.nextUrl.searchParams.get("secret") ??
      "";
    if (provided !== env.cronSecret) {
      throw new ApiError("Invalid cron secret.", 401, "UNAUTHORIZED");
    }

    const result = await runSweep({ processJobs: true });
    return { ...result, ranAt: new Date().toISOString() };
  });
}

export async function GET() {
  return apiHandler(async () => {
    throw new ApiError(
      "Use POST with the x-cron-secret header.",
      405,
      "METHOD_NOT_ALLOWED",
    );
  });
}
