import { prisma } from "@/lib/prisma";
import { enqueuePublishJob } from "@/lib/queue";

/**
 * Enqueues every pending job for a post. Jobs that are still scheduled get a
 * BullMQ delay; the database scheduler is the backup path if Redis is down.
 */
export async function enqueueForPost(
  postId: string,
  options?: { delayMs?: number },
): Promise<number> {
  const jobs = await prisma.publishJob.findMany({
    where: { postId, status: { in: ["SCHEDULED", "QUEUED"] } },
    select: {
      id: true,
      idempotencyKey: true,
      retryGeneration: true,
      status: true,
      scheduledFor: true,
    },
  });

  let enqueued = 0;
  for (const job of jobs) {
    const delayMs =
      job.status === "SCHEDULED" && job.scheduledFor
        ? Math.max(0, job.scheduledFor.getTime() - Date.now())
        : Math.max(0, options?.delayMs ?? 0);

    const id = await enqueuePublishJob({
      jobId: job.id,
      idempotencyKey: job.idempotencyKey,
      retryGeneration: job.retryGeneration,
      delayMs,
    });
    if (id) enqueued += 1;
  }
  return enqueued;
}
