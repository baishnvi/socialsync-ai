/**
 * Post lifecycle service: drafting, editing, approval, scheduling, retrying
 * and cancellation. Every action is workspace-scoped and writes an audit event.
 */

import { Prisma, type Platform, type PostStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api";
import type { SessionContext } from "@/lib/auth";
import {
  normalizeHashtags,
  validateContent,
  type ComplianceReport,
} from "@/lib/compliance";
import { enqueueForPost } from "@/lib/publishing/actions";
import {
  canCancelStatus,
  canRejectStatus,
  editRequiresReapproval,
  isEditableStatus,
} from "@/lib/domain/post-machine";
import {
  addEvent,
  cancelPendingJobs,
  recomputePostState,
  requeuePostFailures,
} from "@/lib/publishing/runner";
import { getQueueHealth } from "@/lib/queue";
import { getPublishingProviderInfo } from "@/lib/publishing/provider";
import { getAiRuntimeInfo } from "@/lib/ai/providers";

export const postInclude = {
  createdBy: {
    select: { id: true, name: true, email: true, avatarColor: true },
  },
  approvedBy: {
    select: { id: true, name: true, email: true, avatarColor: true },
  },
  jobs: {
    orderBy: { createdAt: "asc" },
    include: { logs: { orderBy: { createdAt: "asc" } } },
  },
  events: { orderBy: { createdAt: "desc" } },
  versions: { orderBy: { version: "desc" } },
} satisfies Prisma.PostInclude;

export type PostWithRelations = Prisma.PostGetPayload<{
  include: typeof postInclude;
}>;

export type ContentInput = {
  title?: string;
  topic?: string;
  audience?: string;
  tone?: string;
  platforms?: Platform[];
  caption?: string;
  hashtags?: string[];
  cta?: string;
  imagePrompt?: string | null;
  tags?: string[];
};

export type CreatePostInput = ContentInput & {
  title: string;
  topic: string;
  audience: string;
  tone: string;
  platforms: Platform[];
  caption: string;
  hashtags: string[];
  cta: string;
  aiProvider?: string | null;
  aiModel?: string | null;
  generationMeta?: Record<string, unknown> | null;
  qualityScore?: number | null;
  qualityBreakdown?: Record<string, number> | null;
  saveAs?: "DRAFT" | "PENDING_APPROVAL";
};

function complianceFor(
  content: { caption: string; hashtags: string[]; cta: string },
  workspace: SessionContext["workspace"],
  platforms: Platform[],
): ComplianceReport {
  return validateContent(content, {
    bannedPhrases: workspace.bannedPhrases,
    platforms,
  });
}

function jsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function assertHighRiskFree(report: ComplianceReport) {
  const blocking = report.issues.filter((issue) => issue.severity === "high");
  if (blocking.length > 0) {
    throw new ApiError(
      "This content contains blocking compliance issues. Fix them before submitting for approval.",
      422,
      "COMPLIANCE_BLOCKED",
      { issues: blocking, score: report.score },
    );
  }
}

export async function createPost(
  session: SessionContext,
  input: CreatePostInput,
): Promise<PostWithRelations> {
  const platforms = (input.platforms.length ? input.platforms : ["INSTAGRAM"]) as Platform[];
  const hashtags = normalizeHashtags(input.hashtags ?? []);
  const report = complianceFor(
    { caption: input.caption, hashtags, cta: input.cta },
    session.workspace,
    platforms,
  );

  if (input.saveAs === "PENDING_APPROVAL") {
    assertHighRiskFree(report);
  }

  const post = await prisma.$transaction(async (tx) => {
    const created = await tx.post.create({
      data: {
        workspaceId: session.workspace.id,
        createdById: session.user.id,
        title: input.title,
        topic: input.topic,
        audience: input.audience,
        tone: input.tone,
        platforms,
        caption: input.caption,
        hashtags,
        cta: input.cta,
        imagePrompt: input.imagePrompt ?? null,
        tags: input.tags ?? [],
        status: input.saveAs === "PENDING_APPROVAL" ? "PENDING_APPROVAL" : "DRAFT",
        aiProvider: input.aiProvider ?? null,
        aiModel: input.aiModel ?? null,
        generationMeta: input.generationMeta
          ? jsonValue(input.generationMeta)
          : undefined,
        qualityScore: report.score,
        qualityBreakdown: jsonValue(report.breakdown),
        compliance: jsonValue(report),
        version: 1,
      },
      include: postInclude,
    });

    await tx.postVersion.create({
      data: {
        postId: created.id,
        version: 1,
        source: "AI_GENERATION",
        title: created.title,
        caption: created.caption,
        hashtags: created.hashtags,
        cta: created.cta,
        editorId: session.user.id,
        note: "Initial AI draft",
      },
    });

    if (input.saveAs === "PENDING_APPROVAL") {
      await tx.approvalEvent.create({
        data: {
          postId: created.id,
          actorId: session.user.id,
          actorName: session.user.name,
          action: "SUBMITTED",
          note: "Submitted for approval with the initial AI draft.",
        },
      });
    }

    return created;
  });

  return post;
}

async function getOwnedPost(workspaceId: string, postId: string) {
  const post = await prisma.post.findFirst({
    where: { id: postId, workspaceId },
    include: postInclude,
  });
  if (!post) {
    throw new ApiError("Post not found.", 404, "POST_NOT_FOUND");
  }
  return post;
}

export async function getPostDetail(
  workspaceId: string,
  postId: string,
): Promise<PostWithRelations> {
  return getOwnedPost(workspaceId, postId);
}

export async function updatePost(
  session: SessionContext,
  postId: string,
  input: ContentInput,
): Promise<PostWithRelations> {
  const post = await getOwnedPost(session.workspace.id, postId);

  if (post.status === "PUBLISHED") {
    throw new ApiError(
      "Published posts are immutable. Duplicate it to make changes.",
      409,
      "POST_PUBLISHED",
    );
  }
  if (post.status === "PROCESSING") {
    throw new ApiError(
      "This post is publishing right now. Wait for the jobs to finish before editing.",
      409,
      "POST_PROCESSING",
    );
  }
  if (post.status === "PARTIALLY_PUBLISHED") {
    throw new ApiError(
      "This post is partially published. Resolve the failed jobs or create a new post.",
      409,
      "POST_PARTIALLY_PUBLISHED",
    );
  }
  if (!isEditableStatus(post.status)) {
    throw new ApiError(
      "This post can no longer be edited in its current state.",
      409,
      "POST_LOCKED",
    );
  }

  const nextPlatforms = (input.platforms ?? post.platforms) as Platform[];
  if (nextPlatforms.length === 0) {
    throw new ApiError("Choose at least one platform.", 422, "NO_PLATFORM");
  }

  const nextCaption = input.caption ?? post.caption;
  const nextHashtags = normalizeHashtags(input.hashtags ?? post.hashtags);
  const nextCta = input.cta ?? post.cta;

  const contentChanged =
    nextCaption !== post.caption ||
    nextCta !== post.cta ||
    nextHashtags.join("|") !== post.hashtags.join("|") ||
    nextPlatforms.join("|") !== post.platforms.join("|");

  const report = complianceFor(
    { caption: nextCaption, hashtags: nextHashtags, cta: nextCta },
    session.workspace,
    nextPlatforms,
  );

  let invalidatedApproval = false;
  if (contentChanged && editRequiresReapproval(post.status)) {
    // A scheduled/queued post is safe to edit only while no job is processing.
    const processing = await prisma.publishJob.count({
      where: { postId, status: "PROCESSING" },
    });
    if (processing > 0) {
      throw new ApiError(
        "A platform is publishing right now. Try again in a few seconds.",
        409,
        "PUBLISHING_IN_PROGRESS",
      );
    }
    await cancelPendingJobs(postId);
    invalidatedApproval = true;
  }

  const nextVersion = post.version + 1;
  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.post.update({
      where: { id: postId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.topic !== undefined ? { topic: input.topic } : {}),
        ...(input.audience !== undefined ? { audience: input.audience } : {}),
        ...(input.tone !== undefined ? { tone: input.tone } : {}),
        ...(input.imagePrompt !== undefined
          ? { imagePrompt: input.imagePrompt }
          : {}),
        ...(input.tags !== undefined ? { tags: input.tags } : {}),
        platforms: nextPlatforms,
        caption: nextCaption,
        hashtags: nextHashtags,
        cta: nextCta,
        qualityScore: report.score,
        qualityBreakdown: jsonValue(report.breakdown),
        compliance: jsonValue(report),
        ...(contentChanged ? { version: nextVersion } : {}),
        ...(invalidatedApproval
          ? {
              status: "DRAFT" as PostStatus,
              approvedAt: null,
              approvedById: null,
              scheduledFor: null,
              publishedAt: null,
              lastError: null,
            }
          : {}),
      },
      include: postInclude,
    });

    if (contentChanged) {
      await tx.postVersion.create({
        data: {
          postId,
          version: nextVersion,
          source: "MANUAL_EDIT",
          title: result.title,
          caption: result.caption,
          hashtags: result.hashtags,
          cta: result.cta,
          editorId: session.user.id,
          note: input.caption !== undefined ? "Caption edited manually" : "Content updated",
        },
      });
    }

    await tx.approvalEvent.create({
      data: {
        postId,
        actorId: session.user.id,
        actorName: session.user.name,
        action: "EDITED",
        note: invalidatedApproval
          ? "Content edited — previous approval invalidated. Re-approval required."
          : "Content updated by the workspace member.",
        metadata: {
          version: contentChanged ? nextVersion : post.version,
          invalidatedApproval,
        },
      },
    });

    return result;
  });

  return updated;
}

export async function submitPost(
  session: SessionContext,
  postId: string,
  note?: string,
): Promise<PostWithRelations> {
  const post = await getOwnedPost(session.workspace.id, postId);
  if (!["DRAFT", "REJECTED"].includes(post.status)) {
    throw new ApiError(
      "Only drafts or rejected posts can be submitted for approval.",
      409,
      "INVALID_STATUS",
    );
  }

  const report = complianceFor(post, session.workspace, post.platforms);
  assertHighRiskFree(report);

  const updated = await prisma.post.update({
    where: { id: postId },
    data: {
      status: "PENDING_APPROVAL",
      compliance: jsonValue(report),
      qualityScore: report.score,
      qualityBreakdown: jsonValue(report.breakdown),
    },
    include: postInclude,
  });

  await addEvent({
    postId,
    action: post.status === "REJECTED" ? "RESUBMITTED" : "SUBMITTED",
    actorId: session.user.id,
    actorName: session.user.name,
    note: note ?? "Submitted for review.",
    metadata: { score: report.score },
  });

  return updated;
}

export async function approvePost(
  session: SessionContext,
  postId: string,
  input: {
    mode: "now" | "schedule";
    scheduledFor?: string;
    simulateFailure?: boolean;
    note?: string;
  },
): Promise<PostWithRelations> {
  const post = await getOwnedPost(session.workspace.id, postId);
  if (post.status !== "PENDING_APPROVAL") {
    throw new ApiError(
      "Only posts awaiting approval can be approved.",
      409,
      "INVALID_STATUS",
    );
  }

  const report = complianceFor(post, session.workspace, post.platforms);
  assertHighRiskFree(report);

  let scheduledFor: Date | null = null;
  if (input.mode === "schedule") {
    if (!input.scheduledFor) {
      throw new ApiError(
        "Choose a date and time to schedule this post.",
        422,
        "SCHEDULE_REQUIRED",
      );
    }
    scheduledFor = new Date(input.scheduledFor);
    if (Number.isNaN(scheduledFor.getTime())) {
      throw new ApiError("Invalid schedule date.", 422, "INVALID_SCHEDULE");
    }
    if (scheduledFor.getTime() < Date.now() + 30_000) {
      throw new ApiError(
        "Scheduled time must be at least 30 seconds in the future.",
        422,
        "SCHEDULE_IN_PAST",
      );
    }
    if (scheduledFor.getTime() > Date.now() + 365 * 24 * 60 * 60 * 1000) {
      throw new ApiError(
        "Scheduled time cannot be more than a year away.",
        422,
        "SCHEDULE_TOO_FAR",
      );
    }
  }

  const now = new Date();
  const targetStatus: PostStatus = input.mode === "schedule" ? "SCHEDULED" : "QUEUED";

  const updated = await prisma.$transaction(async (tx) => {
    const claimed = await tx.post.updateMany({
      where: { id: postId, workspaceId: session.workspace.id, status: "PENDING_APPROVAL" },
      data: {
        status: targetStatus,
        approvedAt: now,
        approvedById: session.user.id,
        scheduledFor,
        rejectedReason: null,
        lastError: null,
        compliance: jsonValue(report),
        qualityScore: report.score,
        qualityBreakdown: jsonValue(report.breakdown),
      },
    });
    if (claimed.count === 0) {
      throw new ApiError(
        "This post was already actioned by someone else.",
        409,
        "ALREADY_ACTIONED",
      );
    }

    for (const platform of post.platforms) {
      const idempotencyKey = `sp-${post.id}-${platform.toLowerCase()}`;
      const existing = await tx.publishJob.findUnique({
        where: { postId_platform: { postId: post.id, platform } },
      });
      if (existing) {
        // A platform that already published must never be published twice.
        if (existing.status === "PUBLISHED") continue;
        await tx.publishJob.update({
          where: { id: existing.id },
          data: {
            status: input.mode === "schedule" ? "SCHEDULED" : "QUEUED",
            scheduledFor,
            simulateFailure: input.simulateFailure ?? false,
            attempts: 0,
            retryGeneration: { increment: 1 },
            nextRetryAt: null,
            startedAt: null,
            processingAt: null,
            finishedAt: null,
            providerRef: null,
            providerUrl: null,
            lastError: null,
            lastErrorCode: null,
          },
        });
      } else {
        await tx.publishJob.create({
          data: {
            postId: post.id,
            platform,
            status: input.mode === "schedule" ? "SCHEDULED" : "QUEUED",
            scheduledFor,
            simulateFailure: input.simulateFailure ?? false,
            idempotencyKey,
            provider: "mock",
          },
        });
      }
    }

    // Any platform removed since the last approval should not publish.
    await tx.publishJob.updateMany({
      where: {
        postId: post.id,
        platform: { notIn: post.platforms },
        status: { in: ["SCHEDULED", "QUEUED"] },
      },
      data: { status: "CANCELLED", finishedAt: now },
    });

    await tx.approvalEvent.create({
      data: {
        postId,
        actorId: session.user.id,
        actorName: session.user.name,
        action: "APPROVED",
        note: input.note?.trim() || "Approved for publishing.",
        metadata: {
          mode: input.mode,
          scheduledFor: scheduledFor?.toISOString() ?? null,
          simulateFailure: Boolean(input.simulateFailure),
          platforms: post.platforms,
        },
      },
    });

    if (scheduledFor) {
      await tx.approvalEvent.create({
        data: {
          postId,
          actorId: session.user.id,
          actorName: session.user.name,
          action: "SCHEDULED",
          note: `Scheduled for ${scheduledFor.toISOString()}.`,
          metadata: { scheduledFor: scheduledFor.toISOString() },
        },
      });
    }

    return tx.post.findUniqueOrThrow({
      where: { id: postId },
      include: postInclude,
    });
  });

  await enqueueForPost(post.id, {
    delayMs: scheduledFor ? Math.max(0, scheduledFor.getTime() - Date.now()) : 0,
  });

  // If every platform was already published by a previous attempt, reflect
  // that immediately instead of leaving the post stuck in QUEUED.
  await recomputePostState(post.id);

  return updated;
}

export async function rejectPost(
  session: SessionContext,
  postId: string,
  reason: string,
): Promise<PostWithRelations> {
  const post = await getOwnedPost(session.workspace.id, postId);
  if (!canRejectStatus(post.status)) {
    throw new ApiError(
      "This post can no longer be rejected.",
      409,
      "INVALID_STATUS",
    );
  }
  if (post.status === "PROCESSING") {
    throw new ApiError(
      "A platform is publishing right now. Wait for it to finish.",
      409,
      "PUBLISHING_IN_PROGRESS",
    );
  }

  await cancelPendingJobs(postId);

  const updated = await prisma.post.update({
    where: { id: postId },
    data: {
      status: "REJECTED",
      rejectedReason: reason,
      approvedAt: null,
      approvedById: null,
      scheduledFor: null,
      lastError: null,
    },
    include: postInclude,
  });

  await addEvent({
    postId,
    action: "REJECTED",
    actorId: session.user.id,
    actorName: session.user.name,
    note: reason,
  });

  return updated;
}

export async function cancelPost(
  session: SessionContext,
  postId: string,
  reason?: string,
): Promise<PostWithRelations> {
  const post = await getOwnedPost(session.workspace.id, postId);
  if (!canCancelStatus(post.status)) {
    throw new ApiError(
      "This post cannot be cancelled at this stage.",
      409,
      "INVALID_STATUS",
    );
  }

  await cancelPendingJobs(postId);

  const updated = await prisma.post.update({
    where: { id: postId },
    data: {
      status: "CANCELLED",
      scheduledFor: null,
      lastError: null,
    },
    include: postInclude,
  });

  await addEvent({
    postId,
    action: "CANCELLED",
    actorId: session.user.id,
    actorName: session.user.name,
    note: reason?.trim() || "Post cancelled.",
  });

  return updated;
}

export async function retryPost(
  session: SessionContext,
  postId: string,
): Promise<PostWithRelations> {
  const post = await getOwnedPost(session.workspace.id, postId);
  if (!["FAILED", "PARTIALLY_PUBLISHED"].includes(post.status)) {
    throw new ApiError(
      "Only posts with failed jobs can be retried.",
      409,
      "INVALID_STATUS",
    );
  }

  const requeued = await requeuePostFailures(postId);
  if (requeued === 0) {
    throw new ApiError(
      "There are no failed jobs to retry on this post.",
      409,
      "NO_FAILED_JOBS",
    );
  }

  await prisma.post.update({
    where: { id: postId },
    data: { status: "QUEUED", lastError: null },
  });
  await recomputePostState(postId);

  return getOwnedPost(session.workspace.id, postId);
}

export async function deletePost(
  session: SessionContext,
  postId: string,
): Promise<void> {
  const post = await getOwnedPost(session.workspace.id, postId);
  if (!["DRAFT", "REJECTED", "CANCELLED"].includes(post.status)) {
    throw new ApiError(
      "Only drafts, rejected or cancelled posts can be deleted. Cancel the post first.",
      409,
      "INVALID_STATUS",
    );
  }
  await prisma.post.delete({ where: { id: postId } });
}

export async function applyGeneratedContent(
  session: SessionContext,
  postId: string,
  content: {
    title: string;
    caption: string;
    hashtags: string[];
    cta: string;
    imagePrompt: string;
  },
  meta: Record<string, unknown>,
  report: ComplianceReport,
  source: "AI_REGENERATE" | "AUTO_FIX",
): Promise<PostWithRelations> {
  const post = await getOwnedPost(session.workspace.id, postId);
  if (post.status === "PUBLISHED") {
    throw new ApiError("Published posts cannot be changed.", 409, "POST_PUBLISHED");
  }
  if (post.status === "PROCESSING") {
    throw new ApiError("Wait for the current publishing attempt to finish.", 409, "POST_PROCESSING");
  }

  let invalidatedApproval = false;
  if (editRequiresReapproval(post.status)) {
    await cancelPendingJobs(postId);
    invalidatedApproval = true;
  }

  const nextVersion = post.version + 1;
  const hashtags = normalizeHashtags(content.hashtags);

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.post.update({
      where: { id: postId },
      data: {
        title: content.title,
        caption: content.caption,
        hashtags,
        cta: content.cta,
        imagePrompt: content.imagePrompt,
        version: nextVersion,
        qualityScore: report.score,
        qualityBreakdown: jsonValue(report.breakdown),
        compliance: jsonValue(report),
        generationMeta: jsonValue(meta),
        ...(invalidatedApproval
          ? {
              status: "DRAFT" as PostStatus,
              approvedAt: null,
              approvedById: null,
              scheduledFor: null,
            }
          : {}),
      },
      include: postInclude,
    });

    await tx.postVersion.create({
      data: {
        postId,
        version: nextVersion,
        source,
        title: result.title,
        caption: result.caption,
        hashtags: result.hashtags,
        cta: result.cta,
        editorId: session.user.id,
        note:
          source === "AI_REGENERATE"
            ? "AI regeneration"
            : "Auto-fix applied to compliance issues",
      },
    });

    await tx.approvalEvent.create({
      data: {
        postId,
        actorId: session.user.id,
        actorName: session.user.name,
        action: source === "AI_REGENERATE" ? "REGENERATED" : "EDITED",
        note:
          source === "AI_REGENERATE"
            ? "Content regenerated with AI."
            : "Compliance auto-fix applied.",
        metadata: { invalidatedApproval, version: nextVersion },
      },
    });

    return result;
  });

  return updated;
}

// ─────────────────────────────────────────────────────────────
// Reads
// ─────────────────────────────────────────────────────────────

export type ListPostsQuery = {
  status?: PostStatus | "ALL";
  platform?: Platform | "ALL";
  q?: string;
  page?: number;
  pageSize?: number;
  sort?: "newest" | "oldest" | "scheduled";
};

export async function listPosts(workspaceId: string, query: ListPostsQuery) {
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, query.pageSize ?? 12));
  const where: Prisma.PostWhereInput = { workspaceId };

  if (query.status && query.status !== "ALL") {
    where.status = query.status;
  }
  if (query.platform && query.platform !== "ALL") {
    where.platforms = { has: query.platform };
  }
  if (query.q?.trim()) {
    const q = query.q.trim();
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { caption: { contains: q, mode: "insensitive" } },
      { topic: { contains: q, mode: "insensitive" } },
    ];
  }

  const orderBy: Prisma.PostOrderByWithRelationInput =
    query.sort === "oldest"
      ? { createdAt: "asc" }
      : query.sort === "scheduled"
        ? { scheduledFor: "asc" }
        : { updatedAt: "desc" };

  const [items, total, statusGroups] = await Promise.all([
    prisma.post.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        jobs: {
          select: {
            id: true,
            platform: true,
            status: true,
            attempts: true,
            lastError: true,
          },
        },
        createdBy: { select: { id: true, name: true, avatarColor: true } },
        approvedBy: { select: { id: true, name: true } },
        _count: { select: { versions: true } },
      },
    }),
    prisma.post.count({ where }),
    prisma.post.groupBy({
      by: ["status"],
      where: { workspaceId },
      _count: { _all: true },
    }),
  ]);

  const counts = Object.fromEntries(
    statusGroups.map((group) => [group.status, group._count._all]),
  ) as Record<string, number>;

  return {
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
    counts,
  };
}

export async function getDashboardData(workspaceId: string) {
  const now = new Date();
  const since = new Date(now.getTime() - 13 * 24 * 60 * 60 * 1000);
  since.setHours(0, 0, 0, 0);

  const [
    postGroups,
    jobGroups,
    recentPosts,
    upcoming,
    activity,
    volumePosts,
    jobsLast30d,
    attemptAggregate,
    heartbeat,
    queueHealth,
  ] = await Promise.all([
    prisma.post.groupBy({
      by: ["status"],
      where: { workspaceId },
      _count: { _all: true },
    }),
    prisma.publishJob.groupBy({
      by: ["status"],
      where: { post: { workspaceId } },
      _count: { _all: true },
    }),
    prisma.post.findMany({
      where: { workspaceId },
      orderBy: { updatedAt: "desc" },
      take: 6,
      select: {
        id: true,
        title: true,
        status: true,
        platforms: true,
        updatedAt: true,
        scheduledFor: true,
        qualityScore: true,
        caption: true,
      },
    }),
    prisma.post.findMany({
      where: {
        workspaceId,
        status: "SCHEDULED",
        scheduledFor: { gte: now },
      },
      orderBy: { scheduledFor: "asc" },
      take: 4,
      select: {
        id: true,
        title: true,
        scheduledFor: true,
        platforms: true,
        caption: true,
      },
    }),
    prisma.approvalEvent.findMany({
      where: { post: { workspaceId } },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        action: true,
        actorName: true,
        note: true,
        createdAt: true,
        post: { select: { id: true, title: true } },
      },
    }),
    prisma.post.findMany({
      where: {
        workspaceId,
        OR: [{ createdAt: { gte: since } }, { publishedAt: { gte: since } }],
      },
      select: { createdAt: true, publishedAt: true, status: true },
    }),
    prisma.publishJob.findMany({
      where: {
        post: { workspaceId },
        createdAt: { gte: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) },
      },
      select: { platform: true, status: true },
    }),
    prisma.publishJob.aggregate({
      where: { post: { workspaceId }, status: "PUBLISHED" },
      _avg: { attempts: true },
    }),
    prisma.systemHeartbeat.findUnique({ where: { id: "singleton" } }),
    getQueueHealth(),
  ]);

  const postCounts: Record<string, number> = {};
  for (const group of postGroups) {
    postCounts[group.status] = group._count._all;
  }
  const jobCounts: Record<string, number> = {};
  for (const group of jobGroups) {
    jobCounts[group.status] = group._count._all;
  }

  const totalPosts = Object.values(postCounts).reduce((a, b) => a + b, 0);
  const totalJobs = Object.values(jobCounts).reduce((a, b) => a + b, 0);
  const publishedJobs = jobCounts.PUBLISHED ?? 0;
  const failedJobs = jobCounts.FAILED ?? 0;

  // Last 14 days volume buckets (created vs published).
  const days: { date: string; created: number; published: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const day = new Date(now);
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - i);
    const next = new Date(day);
    next.setDate(next.getDate() + 1);
    days.push({
      date: day.toISOString(),
      created: volumePosts.filter(
        (p) => p.createdAt >= day && p.createdAt < next,
      ).length,
      published: volumePosts.filter(
        (p) => p.publishedAt && p.publishedAt >= day && p.publishedAt < next,
      ).length,
    });
  }

  const platformStats = {
    FACEBOOK: { published: 0, failed: 0, active: 0 },
    INSTAGRAM: { published: 0, failed: 0, active: 0 },
  };
  for (const job of jobsLast30d) {
    const bucket = platformStats[job.platform];
    if (job.status === "PUBLISHED") bucket.published += 1;
    else if (job.status === "FAILED") bucket.failed += 1;
    else if (["QUEUED", "PROCESSING", "SCHEDULED"].includes(job.status)) {
      bucket.active += 1;
    }
  }

  const workerOnline = Boolean(
    heartbeat?.workerAt &&
      now.getTime() - heartbeat.workerAt.getTime() < 90_000,
  );

  return {
    counts: {
      totalPosts,
      draft: postCounts.DRAFT ?? 0,
      pendingApproval: postCounts.PENDING_APPROVAL ?? 0,
      approved: postCounts.APPROVED ?? 0,
      scheduled: postCounts.SCHEDULED ?? 0,
      queued: postCounts.QUEUED ?? 0,
      processing: postCounts.PROCESSING ?? 0,
      published: postCounts.PUBLISHED ?? 0,
      partiallyPublished: postCounts.PARTIALLY_PUBLISHED ?? 0,
      failed: postCounts.FAILED ?? 0,
      rejected: postCounts.REJECTED ?? 0,
      cancelled: postCounts.CANCELLED ?? 0,
    },
    jobs: {
      total: totalJobs,
      queued: jobCounts.QUEUED ?? 0,
      scheduled: jobCounts.SCHEDULED ?? 0,
      processing: jobCounts.PROCESSING ?? 0,
      published: publishedJobs,
      failed: failedJobs,
      cancelled: jobCounts.CANCELLED ?? 0,
      successRate:
        publishedJobs + failedJobs === 0
          ? 100
          : Math.round((publishedJobs / (publishedJobs + failedJobs)) * 100),
      avgAttempts: Number((attemptAggregate._avg.attempts ?? 0).toFixed(2)),
    },
    volume: days,
    platforms: platformStats,
    recentPosts,
    upcoming,
    activity: activity.map((event) => ({
      id: event.id,
      action: event.action,
      actorName: event.actorName,
      note: event.note,
      createdAt: event.createdAt,
      post: event.post,
    })),
    health: {
      workerOnline,
      workerLastSeen: heartbeat?.workerAt ?? null,
      workerQueueMode: heartbeat?.queueMode ?? null,
      queue: queueHealth,
      ai: getAiRuntimeInfo(),
      publishing: getPublishingProviderInfo(),
    },
  };
}
