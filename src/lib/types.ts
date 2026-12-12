import type { ComplianceReport } from "@/lib/compliance";
import type { JobStatusValue, PostStatusValue } from "@/lib/domain/post-machine";

export type { ComplianceReport, JobStatusValue, PostStatusValue };
export type {
  ComplianceIssue,
  IssueSeverity,
  QualityBreakdown,
} from "@/lib/compliance";

export type PlatformValue = "FACEBOOK" | "INSTAGRAM";
export type DateLike = string | Date;

export type UserSummary = {
  id: string;
  name: string;
  email?: string;
  avatarColor?: string;
  role?: string;
};

export type JobLogDTO = {
  id: string;
  attempt: number;
  level: string;
  message: string;
  detail?: unknown;
  createdAt: DateLike;
};

export type PublishJobDTO = {
  id: string;
  postId: string;
  platform: PlatformValue;
  status: JobStatusValue;
  attempts: number;
  maxAttempts: number;
  retryGeneration: number;
  idempotencyKey: string;
  provider: string;
  providerRef?: string | null;
  providerUrl?: string | null;
  simulateFailure: boolean;
  scheduledFor?: DateLike | null;
  nextRetryAt?: DateLike | null;
  startedAt?: DateLike | null;
  processingAt?: DateLike | null;
  finishedAt?: DateLike | null;
  lastError?: string | null;
  lastErrorCode?: string | null;
  createdAt: DateLike;
  updatedAt: DateLike;
  logs: JobLogDTO[];
};

export type ApprovalEventDTO = {
  id: string;
  action: string;
  actorName: string;
  note?: string | null;
  metadata?: unknown;
  createdAt: DateLike;
};

export type PostVersionDTO = {
  id: string;
  version: number;
  source: string;
  title: string;
  caption: string;
  hashtags: string[];
  cta: string;
  note?: string | null;
  createdAt: DateLike;
};

export type PostDTO = {
  id: string;
  title: string;
  topic: string;
  audience: string;
  tone: string;
  platforms: PlatformValue[];
  caption: string;
  hashtags: string[];
  cta: string;
  imagePrompt?: string | null;
  status: PostStatusValue;
  qualityScore?: number | null;
  qualityBreakdown?: unknown;
  compliance?: ComplianceReport | null;
  generationMeta?: unknown;
  tags: string[];
  approvedAt?: DateLike | null;
  rejectedReason?: string | null;
  scheduledFor?: DateLike | null;
  publishedAt?: DateLike | null;
  lastError?: string | null;
  version: number;
  createdAt: DateLike;
  updatedAt: DateLike;
  createdBy?: UserSummary | null;
  approvedBy?: UserSummary | null;
  jobs: PublishJobDTO[];
  events: ApprovalEventDTO[];
  versions: PostVersionDTO[];
};

export type PostListItemDTO = {
  id: string;
  title: string;
  topic: string;
  caption: string;
  status: PostStatusValue;
  platforms: PlatformValue[];
  qualityScore?: number | null;
  scheduledFor?: DateLike | null;
  publishedAt?: DateLike | null;
  createdAt: DateLike;
  updatedAt: DateLike;
  createdBy?: UserSummary | null;
  approvedBy?: UserSummary | null;
  jobs: {
    id: string;
    platform: PlatformValue;
    status: JobStatusValue;
    attempts: number;
    lastError?: string | null;
  }[];
  _count?: { versions: number };
};

export type Pagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type PostListResponse = {
  items: PostListItemDTO[];
  pagination: Pagination;
  counts: Record<string, number>;
};

export type JobListItemDTO = PublishJobDTO & {
  post: {
    id: string;
    title: string;
    status: PostStatusValue;
    caption: string;
    platforms: PlatformValue[];
  };
};

export type JobListResponse = {
  items: JobListItemDTO[];
  pagination: Pagination;
  counts: Record<string, number>;
  metrics: { total: number; avgAttempts: number };
};

export type DashboardData = {
  counts: {
    totalPosts: number;
    draft: number;
    pendingApproval: number;
    approved: number;
    scheduled: number;
    queued: number;
    processing: number;
    published: number;
    partiallyPublished: number;
    failed: number;
    rejected: number;
    cancelled: number;
  };
  jobs: {
    total: number;
    queued: number;
    scheduled: number;
    processing: number;
    published: number;
    failed: number;
    cancelled: number;
    successRate: number;
    avgAttempts: number;
  };
  volume: { date: string; created: number; published: number }[];
  platforms: Record<PlatformValue, { published: number; failed: number; active: number }>;
  recentPosts: {
    id: string;
    title: string;
    status: PostStatusValue;
    platforms: PlatformValue[];
    updatedAt: DateLike;
    scheduledFor?: DateLike | null;
    qualityScore?: number | null;
    caption: string;
  }[];
  upcoming: {
    id: string;
    title: string;
    scheduledFor: DateLike;
    platforms: PlatformValue[];
    caption: string;
  }[];
  activity: {
    id: string;
    action: string;
    actorName: string;
    note?: string | null;
    createdAt: DateLike;
    post: { id: string; title: string };
  }[];
  health: {
    workerOnline: boolean;
    workerLastSeen?: DateLike | null;
    workerQueueMode?: string | null;
    queue: {
      configured: boolean;
      connected: boolean;
      counts: Record<string, number>;
      error?: string;
    };
    ai: {
      provider: string;
      model: string;
      live: boolean;
      mode: string;
      keyConfigured: boolean;
      promptVersion: string;
      label: string;
    };
    publishing: {
      provider: string;
      label: string;
      mode: string;
      failureRate: number;
      supports: string[];
    };
  };
};

export type WorkspaceDTO = {
  id: string;
  name: string;
  slug: string;
  industry: string;
  description: string;
  website: string;
  targetAudience: string;
  brandTone: string;
  brandHashtags: string[];
  bannedPhrases: string[];
  timezone: string;
  createdAt: DateLike;
  updatedAt: DateLike;
};

export type SessionDTO = {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    avatarColor: string;
  };
  workspace: WorkspaceDTO;
};

export type GeneratedContentDTO = {
  title: string;
  caption: string;
  hashtags: string[];
  cta: string;
  imagePrompt: string;
  bestTime: string;
};

export type GenerationStepDTO = {
  key: string;
  label: string;
  status: "ok" | "warn" | "fixed";
  detail: string;
  ms: number;
};

export type GenerationMetaDTO = {
  provider: string;
  model: string;
  live: boolean;
  fallback: boolean;
  fallbackReason?: string;
  latencyMs: number;
  steps: GenerationStepDTO[];
  tokens?: { prompt?: number; completion?: number; total?: number };
  generatedAt: string;
  promptVersion: string;
  repaired: boolean;
  autoFixNotes: string[];
};

export type GenerateResponse = {
  content: GeneratedContentDTO;
  compliance: ComplianceReport;
  meta: GenerationMetaDTO;
  runtime: {
    provider: string;
    model: string;
    live: boolean;
    mode: string;
    keyConfigured: boolean;
    promptVersion: string;
    label: string;
  };
};
