/**
 * SocialPilot AI background worker.
 *
 * Runs two complementary execution paths:
 *   1. BullMQ worker (primary, requires REDIS_URL)
 *   2. Database sweep every few seconds (always on — retries, schedules,
 *      stale job recovery). This means publishing keeps working even if Redis
 *      is temporarily unavailable, and guarantees a single code path for the
 *      retry policy.
 *
 * Claiming is atomic, so both paths can overlap safely without duplicates.
 */

import "dotenv/config";
import { Worker } from "bullmq";
import { env } from "@/lib/env";
import { createWorkerConnection, PUBLISH_QUEUE } from "@/lib/queue";
import {
  processJob,
  recordHeartbeat,
  runSweep,
} from "@/lib/publishing/runner";
import { getAiRuntimeInfo } from "@/lib/ai/providers";

const queueMode: "bullmq" | "database" = env.redisUrl ? "bullmq" : "database";

let shuttingDown = false;
let sweeping = false;
let sweepTimer: NodeJS.Timeout | null = null;
let bullWorker: Worker | null = null;

async function sweep(reason: string) {
  if (sweeping || shuttingDown) return;
  sweeping = true;
  const started = Date.now();
  try {
    const result = await runSweep({
      queueMode,
      processJobs: true,
    });
    if (
      result.dispatched ||
      result.processed ||
      result.recovered ||
      reason === "startup"
    ) {
      console.log(
        `[worker] sweep(${reason}) ${Date.now() - started}ms · ` +
          `dispatched=${result.dispatched} processed=${result.processed} ` +
          `published=${result.published} retried=${result.retried} failed=${result.failed} ` +
          `recovered=${result.recovered}`,
      );
    }
  } catch (error) {
    console.error("[worker] sweep failed:", error);
  } finally {
    sweeping = false;
  }
}

async function start() {
  const ai = getAiRuntimeInfo();
  console.log("──────────────────────────────────────────────");
  console.log("  SocialPilot AI worker starting");
  console.log(`  queue mode : ${queueMode}${env.redisUrl ? "" : " (no REDIS_URL)"}`);
  console.log(`  ai         : ${ai.label}`);
  console.log(`  poll       : every ${env.workerPollMs}ms`);
  console.log("──────────────────────────────────────────────");

  await recordHeartbeat(queueMode).catch((error) => {
    console.warn("[worker] heartbeat failed:", error);
  });
  await sweep("startup");

  sweepTimer = setInterval(() => {
    void sweep("interval");
  }, env.workerPollMs);

  if (env.redisUrl) {
    const connection = createWorkerConnection();
    if (connection) {
      bullWorker = new Worker(
        PUBLISH_QUEUE,
        async (job) => {
          const jobId = (job.data as { jobId?: string } | undefined)?.jobId;
          if (!jobId) return;
          const outcome = await processJob(jobId);
          if (outcome.status !== "skipped") {
            console.log(
              `[worker] bullmq job ${jobId} → ${outcome.status}`,
            );
          }
        },
        {
          connection,
          concurrency: env.workerConcurrency,
          lockDuration: 120_000,
        },
      );

      bullWorker.on("ready", () => {
        console.log("[worker] BullMQ consumer ready");
      });
      bullWorker.on("error", (error) => {
        console.warn("[worker] BullMQ connection error:", error.message);
      });
      bullWorker.on("failed", (job, error) => {
        console.warn(
          `[worker] BullMQ job ${job?.id ?? "unknown"} failed: ${error.message}`,
        );
      });
    }
  }

  console.log("[worker] ready — waiting for publish jobs");
}

async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[worker] received ${signal}, shutting down…`);
  if (sweepTimer) clearInterval(sweepTimer);
  try {
    if (bullWorker) await bullWorker.close();
  } catch {
    /* noop */
  }
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("unhandledRejection", (reason) => {
  console.error("[worker] unhandled rejection:", reason);
});

start().catch((error) => {
  console.error("[worker] fatal startup error:", error);
  process.exit(1);
});
