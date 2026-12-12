/**
 * Pure post/job state machine.
 *
 * Kept dependency-free so it can be unit-tested and reused by both the API
 * layer and the background worker. Publishing is only ever allowed after an
 * explicit human approval (enforced by the service layer + worker guard).
 */

export const POST_STATUSES = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "REJECTED",
  "SCHEDULED",
  "QUEUED",
  "PROCESSING",
  "PUBLISHED",
  "PARTIALLY_PUBLISHED",
  "FAILED",
  "CANCELLED",
] as const;

export type PostStatusValue = (typeof POST_STATUSES)[number];

export const JOB_STATUSES = [
  "SCHEDULED",
  "QUEUED",
  "PROCESSING",
  "PUBLISHED",
  "FAILED",
  "CANCELLED",
] as const;

export type JobStatusValue = (typeof JOB_STATUSES)[number];

export const POST_TRANSITIONS: Record<PostStatusValue, PostStatusValue[]> = {
  DRAFT: ["PENDING_APPROVAL", "CANCELLED"],
  PENDING_APPROVAL: ["APPROVED", "REJECTED", "DRAFT", "CANCELLED"],
  APPROVED: ["SCHEDULED", "QUEUED", "REJECTED", "CANCELLED"],
  REJECTED: ["PENDING_APPROVAL", "DRAFT", "CANCELLED"],
  SCHEDULED: ["QUEUED", "PENDING_APPROVAL", "REJECTED", "CANCELLED", "DRAFT"],
  QUEUED: ["PROCESSING", "FAILED", "CANCELLED", "REJECTED", "DRAFT"],
  PROCESSING: ["PUBLISHED", "PARTIALLY_PUBLISHED", "FAILED", "QUEUED"],
  PUBLISHED: [],
  PARTIALLY_PUBLISHED: ["QUEUED", "FAILED", "CANCELLED"],
  FAILED: ["QUEUED", "CANCELLED"],
  CANCELLED: [],
};

export function canTransition(
  from: PostStatusValue,
  to: PostStatusValue,
): boolean {
  return POST_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertTransition(
  from: PostStatusValue,
  to: PostStatusValue,
): void {
  if (!canTransition(from, to)) {
    throw new Error(`Illegal post transition: ${from} → ${to}`);
  }
}

/** Publishing requires a recorded approval actor + timestamp. */
export function isPublishingUnlocked(post: {
  approvedAt: Date | string | null;
}): boolean {
  return Boolean(post.approvedAt);
}

/**
 * Derives the aggregate post status from its platform jobs.
 * Returns null when there is nothing meaningful to derive.
 */
export function derivePostStatus(
  jobs: { status: JobStatusValue }[],
): PostStatusValue | null {
  if (jobs.length === 0) return null;
  const active = jobs.filter((job) => job.status !== "CANCELLED");
  if (active.length === 0) return "CANCELLED";

  const statuses = active.map((job) => job.status);
  const count = (s: JobStatusValue) => statuses.filter((x) => x === s).length;

  if (count("PUBLISHED") === active.length) return "PUBLISHED";
  if (count("PROCESSING") > 0) return "PROCESSING";
  if (count("QUEUED") > 0) return "QUEUED";
  if (count("SCHEDULED") > 0) return "SCHEDULED";
  if (count("PUBLISHED") > 0 && count("FAILED") > 0) return "PARTIALLY_PUBLISHED";
  if (count("PUBLISHED") > 0) return "PARTIALLY_PUBLISHED";
  return "FAILED";
}

/**
 * Exponential backoff with jitter: 5s → 15s → 45s → 2m (capped).
 * Attempt is 1-based. `random` is injectable for deterministic tests.
 */
export function nextRetryDelay(
  attempt: number,
  baseMs = 5_000,
  maxMs = 120_000,
  jitter = 0.2,
  random: () => number = Math.random,
): number {
  const safeAttempt = Math.max(1, attempt);
  const exponential = baseMs * Math.pow(3, safeAttempt - 1);
  const capped = Math.min(exponential, maxMs);
  const delta = capped * jitter;
  const jittered = capped - delta + random() * delta * 2;
  return Math.max(1_000, Math.round(jittered));
}

/** Statuses that may still be edited without losing an approval. */
export function isEditableStatus(status: PostStatusValue): boolean {
  return [
    "DRAFT",
    "PENDING_APPROVAL",
    "REJECTED",
    "APPROVED",
    "SCHEDULED",
    "QUEUED",
  ].includes(status);
}

/** Editing content invalidates a live approval. */
export function editRequiresReapproval(status: PostStatusValue): boolean {
  return ["APPROVED", "SCHEDULED", "QUEUED"].includes(status);
}

export function canRejectStatus(status: PostStatusValue): boolean {
  return ["PENDING_APPROVAL", "APPROVED", "SCHEDULED", "QUEUED", "FAILED", "PARTIALLY_PUBLISHED"].includes(
    status,
  );
}

export function canCancelStatus(status: PostStatusValue): boolean {
  return [
    "DRAFT",
    "PENDING_APPROVAL",
    "APPROVED",
    "SCHEDULED",
    "QUEUED",
    "FAILED",
    "PARTIALLY_PUBLISHED",
    "REJECTED",
  ].includes(status);
}
