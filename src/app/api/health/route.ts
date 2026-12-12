import { prisma } from "@/lib/prisma";
import { getQueueHealth } from "@/lib/queue";
import { getAiRuntimeInfo } from "@/lib/ai/providers";
import { getPublishingProviderInfo } from "@/lib/publishing/provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();
  let databaseOk = false;
  let databaseLatencyMs: number | null = null;
  let heartbeat = null;

  try {
    const dbStart = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    databaseLatencyMs = Date.now() - dbStart;
    databaseOk = true;
    heartbeat = await prisma.systemHeartbeat.findUnique({
      where: { id: "singleton" },
    });
  } catch (error) {
    console.error("[health] database check failed", error);
  }

  const queue = await getQueueHealth();
  const workerOnline = Boolean(
    heartbeat?.workerAt &&
      Date.now() - heartbeat.workerAt.getTime() < 90_000,
  );

  const healthy = databaseOk && (workerOnline || !queue.configured);

  return Response.json(
    {
      status: healthy ? "ok" : "degraded",
      service: "socialpilot-ai",
      version: "1.0.0",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      responseTimeMs: Date.now() - startedAt,
      checks: {
        database: {
          status: databaseOk ? "ok" : "error",
          latencyMs: databaseLatencyMs,
        },
        redis: {
          status: queue.connected ? "ok" : queue.configured ? "error" : "not_configured",
          mode: queue.configured ? "bullmq" : "database-scheduler",
          counts: queue.counts,
          error: queue.error ?? null,
        },
        worker: {
          status: workerOnline ? "ok" : "stale",
          lastSeen: heartbeat?.workerAt ?? null,
          queueMode: heartbeat?.queueMode ?? null,
        },
      },
      ai: getAiRuntimeInfo(),
      publishing: getPublishingProviderInfo(),
    },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
