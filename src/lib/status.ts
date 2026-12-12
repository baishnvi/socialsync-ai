import type { JobStatus, Platform, PostStatus } from "@prisma/client";

export const POST_STATUS_META: Record<
  PostStatus,
  { label: string; tone: string; description: string; dot: string }
> = {
  DRAFT: {
    label: "Draft",
    tone: "border-slate-500/30 bg-slate-500/10 text-slate-300",
    description: "Work in progress — not submitted for review",
    dot: "bg-slate-400",
  },
  PENDING_APPROVAL: {
    label: "Pending approval",
    tone: "border-amber-400/30 bg-amber-400/10 text-amber-300",
    description: "Waiting for a human reviewer",
    dot: "bg-amber-400",
  },
  APPROVED: {
    label: "Approved",
    tone: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
    description: "Approved — ready to schedule",
    dot: "bg-emerald-400",
  },
  REJECTED: {
    label: "Rejected",
    tone: "border-rose-400/30 bg-rose-400/10 text-rose-300",
    description: "Sent back by the reviewer",
    dot: "bg-rose-400",
  },
  SCHEDULED: {
    label: "Scheduled",
    tone: "border-sky-400/30 bg-sky-400/10 text-sky-300",
    description: "Approved and waiting for its publish time",
    dot: "bg-sky-400",
  },
  QUEUED: {
    label: "Queued",
    tone: "border-violet-400/30 bg-violet-400/10 text-violet-300",
    description: "In the publishing queue",
    dot: "bg-violet-400",
  },
  PROCESSING: {
    label: "Processing",
    tone: "border-cyan-400/30 bg-cyan-400/10 text-cyan-300",
    description: "Publishing in progress",
    dot: "bg-cyan-400",
  },
  PUBLISHED: {
    label: "Published",
    tone: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
    description: "Live on the selected platforms",
    dot: "bg-emerald-400",
  },
  PARTIALLY_PUBLISHED: {
    label: "Partially published",
    tone: "border-orange-400/30 bg-orange-400/10 text-orange-300",
    description: "Some platforms succeeded — retry the rest",
    dot: "bg-orange-400",
  },
  FAILED: {
    label: "Failed",
    tone: "border-rose-400/30 bg-rose-400/10 text-rose-300",
    description: "All publishing attempts failed",
    dot: "bg-rose-400",
  },
  CANCELLED: {
    label: "Cancelled",
    tone: "border-zinc-400/25 bg-zinc-400/10 text-zinc-400",
    description: "Withdrawn before publishing",
    dot: "bg-zinc-400",
  },
};

export const JOB_STATUS_META: Record<
  JobStatus,
  { label: string; tone: string; dot: string }
> = {
  SCHEDULED: {
    label: "Scheduled",
    tone: "border-sky-400/30 bg-sky-400/10 text-sky-300",
    dot: "bg-sky-400",
  },
  QUEUED: {
    label: "Queued",
    tone: "border-violet-400/30 bg-violet-400/10 text-violet-300",
    dot: "bg-violet-400",
  },
  PROCESSING: {
    label: "Processing",
    tone: "border-cyan-400/30 bg-cyan-400/10 text-cyan-300",
    dot: "bg-cyan-400",
  },
  PUBLISHED: {
    label: "Published",
    tone: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
    dot: "bg-emerald-400",
  },
  FAILED: {
    label: "Failed",
    tone: "border-rose-400/30 bg-rose-400/10 text-rose-300",
    dot: "bg-rose-400",
  },
  CANCELLED: {
    label: "Cancelled",
    tone: "border-zinc-400/25 bg-zinc-400/10 text-zinc-400",
    dot: "bg-zinc-400",
  },
};

export const PLATFORM_META: Record<
  Platform,
  { label: string; limit: number; tone: string; gradient: string }
> = {
  FACEBOOK: {
    label: "Facebook",
    limit: 63206,
    tone: "text-[#6ea8ff]",
    gradient: "from-[#2f6bff] to-[#4b9bff]",
  },
  INSTAGRAM: {
    label: "Instagram",
    limit: 2200,
    tone: "text-[#ff7ab6]",
    gradient: "from-[#f58529] via-[#dd2a7b] to-[#8134af]",
  },
};

export const POST_STATUS_ORDER: PostStatus[] = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "SCHEDULED",
  "QUEUED",
  "PROCESSING",
  "PUBLISHED",
  "PARTIALLY_PUBLISHED",
  "FAILED",
  "REJECTED",
  "CANCELLED",
];

export const DASHBOARD_PIPELINE: PostStatus[] = [
  "DRAFT",
  "PENDING_APPROVAL",
  "SCHEDULED",
  "QUEUED",
  "PROCESSING",
  "PUBLISHED",
];

export function isPublishableStatus(status: PostStatus): boolean {
  return ["APPROVED", "SCHEDULED", "QUEUED", "PROCESSING", "FAILED", "PARTIALLY_PUBLISHED", "PUBLISHED"].includes(
    status,
  );
}

export function postStatusLabel(status: PostStatus | string): string {
  return POST_STATUS_META[status as PostStatus]?.label ?? String(status);
}

export function jobStatusLabel(status: JobStatus | string): string {
  return JOB_STATUS_META[status as JobStatus]?.label ?? String(status);
}
