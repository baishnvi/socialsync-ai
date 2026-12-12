/**
 * Durable publishing runner.
 *
 * Executed by the BullMQ worker and by the periodic database sweep. All state
 * changes are guarded by conditional updates, so the BullMQ path and the DB
 * fallback path can run side by side without double publishing.
 *
 * Reliability features
 *  • Atomic job claiming (updateMany where status = QUEUED)
 *  • Explicit approval guard before any provider call
 *  • Exponential backoff retries with attempt logs
 *  • Idempotency key per post+platform, persisted and provider-side
 *  • Stale PROCESSING recovery after worker crashes
 */

import { Prisma, type PostStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  nextRetryDelay,
  derivePostStatus,
  type JobStatusValue,
  type PostStatusValue,
} from "@/lib/domain/post-machine";
import { enqueuePublishJob } from "@/lib/queue";
import {
  PublishingError,
  publishToPlatform,
} from "@/lib/publishing/provider";
import { env } from "@/lib/env";
import { sleep } from "@/lib/utils";

export const STALE_PROCESSING_MS = 5 * 60 * 1000;

type LogLevel = "info" | "warn" | "error" | "success";

async function addLog(
  jobId: string,
  attempt: number,
  level: LogLevel,
  message: string,
  detail?: Record<string, unknown>,
) {
  await prisma.jobLog.create({
    data: {
      jobId,
      attempt,
      level,
      message,
      detail: detail ? (detail as Prisma.InputJsonValue) : undefined,
    },
  });
}

export async function addEvent(input: {
  postId: string;
  action:
    | "SUBMITTED"
    | "APPROVED"
    | "REJECTED"
    | "EDITED"
    | "RESUBMITTED"
    | "SCHEDULED"
    | "PUBLISHING_STARTED"
    | "PUBLISHED"
    | "RETRY_REQUESTED"
    | "CANCELLED"
    | "REGENERATED";
  actorId?: string | null;
  actorName?: string;
  note?: string;
  metadata?: Record<string, unknown>;
}) {
  await prisma.approvalEvent.create({
    data: {
      postId: input.postId,
      action: input.action,
      actorId: input.actorId ?? null,
      actorName: input.actorName ?? "System",
      note: input.note,
      metadata: input.metadata
        ? (input.metadata as Prisma.InputJsonValue)
        : undefined,
    },
  });
}

export async function recordHeartbeat(queueMode: "bullmq" | "database") {
  const workerId = `${process.env.HOSTNAME ?? "local"}-${process.pid}`;
  await prisma.systemHeartbeat.upsert({
    where: { id: "singleton" },
    create: {
      id: "singleton",
      workerAt: new Date(),
      sweepAt: new Date(),
      workerId,
      queueMode,
    },
    update: {
      workerAt: new Date(),
      sweepAt: new Date(),
      workerId,
      queueMode,
    },
  });
}

/** Rebuilds the post status from its jobs after any job-level change. */
export async function recomputePostState(postId: string): Promise<void> {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: {
      jobs: {
        select: {
          status: true,
          lastError: true,
          providerRef: true,
          platform: true,
          updatedAt: true,
        },
      },
    },
  });
  if (!post) return;
  if (
    ["DRAFT", "PENDING_APPROVAL", "REJECTED", "CANCELLED"].includes(post.status)
  ) {
    return;
  }

  const derived = derivePostStatus(
    post.jobs.map((job) => ({ status: job.status as JobStatusValue })),
  );
  if (!derived) return;

  const latestFailure = post.jobs
    .filter((job) => job.status === "FAILED" && job.lastError)
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0];

  const shouldSetPublishedAt =
    derived === "PUBLISHED" && !post.publishedAt;

  if (derived === post.status && !shouldSetPublishedAt) {
    return;
  }

  await prisma.post.update({
    where: { id: postId },
    data: {
      status: derived as PostStatus,
      lastError: latestFailure?.lastError ?? null,
      ...(shouldSetPublishedAt ? { publishedAt: new Date() } : {}),
    },
  });

  if (derived === "PUBLISHED" && post.status !== "PUBLISHED") {
    await addEvent({
      postId,
      action: "PUBLISHED",
      actorName: "System",
      note: "All platform jobs completed successfully.",
      metadata: {
        platforms: post.jobs.map((job) => ({
          platform: job.platform,
          providerRef: job.providerRef,
        })),
      },
    });
  }
}

export type ProcessOutcome =
  | { status: "published"; jobId: string }
  | { status: "retry"; jobId: string; retryInMs: number }
  | { status: "failed"; jobId: string; error: string }
  | { status: "skipped"; jobId: string; reason: string };

/**
 * Claims and processes a single publish job. Safe to call concurrently from
 * multiple workers: only the transaction that flips the status wins.
 */
export async function processJob(jobId: string): Promise<ProcessOutcome> {
  const job = await prisma.publishJob.findUnique({
    where: { id: jobId },
    include: { post: true },
  });

  if (!job) return { status: "skipped", jobId, reason: "not_found" };
  if (job.status === "PUBLISHED") {
    return { status: "skipped", jobId, reason: "already_published" };
  }
  if (job.status === "CANCELLED") {
    return { status: "skipped", jobId, reason: "cancelled" };
  }
  if (job.post.status === "CANCELLED") {
    await prisma.publishJob.updateMany({
      where: { id: jobId, status: { in: ["QUEUED", "SCHEDULED"] } },
      data: { status: "CANCELLED", finishedAt: new Date() },
    });
    return { status: "skipped", jobId, reason: "post_cancelled" };
  }

  // Hard guard: never publish without explicit approval.
  if (!job.post.approvedAt) {
    await prisma.publishJob.updateMany({
      where: { id: jobId, status: { in: ["QUEUED", "SCHEDULED"] } },
      data: {
        status: "FAILED",
        lastError: "Publishing blocked: the post has no recorded approval.",
        lastErrorCode: "APPROVAL_REQUIRED",
        finishedAt: new Date(),
      },
    });
    await addLog(jobId, job.attempts, "error", "Publishing blocked — post is not approved.");
    await recomputePostState(job.postId);
    return {
      status: "failed",
      jobId,
      error: "Post is not approved",
    };
  }

  // Atomic claim. SCHEDULED jobs become claimable once due, so a BullMQ
  // delayed job arriving slightly before the sweep can still be processed.
  const now = new Date();
  const claim = await prisma.publishJob.updateMany({
    where: {
      id: jobId,
      OR: [
        { status: "QUEUED" },
        { status: "SCHEDULED", scheduledFor: { lte: now } },
      ],
    },
    data: {
      status: "PROCESSING",
      attempts: { increment: 1 },
      startedAt: job.startedAt ?? now,
      processingAt: now,
      lastError: null,
      lastErrorCode: null,
    },
  });

  if (claim.count === 0) {
    return { status: "skipped", jobId, reason: "claimed_by_another_worker" };
  }

  const fresh = await prisma.publishJob.findUnique({
    where: { id: jobId },
    include: { post: true },
  });
  if (!fresh) return { status: "skipped", jobId, reason: "not_found" };

  await addLog(
    jobId,
    fresh.attempts,
    "info",
    `Attempt ${fresh.attempts}/${fresh.maxAttempts} started on ${fresh.platform}`,
    { provider: fresh.provider, simulateFailure: fresh.simulateFailure },
  );

  if (fresh.attempts === 1) {
    await addEvent({
      postId: fresh.postId,
      action: "PUBLISHING_STARTED",
      actorName: "System",
      note: `Publishing to ${fresh.platform.toLowerCase()} started.`,
      metadata: { platform: fresh.platform, attempt: fresh.attempts },
    });
  }

  try {
    const result = await publishToPlatform({
      jobId: fresh.id,
      postId: fresh.postId,
      platform: fresh.platform,
      idempotencyKey: fresh.idempotencyKey,
      caption: fresh.post.caption,
      hashtags: fresh.post.hashtags,
      cta: fresh.post.cta,
      simulateFailure: fresh.simulateFailure,
    });

    await prisma.$transaction([
      prisma.publishJob.update({
        where: { id: fresh.id },
        data: {
          status: "PUBLISHED",
          providerRef: result.providerRef,
          providerUrl: result.providerUrl,
          finishedAt: new Date(),
          processingAt: null,
          nextRetryAt: null,
          lastError: null,
          lastErrorCode: null,
        },
      }),
      prisma.jobLog.create({
        data: {
          jobId: fresh.id,
          attempt: fresh.attempts,
          level: "success",
          message: result.deduplicated
            ? `Idempotent replay — provider returned existing reference ${result.providerRef}`
            : `Published successfully · ${result.providerRef}`,
          detail: {
            providerRef: result.providerRef,
            providerUrl: result.providerUrl,
            deduplicated: result.deduplicated,
          },
        },
      }),
    ]);

    await recomputePostState(fresh.postId);
    return { status: "published", jobId };
  } catch (error) {
    const publishingError =
      error instanceof PublishingError
        ? error
        : new PublishingError(
            error instanceof Error ? error.message : "Unknown publishing error",
            "PROVIDER_ERROR",
            true,
          );

    const canRetry =
      fresh.attempts < fresh.maxAttempts && publishingError.retryable;
    const retryDelay = canRetry ? nextRetryDelay(fresh.attempts) : 0;

    await prisma.$transaction([
      prisma.publishJob.update({
        where: { id: fresh.id },
        data: {
          status: canRetry ? "QUEUED" : "FAILED",
          lastError: publishingError.message,
          lastErrorCode: publishingError.code,
          nextRetryAt: canRetry ? new Date(Date.now() + retryDelay) : null,
          processingAt: null,
          finishedAt: canRetry ? null : new Date(),
        },
      }),
      prisma.jobLog.create({
        data: {
          jobId: fresh.id,
          attempt: fresh.attempts,
          level: "error",
          message: canRetry
            ? `${publishingError.message} Retrying in ${Math.round(retryDelay / 1000)}s (attempt ${fresh.attempts + 1}/${fresh.maxAttempts}).`
            : `Publishing failed after ${fresh.attempts} attempt${fresh.attempts === 1 ? "" : "s"}: ${publishingError.message}`,
          detail: {
            code: publishingError.code,
            retryInMs: retryDelay || null,
          },
        },
      }),
    ]);

    if (canRetry) {
      await enqueuePublishJob({
        jobId: fresh.id,
        idempotencyKey: fresh.idempotencyKey,
        retryGeneration: fresh.retryGeneration,
        delayMs: retryDelay,
      });
    }

    await recomputePostState(fresh.postId);
    return canRetry
      ? { status: "retry", jobId, retryInMs: retryDelay }
      : { status: "failed", jobId, error: publishingError.message };
  }
}

/** Moves approved posts whose scheduled time has arrived into the queue. */
export async function dispatchDueSchedules(): Promise<number> {
  const duePosts = await prisma.post.findMany({
    where: {
      status: "SCHEDULED",
      scheduledFor: { lte: new Date() },
      approvedAt: { not: null },
    },
    select: { id: true, scheduledFor: true },
    take: 25,
  });

  let dispatched = 0;
  for (const post of duePosts) {
    const claimedPost = await prisma.post.updateMany({
      where: { id: post.id, status: "SCHEDULED" },
      data: { status: "QUEUED" },
    });
    if (claimedPost.count === 0) continue;

    const jobs = await prisma.publishJob.findMany({
      where: { postId: post.id, status: "SCHEDULED" },
    });
    await prisma.publishJob.updateMany({
      where: { postId: post.id, status: "SCHEDULED" },
      data: { status: "QUEUED", nextRetryAt: null },
    });

    for (const job of jobs) {
      await addLog(
        job.id,
        job.attempts,
        "info",
        "Scheduled publish time reached — job queued.",
      );
      await enqueuePublishJob({
        jobId: job.id,
        idempotencyKey: job.idempotencyKey,
        retryGeneration: job.retryGeneration,
        delayMs: 0,
      });
    }

    await addEvent({
      postId: post.id,
      action: "PUBLISHING_STARTED",
      actorName: "Scheduler",
      note: "Scheduled publish time reached.",
      metadata: { scheduledFor: post.scheduledFor?.toISOString() },
    });
    dispatched += 1;
  }
  return dispatched;
}

/**
 * Recovers jobs stuck in PROCESSING after a worker crash. Idempotency keys
 * make the replay safe even if the provider call had actually succeeded.
 */
export async function recoverStaleJobs(): Promise<number> {
  const cutoff = new Date(Date.now() - STALE_PROCESSING_MS);
  const stale = await prisma.publishJob.findMany({
    where: { status: "PROCESSING", processingAt: { lt: cutoff } },
    select: { id: true, postId: true },
    take: 20,
  });

  let recovered = 0;
  for (const job of stale) {
    const result = await prisma.publishJob.updateMany({
      where: { id: job.id, status: "PROCESSING", processingAt: { lt: cutoff } },
      data: {
        status: "QUEUED",
        processingAt: null,
        nextRetryAt: null,
        lastError: "Recovered after a stalled worker — replaying idempotently.",
        lastErrorCode: "WORKER_RECOVERY",
      },
    });
    if (result.count > 0) {
      recovered += 1;
      await addLog(
        job.id,
        0,
        "warn",
        "Stale processing job recovered and requeued.",
      );
      await recomputePostState(job.postId);
    }
  }
  return recovered;
}

/** One full scheduler sweep. Used by the worker interval and cron endpoint. */
export async function runSweep(options?: {
  processJobs?: boolean;
  queueMode?: "bullmq" | "database";
}): Promise<{
  dispatched: number;
  processed: number;
  recovered: number;
  published: number;
  retried: number;
  failed: number;
}> {
  const queueMode = options?.queueMode ?? (env.redisUrl ? "bullmq" : "database");
  const recovered = await recoverStaleJobs();
  const dispatched = await dispatchDueSchedules();

  let published = 0;
  let retried = 0;
  let failed = 0;
  let processed = 0;

  if (options?.processJobs !== false) {
    const dueJobs = await prisma.publishJob.findMany({
      where: {
        status: "QUEUED",
        OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: new Date() } }],
        post: { status: { notIn: ["CANCELLED", "PUBLISHED"] } },
      },
      select: { id: true },
      orderBy: { createdAt: "asc" },
      take: 10,
    });

    for (const job of dueJobs) {
      const outcome = await processJob(job.id);
      if (outcome.status === "published") {
        published += 1;
        processed += 1;
      } else if (outcome.status === "retry") {
        retried += 1;
        processed += 1;
      } else if (outcome.status === "failed") {
        failed += 1;
        processed += 1;
      }
    }
  }

  await recordHeartbeat(queueMode);

  return { dispatched, processed, recovered, published, retried, failed };
}

/** Manual retry of one failed job, with a fresh attempt budget. */
export async function requeueJob(jobId: string): Promise<void> {
  const job = await prisma.publishJob.findUnique({
    where: { id: jobId },
    include: { post: true },
  });
  if (!job) throw new Error("Job not found");
  if (job.status !== "FAILED") {
    throw new Error("Only failed jobs can be retried");
  }
  if (!job.post.approvedAt) {
    throw new Error("Post approval is missing — re-approve before retrying");
  }

  await prisma.publishJob.update({
    where: { id: job.id },
    data: {
      status: "QUEUED",
      attempts: 0,
      retryGeneration: { increment: 1 },
      nextRetryAt: null,
      processingAt: null,
      finishedAt: null,
      lastError: null,
      lastErrorCode: null,
      startedAt: null,
    },
  });
  await prisma.post.update({
    where: { id: job.postId },
    data: { status: "QUEUED", lastError: null },
  });
  await addLog(job.id, 0, "info", "Manual retry requested — attempt budget reset.");
  await addEvent({
    postId: job.postId,
    action: "RETRY_REQUESTED",
    actorName: "Workspace member",
    note: `Manual retry requested for ${job.platform.toLowerCase()}.`,
    metadata: { platform: job.platform, jobId: job.id },
  });

  await enqueuePublishJob({
    jobId: job.id,
    idempotencyKey: job.idempotencyKey,
    retryGeneration: job.retryGeneration + 1,
    delayMs: 0,
  });
}

/** Requeues every failed platform job on a post. */
export async function requeuePostFailures(postId: string): Promise<number> {
  const jobs = await prisma.publishJob.findMany({
    where: { postId, status: "FAILED" },
  });
  let requeued = 0;
  for (const job of jobs) {
    try {
      await requeueJob(job.id);
      requeued += 1;
    } catch (error) {
      console.warn("[publishing] could not requeue job", job.id, error);
    }
  }
  return requeued;
}

/** Cancels any jobs that have not started yet. */
export async function cancelPendingJobs(postId: string): Promise<number> {
  const result = await prisma.publishJob.updateMany({
    where: { postId, status: { in: ["SCHEDULED", "QUEUED"] } },
    data: {
      status: "CANCELLED",
      finishedAt: new Date(),
      nextRetryAt: null,
      processingAt: null,
    },
  });
  return result.count;
}

/** Small helper for the worker loop. */
export async function workerSleep(ms: number) {
  await sleep(ms);
}

export type { PostStatusValue };
