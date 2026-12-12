import { Queue } from "bullmq";
import IORedis from "ioredis";
import { env } from "@/lib/env";

export const PUBLISH_QUEUE = "socialpilot-publish";

type BullConnection = NonNullable<
  ConstructorParameters<typeof Queue>[1]
>["connection"];

let queue: Queue | null = null;
let connection: IORedis | null = null;
let warned = false;

export function isQueueConfigured(): boolean {
  return Boolean(env.redisUrl);
}

function getConnection(): IORedis | null {
  if (!env.redisUrl) return null;
  if (connection) return connection;

  connection = new IORedis(env.redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,
    connectTimeout: 3_000,
    retryStrategy: (times) => Math.min(times * 250, 3_000),
  });
  connection.on("error", (error) => {
    if (!warned) {
      warned = true;
      console.warn(
        `[queue] Redis unavailable (${error.message}). ` +
          "Falling back to the database-driven scheduler — jobs still run with retries.",
      );
    }
  });
  connection.on("ready", () => {
    warned = false;
  });
  return connection;
}

/** Lazily creates the BullMQ queue (null when Redis is not configured). */
export function getQueue(): Queue | null {
  if (!env.redisUrl) return null;
  if (queue) return queue;
  const conn = getConnection();
  if (!conn) return null;

  queue = new Queue(PUBLISH_QUEUE, {
    connection: conn as unknown as BullConnection,
    defaultJobOptions: {
      attempts: 1, // retries are owned by our DB-backed policy for visibility
      removeOnComplete: { count: 500 },
      removeOnFail: { count: 500 },
    },
  });
  return queue;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Queue operation timed out")),
      ms,
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Adds a publish job to BullMQ. Returns the Bull job id, or null when Redis is
 * unavailable — in which case the DB scheduler picks the job up on its next
 * sweep. Never throws, so publishing can't be blocked by queue downtime.
 */
export async function enqueuePublishJob(input: {
  jobId: string;
  idempotencyKey: string;
  retryGeneration?: number;
  delayMs?: number;
}): Promise<string | null> {
  const q = getQueue();
  if (!q) return null;
  try {
    const bullJobId = `${input.idempotencyKey}:g${input.retryGeneration ?? 0}`;
    const added = await withTimeout(
      q.add(
        "publish",
        { jobId: input.jobId },
        {
          jobId: bullJobId,
          delay: Math.max(0, input.delayMs ?? 0),
        },
      ),
      3_000,
    );
    return added.id ?? bullJobId;
  } catch (error) {
    if (!warned) {
      warned = true;
      console.warn(
        `[queue] Could not enqueue job (${error instanceof Error ? error.message : "unknown"}). ` +
          "The database scheduler will process it.",
      );
    }
    return null;
  }
}

export async function getQueueHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  counts: Record<string, number>;
  error?: string;
}> {
  if (!env.redisUrl) {
    return {
      configured: false,
      connected: false,
      counts: {},
      error: "REDIS_URL not set — database scheduler mode",
    };
  }
  const q = getQueue();
  if (!q) {
    return { configured: true, connected: false, counts: {}, error: "Queue unavailable" };
  }
  try {
    const counts = await withTimeout(q.getJobCounts(), 1_500);
    return { configured: true, connected: true, counts };
  } catch (error) {
    return {
      configured: true,
      connected: false,
      counts: {},
      error: error instanceof Error ? error.message : "Redis unreachable",
    };
  }
}

/** Worker-only Redis connection (BullMQ requires maxRetriesPerRequest: null). */
export function createWorkerConnection(): IORedis | null {
  if (!env.redisUrl) return null;
  const conn = new IORedis(env.redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    connectTimeout: 4_000,
    retryStrategy: (times) => Math.min(times * 300, 5_000),
  });
  conn.on("error", () => {
    /* logged by the worker heartbeat */
  });
  return conn;
}
