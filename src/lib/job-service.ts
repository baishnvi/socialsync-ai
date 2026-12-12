import { Prisma, type JobStatus, type Platform } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api";

export type JobListQuery = {
  status?: JobStatus | "ALL";
  platform?: Platform | "ALL";
  page?: number;
  pageSize?: number;
};

export async function listJobs(workspaceId: string, query: JobListQuery) {
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, query.pageSize ?? 10));

  const where: Prisma.PublishJobWhereInput = {
    post: { workspaceId },
  };
  if (query.status && query.status !== "ALL") where.status = query.status;
  if (query.platform && query.platform !== "ALL") {
    where.platform = query.platform;
  }

  const [items, total, statusGroups, attemptAggregate] = await Promise.all([
    prisma.publishJob.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        post: {
          select: {
            id: true,
            title: true,
            status: true,
            caption: true,
            platforms: true,
          },
        },
        logs: { orderBy: { createdAt: "asc" } },
      },
    }),
    prisma.publishJob.count({ where }),
    prisma.publishJob.groupBy({
      by: ["status"],
      where: { post: { workspaceId } },
      _count: { _all: true },
    }),
    prisma.publishJob.aggregate({
      where: { post: { workspaceId }, status: "PUBLISHED" },
      _avg: { attempts: true },
    }),
  ]);

  const counts: Record<string, number> = {};
  for (const group of statusGroups) {
    counts[group.status] = group._count._all;
  }

  return {
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
    counts,
    metrics: {
      total: Object.values(counts).reduce((a, b) => a + b, 0),
      avgAttempts: Number((attemptAggregate._avg.attempts ?? 0).toFixed(2)),
    },
  };
}

export async function getJob(workspaceId: string, jobId: string) {
  const job = await prisma.publishJob.findFirst({
    where: { id: jobId, post: { workspaceId } },
    include: {
      logs: { orderBy: { createdAt: "asc" } },
      post: {
        select: {
          id: true,
          title: true,
          status: true,
          caption: true,
          hashtags: true,
          cta: true,
          platforms: true,
        },
      },
    },
  });
  if (!job) throw new ApiError("Job not found.", 404, "JOB_NOT_FOUND");
  return job;
}
