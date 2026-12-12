"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Ban,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Copy,
  Facebook,
  History,
  Instagram,
  Layers,
  Loader2,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
  Wand2,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardHeader, Divider } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Switch, Textarea } from "@/components/ui/form";
import { InlineAlert, Skeleton } from "@/components/ui/feedback";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { ScoreRing } from "@/components/ui/score";
import {
  JobStatusBadge,
  PlatformBadge,
  QualityBadge,
  SeverityBadge,
  StatusBadge,
} from "@/components/ui/badge";
import { ComplianceCard } from "@/components/studio/studio-view";
import { useApi, postJson, patchJson, putJson, deleteJson, ApiClientError } from "@/lib/client";
import {
  normalizeHashtags,
  validateContent,
  type ComplianceReport,
} from "@/lib/compliance";
import { PLATFORM_META, POST_STATUS_META } from "@/lib/status";
import type {
  PostDTO,
  PublishJobDTO,
  PlatformValue,
} from "@/lib/types";
import {
  cn,
  formatDateTime,
  timeAgo,
  toLocalInputValue,
  TONE_OPTIONS,
} from "@/lib/utils";

type Tab = "content" | "jobs" | "activity" | "versions";

const ACTION_META: Record<
  string,
  { icon: React.ElementType; className: string; label: string }
> = {
  SUBMITTED: { icon: Send, className: "text-sky-300 bg-sky-400/10", label: "submitted for approval" },
  RESUBMITTED: { icon: Send, className: "text-sky-300 bg-sky-400/10", label: "resubmitted for approval" },
  APPROVED: { icon: CheckCircle2, className: "text-emerald-300 bg-emerald-400/10", label: "approved" },
  REJECTED: { icon: XCircle, className: "text-rose-300 bg-rose-400/10", label: "rejected" },
  EDITED: { icon: Pencil, className: "text-zinc-300 bg-white/10", label: "edited" },
  SCHEDULED: { icon: Clock3, className: "text-sky-300 bg-sky-400/10", label: "scheduled" },
  PUBLISHING_STARTED: { icon: Activity, className: "text-cyan-300 bg-cyan-400/10", label: "started publishing" },
  PUBLISHED: { icon: CheckCircle2, className: "text-emerald-300 bg-emerald-400/10", label: "published" },
  PUBLISH_FAILED: { icon: AlertTriangle, className: "text-rose-300 bg-rose-400/10", label: "publish failed" },
  RETRY_REQUESTED: { icon: RefreshCw, className: "text-amber-300 bg-amber-400/10", label: "retry requested" },
  CANCELLED: { icon: Ban, className: "text-zinc-400 bg-white/[0.06]", label: "cancelled" },
  REGENERATED: { icon: Wand2, className: "text-violet-300 bg-violet-400/10", label: "regenerated with AI" },
};

function statusExplanation(status: string): {
  title: string;
  body: string;
  tone: "info" | "warning" | "success" | "danger";
} {
  switch (status) {
    case "DRAFT":
      return {
        title: "Draft",
        body: "This post is only visible inside your workspace. Submit it for approval when it's ready.",
        tone: "info",
      };
    case "PENDING_APPROVAL":
      return {
        title: "Waiting for human review",
        body: "Publishing is locked until a reviewer approves it. Approval is explicit and permanently logged.",
        tone: "warning",
      };
    case "SCHEDULED":
      return {
        title: "Approved & scheduled",
        body: "The queue will publish this automatically at the scheduled time. Edits require re-approval.",
        tone: "info",
      };
    case "QUEUED":
      return {
        title: "Queued for publishing",
        body: "Approved. The worker is processing the platform jobs with retries and idempotency protection.",
        tone: "info",
      };
    case "PROCESSING":
      return {
        title: "Publishing right now",
        body: "Platform jobs are in flight. Content is locked until every job completes.",
        tone: "info",
      };
    case "PUBLISHED":
      return {
        title: "Live everywhere",
        body: "Every platform job succeeded. Published content is immutable for audit integrity.",
        tone: "success",
      };
    case "PARTIALLY_PUBLISHED":
      return {
        title: "Partially published",
        body: "Some platforms succeeded and at least one failed. Retry the failed jobs or cancel the remainder.",
        tone: "warning",
      };
    case "FAILED":
      return {
        title: "Publishing failed",
        body: "Every attempt failed. Inspect the job logs, then retry — idempotency prevents duplicates.",
        tone: "danger",
      };
    case "REJECTED":
      return {
        title: "Rejected by review",
        body: "The reviewer sent this back. Edit the content and resubmit when the concerns are addressed.",
        tone: "danger",
      };
    case "CANCELLED":
      return {
        title: "Cancelled",
        body: "This post was withdrawn and will never publish. Create a new post to continue the idea.",
        tone: "info",
      };
    default:
      return { title: status, body: "", tone: "info" };
  }
}

export function PostDetailView({ initialPost }: { initialPost: PostDTO }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("content");

  const { data: post, mutate, isLoading } = useApi<PostDTO>(
    `/api/posts/${initialPost.id}`,
    {
      fallbackData: initialPost,
      refreshInterval:
        initialPost.status === "PROCESSING" || initialPost.status === "QUEUED"
          ? 3000
          : 0,
    },
  );

  const current = post ?? initialPost;
  const explanation = statusExplanation(current.status);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({
    title: current.title,
    topic: current.topic,
    audience: current.audience,
    tone: current.tone,
    caption: current.caption,
    hashtags: current.hashtags.join(" "),
    cta: current.cta,
    imagePrompt: current.imagePrompt ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [autofixOpen, setAutofixOpen] = useState(false);

  const [scheduleMode, setScheduleMode] = useState<"now" | "schedule">("now");
  const [scheduledFor, setScheduledFor] = useState(() => {
    const date = new Date(Date.now() + 60 * 60 * 1000);
    date.setSeconds(0, 0);
    return toLocalInputValue(date);
  });
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [approveNote, setApproveNote] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");

  useEffect(() => {
    if (!editing) {
      setDraft({
        title: current.title,
        topic: current.topic,
        audience: current.audience,
        tone: current.tone,
        caption: current.caption,
        hashtags: current.hashtags.join(" "),
        cta: current.cta,
        imagePrompt: current.imagePrompt ?? "",
      });
    }
  }, [current, editing]);

  const clientReport: ComplianceReport = useMemo(
    () =>
      validateContent(
        {
          caption: editing ? draft.caption : current.caption,
          hashtags: editing
            ? normalizeHashtags(draft.hashtags)
            : current.hashtags,
          cta: editing ? draft.cta : current.cta,
        },
        { bannedPhrases: [], platforms: current.platforms },
      ),
    [current, draft, editing],
  );

  const report = (editing ? clientReport : current.compliance) ?? clientReport;
  const blockingIssues = (report.issues ?? []).filter(
    (issue) => issue.severity === "high",
  );

  const storedMeta = current.generationMeta as
    | {
        steps?: { key: string; label: string; status: string; detail: string; ms: number }[];
        model?: string;
        promptVersion?: string;
        latencyMs?: number;
        repaired?: boolean;
        live?: boolean;
      }
    | null
    | undefined;

  const canEdit = ["DRAFT", "PENDING_APPROVAL", "REJECTED", "APPROVED", "SCHEDULED", "QUEUED"].includes(
    current.status,
  );
  const canSubmit = ["DRAFT", "REJECTED"].includes(current.status);
  const canApprove = current.status === "PENDING_APPROVAL";
  const canReject = [
    "PENDING_APPROVAL",
    "APPROVED",
    "SCHEDULED",
    "QUEUED",
    "FAILED",
    "PARTIALLY_PUBLISHED",
  ].includes(current.status);
  const canCancel = [
    "DRAFT",
    "PENDING_APPROVAL",
    "APPROVED",
    "SCHEDULED",
    "QUEUED",
    "FAILED",
    "PARTIALLY_PUBLISHED",
    "REJECTED",
  ].includes(current.status);
  const canRetry = ["FAILED", "PARTIALLY_PUBLISHED"].includes(current.status);
  const canDelete = ["DRAFT", "REJECTED", "CANCELLED"].includes(current.status);
  const canRegenerate = !["PUBLISHED", "PROCESSING"].includes(current.status);

  async function runAction(
    key: string,
    action: () => Promise<unknown>,
    successMessage: string,
  ) {
    setBusy(key);
    setError(null);
    try {
      await action();
      await mutate();
      toast.success(successMessage);
      return true;
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "That action could not be completed.",
      );
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function saveEdits() {
    if (!draft.caption.trim()) {
      setError("The caption cannot be empty.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await patchJson<PostDTO>(`/api/posts/${current.id}`, {
        title: draft.title.trim(),
        topic: draft.topic.trim(),
        audience: draft.audience.trim(),
        tone: draft.tone,
        caption: draft.caption.trim(),
        hashtags: normalizeHashtags(draft.hashtags),
        cta: draft.cta.trim(),
        imagePrompt: draft.imagePrompt.trim() || null,
      });
      await mutate();
      setEditing(false);
      toast.success("Changes saved", {
        description:
          current.status === "PENDING_APPROVAL"
            ? "The reviewer will see the updated version."
            : "Any previous approval on edited content was invalidated.",
      });
      return true;
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not save changes.",
      );
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function submit() {
    await runAction(
      "submit",
      () => postJson(`/api/posts/${current.id}/submit`, {}),
      "Submitted for approval",
    );
  }

  async function approve() {
    if (blockingIssues.length > 0) {
      setError("Resolve the blocking compliance issues before approving.");
      return;
    }
    const ok = await runAction(
      "approve",
      () =>
        postJson(`/api/posts/${current.id}/approve`, {
          mode: scheduleMode,
          scheduledFor:
            scheduleMode === "schedule"
              ? new Date(scheduledFor).toISOString()
              : undefined,
          simulateFailure,
          note: approveNote.trim() || undefined,
        }),
      scheduleMode === "schedule" ? "Approved and scheduled" : "Approved & queued",
    );
    if (ok) {
      setApproveOpen(false);
      setApproveNote("");
      setSimulateFailure(false);
    }
  }

  async function reject() {
    if (rejectReason.trim().length < 3) {
      setError("Add a short reason so the writer knows what to fix.");
      return;
    }
    const ok = await runAction(
      "reject",
      () =>
        postJson(`/api/posts/${current.id}/reject`, {
          reason: rejectReason.trim(),
        }),
      "Post rejected",
    );
    if (ok) {
      setRejectOpen(false);
      setRejectReason("");
    }
  }

  async function cancel() {
    const ok = await runAction(
      "cancel",
      () =>
        postJson(`/api/posts/${current.id}/cancel`, {
          reason: cancelReason.trim() || undefined,
        }),
      "Post cancelled",
    );
    if (ok) {
      setCancelOpen(false);
      setCancelReason("");
    }
  }

  async function retry() {
    await runAction(
      "retry",
      () => postJson(`/api/posts/${current.id}/retry`, {}),
      "Failed jobs re-queued",
    );
  }

  async function remove() {
    const ok = await runAction(
      "delete",
      () => deleteJson(`/api/posts/${current.id}`),
      "Post deleted",
    );
    if (ok) router.push("/posts");
  }

  async function regenerate() {
    await runAction(
      "regenerate",
      () => postJson(`/api/posts/${current.id}/regenerate`, { nonce: String(Date.now()) }),
      "Regenerated with AI",
    );
  }

  async function autofix() {
    const ok = await runAction(
      "autofix",
      () => putJson(`/api/posts/${current.id}/regenerate`),
      "Compliance auto-fix applied",
    );
    if (ok) setAutofixOpen(false);
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href="/posts"
            className="mb-2 inline-flex items-center gap-1.5 text-[11px] text-zinc-500 transition hover:text-zinc-200"
          >
            <ArrowLeft className="h-3 w-3" />
            All posts
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={current.status} />
            {current.platforms.map((platform) => (
              <PlatformBadge key={platform} platform={platform} showLabel size="sm" />
            ))}
            {current.qualityScore !== null && current.qualityScore !== undefined ? (
              <QualityBadge score={current.qualityScore} />
            ) : null}
            {current.version > 1 ? (
              <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[9.5px] text-zinc-500">
                v{current.version}
              </span>
            ) : null}
          </div>
          <h1 className="mt-2 font-display text-[24px] font-semibold leading-tight tracking-tight text-white sm:text-[28px]">
            {current.title}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-zinc-500">
            <span>{current.topic}</span>
            <span className="text-zinc-700">·</span>
            <span suppressHydrationWarning>
              updated {timeAgo(current.updatedAt)}
            </span>
            {current.approvedBy ? (
              <>
                <span className="text-zinc-700">·</span>
                <span className="text-emerald-400/80">
                  approved by {current.approvedBy.name}
                </span>
              </>
            ) : null}
            {current.scheduledFor ? (
              <>
                <span className="text-zinc-700">·</span>
                <span className="text-sky-400/80" suppressHydrationWarning>
                  scheduled {formatDateTime(current.scheduledFor)}
                </span>
              </>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canRetry ? (
            <Button
              size="sm"
              onClick={retry}
              loading={busy === "retry"}
              className="gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry failed jobs
            </Button>
          ) : null}
          {canApprove ? (
            <Button
              size="sm"
              onClick={() => setApproveOpen(true)}
              className="gap-1.5"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Review &amp; approve
            </Button>
          ) : null}
          {canSubmit ? (
            <Button
              size="sm"
              onClick={submit}
              loading={busy === "submit"}
              className="gap-1.5"
            >
              <Send className="h-3.5 w-3.5" />
              Submit for approval
            </Button>
          ) : null}
          {canEdit && !editing ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setEditing(true);
                setTab("content");
              }}
              className="gap-1.5"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
          ) : null}
          {canCancel ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setCancelOpen(true)}
              className="gap-1.5 text-zinc-400"
            >
              <Ban className="h-3.5 w-3.5" />
              Cancel
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <InlineAlert variant="danger" title="Action needed">
          {error}
        </InlineAlert>
      ) : null}

      {/* Status callout */}
      <div
        className={cn(
          "flex items-start gap-2.5 rounded-xl border px-4 py-3",
          explanation.tone === "success"
            ? "border-emerald-400/15 bg-emerald-400/[0.05]"
            : explanation.tone === "warning"
              ? "border-amber-400/15 bg-amber-400/[0.05]"
              : explanation.tone === "danger"
                ? "border-rose-400/15 bg-rose-400/[0.05]"
                : "border-sky-400/15 bg-sky-400/[0.05]",
        )}
      >
        <span
          className={cn(
            "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg",
            explanation.tone === "success"
              ? "bg-emerald-400/10 text-emerald-300"
              : explanation.tone === "warning"
                ? "bg-amber-400/10 text-amber-300"
                : explanation.tone === "danger"
                  ? "bg-rose-400/10 text-rose-300"
                  : "bg-sky-400/10 text-sky-300",
          )}
        >
          {explanation.tone === "danger" ? (
            <TriangleAlert className="h-3.5 w-3.5" />
          ) : explanation.tone === "warning" ? (
            <ShieldAlert className="h-3.5 w-3.5" />
          ) : explanation.tone === "success" ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <Zap className="h-3.5 w-3.5" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-medium text-zinc-100">
            {explanation.title}
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400">
            {explanation.body}
          </p>
        </div>
        {current.rejectedReason ? (
          <div className="hidden max-w-xs rounded-lg border border-rose-400/15 bg-rose-400/[0.06] px-2.5 py-1.5 text-[10px] leading-relaxed text-rose-200/80 lg:block">
            “{current.rejectedReason}”
          </div>
        ) : null}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* ─── Left column ─────────────────────────────── */}
        <div className="min-w-0 space-y-4">
          <div className="flex items-center gap-1 rounded-xl border border-white/[0.07] bg-white/[0.02] p-1">
            {(
              [
                ["content", "Content", Pencil, null],
                ["jobs", "Platform jobs", Activity, current.jobs.length],
                ["activity", "Audit trail", History, current.events.length],
                ["versions", "Versions", Layers, current.versions.length],
              ] as const
            ).map(([key, label, Icon, count]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key as Tab)}
                className={cn(
                  "focus-ring flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11.5px] font-medium transition",
                  tab === key
                    ? "bg-white/[0.08] text-white shadow-sm"
                    : "text-zinc-500 hover:text-zinc-200",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{label}</span>
                {typeof count === "number" ? (
                  <span className="rounded-full bg-white/[0.06] px-1.5 text-[9px] text-zinc-400">
                    {count}
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          {tab === "content" ? (
            editing ? (
              <Card>
                <CardHeader
                  title="Edit content"
                  subtitle="Saving changes creates a new version and invalidates any existing approval."
                  icon={<Pencil className="h-4 w-4" />}
                />
                <div className="space-y-3.5 px-5 py-4">
                  <Field label="Internal title">
                    <Input
                      value={draft.title}
                      onChange={(event) =>
                        setDraft((value) => ({ ...value, title: event.target.value }))
                      }
                      maxLength={140}
                    />
                  </Field>
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <Field label="Topic">
                      <Input
                        value={draft.topic}
                        onChange={(event) =>
                          setDraft((value) => ({ ...value, topic: event.target.value }))
                        }
                        maxLength={300}
                      />
                    </Field>
                    <Field label="Audience">
                      <Input
                        value={draft.audience}
                        onChange={(event) =>
                          setDraft((value) => ({
                            ...value,
                            audience: event.target.value,
                          }))
                        }
                        maxLength={160}
                      />
                    </Field>
                  </div>
                  <Field label="Tone">
                    <select
                      value={draft.tone}
                      onChange={(event) =>
                        setDraft((value) => ({ ...value, tone: event.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.035] px-3.5 text-sm text-zinc-100 focus:border-violet-400/60 focus:outline-none"
                    >
                      {[...new Set([draft.tone, ...TONE_OPTIONS])].filter(Boolean).map((option) => (
                        <option key={option} value={option} className="bg-[#0c0c15]">
                          {option}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field
                    label="Caption"
                    hint={`${draft.caption.length} / 2,200`}
                  >
                    <Textarea
                      value={draft.caption}
                      onChange={(event) =>
                        setDraft((value) => ({
                          ...value,
                          caption: event.target.value,
                        }))
                      }
                      maxLength={2200}
                      className="min-h-[200px] leading-relaxed"
                    />
                  </Field>
                  <Field label="Hashtags" hint="Space or comma separated">
                    <Input
                      value={draft.hashtags}
                      onChange={(event) =>
                        setDraft((value) => ({
                          ...value,
                          hashtags: event.target.value,
                        }))
                      }
                      className="font-mono text-[12px]"
                    />
                  </Field>
                  <Field label="Call to action">
                    <Input
                      value={draft.cta}
                      onChange={(event) =>
                        setDraft((value) => ({ ...value, cta: event.target.value }))
                      }
                      maxLength={180}
                    />
                  </Field>
                  <Field label="Image prompt">
                    <Input
                      value={draft.imagePrompt}
                      onChange={(event) =>
                        setDraft((value) => ({
                          ...value,
                          imagePrompt: event.target.value,
                        }))
                      }
                      maxLength={500}
                    />
                  </Field>

                  {blockingIssues.length > 0 ? (
                    <InlineAlert variant="danger" title="Blocking issues">
                      {blockingIssues.length} high-risk claim
                      {blockingIssues.length === 1 ? "" : "s"} must be fixed before
                      this can be saved for review.
                    </InlineAlert>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditing(false)}
                      className="gap-1.5"
                    >
                      <X className="h-3.5 w-3.5" />
                      Discard
                    </Button>
                    <Button
                      size="sm"
                      onClick={saveEdits}
                      loading={saving}
                      className="gap-1.5"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save changes
                    </Button>
                  </div>
                </div>
              </Card>
            ) : (
              <Card>
                <CardHeader
                  title="Content"
                  subtitle={`${current.caption.length.toLocaleString()} characters · ${report.stats?.wordCount ?? 0} words`}
                  icon={<Pencil className="h-4 w-4" />}
                  action={
                    <div className="flex items-center gap-1.5">
                      {canRegenerate ? (
                        <>
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={regenerate}
                            loading={busy === "regenerate"}
                            className="gap-1"
                          >
                            <Sparkles className="h-3 w-3" />
                            Regenerate
                          </Button>
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => setAutofixOpen(true)}
                            className="gap-1"
                          >
                            <Wand2 className="h-3 w-3" />
                            Auto-fix
                          </Button>
                        </>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(
                              `${current.caption}\n\n${current.hashtags.join(" ")}`,
                            );
                            toast.success("Caption copied");
                          } catch {
                            toast.error("Clipboard unavailable");
                          }
                        }}
                        className="gap-1"
                      >
                        <Copy className="h-3 w-3" />
                        Copy
                      </Button>
                    </div>
                  }
                />
                <div className="px-5 py-4">
                  <p className="caption-body text-[13px] leading-[1.75] text-zinc-200">
                    {current.caption}
                  </p>
                  {current.hashtags.length > 0 ? (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {current.hashtags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-sky-400/15 bg-sky-400/[0.06] px-2 py-0.5 font-mono text-[10px] text-sky-300/85"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {current.cta ? (
                    <div className="mt-4 flex items-start gap-2 rounded-lg border border-violet-400/15 bg-violet-400/[0.05] px-3 py-2.5">
                      <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-300" />
                      <div>
                        <p className="text-[9px] uppercase tracking-wider text-violet-300/70">
                          Call to action
                        </p>
                        <p className="mt-0.5 text-[12px] text-zinc-200">
                          {current.cta}
                        </p>
                      </div>
                    </div>
                  ) : null}
                  {current.imagePrompt ? (
                    <div className="mt-4 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
                      <p className="text-[9px] uppercase tracking-wider text-zinc-500">
                        Image prompt
                      </p>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-zinc-400">
                        {current.imagePrompt}
                      </p>
                    </div>
                  ) : null}
                </div>

                {storedMeta?.steps?.length ? (
                  <>
                    <Divider />
                    <div className="px-5 py-3">
                      <p className="text-[9.5px] uppercase tracking-wider text-zinc-600">
                        Generation trace
                      </p>
                      <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                        {storedMeta.steps.map((step) => (
                          <div
                            key={step.key}
                            className="flex items-center gap-1.5 text-[10px] text-zinc-500"
                          >
                            <Check className="h-2.5 w-2.5 shrink-0 text-emerald-400/80" />
                            <span className="truncate">{step.label}</span>
                            <span className="ml-auto shrink-0 font-mono text-[9px] text-zinc-600">
                              {step.ms}ms
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                ) : null}
              </Card>
            )
          ) : null}

          {tab === "jobs" ? (
            <div className="space-y-3">
              {current.jobs.length === 0 ? (
                <Card>
                  <div className="px-5 py-12 text-center">
                    <Activity className="mx-auto h-6 w-6 text-zinc-600" />
                    <p className="mt-3 text-[12.5px] text-zinc-400">
                      No platform jobs yet
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-600">
                      Jobs are created the moment this post is approved.
                    </p>
                  </div>
                </Card>
              ) : (
                current.jobs.map((job) => <JobCard key={job.id} job={job} />)
              )}
            </div>
          ) : null}

          {tab === "activity" ? (
            <Card>
              <CardHeader
                title="Audit trail"
                subtitle="Immutable record of every approval and publishing action."
                icon={<History className="h-4 w-4" />}
                action={
                  <span className="text-[9.5px] text-zinc-600">
                    {current.events.length} events
                  </span>
                }
              />
              <div className="px-5 py-4">
                {current.events.length === 0 ? (
                  <p className="py-6 text-center text-[12px] text-zinc-500">
                    No events recorded yet.
                  </p>
                ) : (
                  <div>
                    {current.events.map((event, index) => {
                      const meta =
                        ACTION_META[event.action] ?? {
                          icon: Activity,
                          className: "text-zinc-300 bg-white/10",
                          label: event.action.toLowerCase().replaceAll("_", " "),
                        };
                      const Icon = meta.icon;
                      return (
                        <div
                          key={event.id}
                          className="relative flex gap-3 pb-4 last:pb-0"
                        >
                          {index < current.events.length - 1 ? (
                            <span className="absolute left-[15px] top-8 h-[calc(100%-1.7rem)] w-px bg-white/[0.07]" />
                          ) : null}
                          <span
                            className={cn(
                              "relative z-10 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.06]",
                              meta.className,
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0 flex-1 pt-0.5">
                            <p className="text-[12px] text-zinc-300">
                              <span className="font-medium text-white">
                                {event.actorName}
                              </span>{" "}
                              <span className="text-zinc-500">{meta.label}</span>
                            </p>
                            {event.note ? (
                              <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">
                                {event.note}
                              </p>
                            ) : null}
                            <p
                              className="mt-0.5 text-[9.5px] text-zinc-600"
                              suppressHydrationWarning
                            >
                              {formatDateTime(event.createdAt)} ·{" "}
                              {timeAgo(event.createdAt)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </Card>
          ) : null}

          {tab === "versions" ? (
            <div className="space-y-3">
              {current.versions.length === 0 ? (
                <Card>
                  <div className="px-5 py-10 text-center text-[12px] text-zinc-500">
                    No versions recorded.
                  </div>
                </Card>
              ) : (
                current.versions.map((version) => (
                  <Card key={version.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                          v{version.version}
                        </span>
                        <span className="text-[11px] text-zinc-400">
                          {version.source
                            .toLowerCase()
                            .replaceAll("_", " ")}
                        </span>
                        {version.version === current.version ? (
                          <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-1.5 py-0.5 text-[9px] text-emerald-300">
                            current
                          </span>
                        ) : null}
                      </div>
                      <span className="text-[9.5px] text-zinc-600" suppressHydrationWarning>
                        {formatDateTime(version.createdAt)}
                      </span>
                    </div>
                    <div className="px-4 py-3">
                      {version.note ? (
                        <p className="mb-2 text-[10px] italic text-zinc-500">
                          {version.note}
                        </p>
                      ) : null}
                      <p className="line-clamp-3 whitespace-pre-line text-[11.5px] leading-relaxed text-zinc-400">
                        {version.caption}
                      </p>
                    </div>
                  </Card>
                ))
              )}
            </div>
          ) : null}
        </div>

        {/* ─── Right rail ──────────────────────────────── */}
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Approval status"
              subtitle="The gate that makes publishing safe."
              icon={<ShieldCheck className="h-4 w-4" />}
            />
            <div className="space-y-3 px-4 py-3.5">
              <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
                <div>
                  <p className="text-[10px] text-zinc-500">Current status</p>
                  <div className="mt-1">
                    <StatusBadge status={current.status} size="sm" />
                  </div>
                </div>
                {current.approvedBy ? (
                  <div className="text-right">
                    <p className="text-[10px] text-zinc-500">Approved by</p>
                    <p className="mt-0.5 text-[11.5px] font-medium text-emerald-300">
                      {current.approvedBy.name}
                    </p>
                    {current.approvedAt ? (
                      <p className="text-[9px] text-zinc-600" suppressHydrationWarning>
                        {formatDateTime(current.approvedAt)}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="text-right">
                    <p className="text-[10px] text-zinc-500">Approval</p>
                    <p className="mt-0.5 text-[11.5px] text-zinc-400">
                      Not yet approved
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-1.5 text-[10.5px] text-zinc-500">
                <Row label="Created by" value={current.createdBy?.name ?? "—"} />
                <Row
                  label="Created"
                  value={formatDateTime(current.createdAt)}
                />
                <Row
                  label="Last updated"
                  value={formatDateTime(current.updatedAt)}
                />
                {current.scheduledFor ? (
                  <Row
                    label="Scheduled for"
                    value={formatDateTime(current.scheduledFor)}
                  />
                ) : null}
                {current.publishedAt ? (
                  <Row
                    label="Published at"
                    value={formatDateTime(current.publishedAt)}
                  />
                ) : null}
                <Row label="Version" value={`v${current.version}`} />
              </div>

              {current.lastError ? (
                <div className="rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-2.5 py-2 text-[10px] leading-relaxed text-rose-200/85">
                  <span className="font-medium">Last error:</span>{" "}
                  {current.lastError}
                </div>
              ) : null}

              <div className="flex flex-col gap-2 pt-1">
                {canApprove ? (
                  <Button
                    size="sm"
                    onClick={() => setApproveOpen(true)}
                    className="w-full gap-1.5"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Approve &amp; publish
                  </Button>
                ) : null}
                {canApprove || canReject ? (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => setRejectOpen(true)}
                    className="w-full gap-1.5"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject with reason
                  </Button>
                ) : null}
                {canRetry ? (
                  <Button
                    size="sm"
                    onClick={retry}
                    loading={busy === "retry"}
                    className="w-full gap-1.5"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retry failed jobs
                  </Button>
                ) : null}
                {canDelete ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDeleteOpen(true)}
                    className="w-full gap-1.5 text-rose-300/80 hover:text-rose-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete post
                  </Button>
                ) : null}
              </div>
              <p className="text-[9.5px] leading-relaxed text-zinc-600">
                Approvals are enforced again inside the worker. A job cannot
                publish without a recorded approval timestamp.
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Quality & compliance"
              subtitle="Re-validated on the server before approval."
              icon={<ShieldAlert className="h-4 w-4" />}
              action={<ScoreRing score={report.score} size={44} showNumber />}
            />
            <div className="space-y-2 px-4 py-3.5">
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["Clarity", report.breakdown.clarity],
                    ["Engagement", report.breakdown.engagement],
                    ["Brand safety", report.breakdown.brandSafety],
                    ["Platform fit", report.breakdown.platformFit],
                  ] as const
                ).map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[9.5px] text-zinc-500">{label}</span>
                      <span className="font-mono text-[10px] text-zinc-300">
                        {value}
                      </span>
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400"
                        style={{ width: `${value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {report.issues.length === 0 ? (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-400/15 bg-emerald-400/[0.05] px-2.5 py-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                  <p className="text-[10.5px] text-emerald-200/85">
                    No compliance issues detected.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {report.issues.map((issue) => (
                    <div
                      key={`${issue.code}-${issue.match ?? issue.message}`}
                      className={cn(
                        "rounded-lg border px-2.5 py-2",
                        issue.severity === "high"
                          ? "border-rose-400/20 bg-rose-400/[0.05]"
                          : "border-amber-400/15 bg-amber-400/[0.04]",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[10px] leading-relaxed text-zinc-300">
                          {issue.message}
                        </p>
                        <SeverityBadge severity={issue.severity} />
                      </div>
                      {issue.match ? (
                        <p className="mt-1 rounded bg-black/25 px-1.5 py-0.5 font-mono text-[9px] text-rose-300/80">
                          “{issue.match}”
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}

              {blockingIssues.length > 0 && canRegenerate ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setAutofixOpen(true)}
                  className="w-full gap-1.5"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  Apply compliance auto-fix
                </Button>
              ) : null}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Platform preview"
              subtitle="How this caption renders in feed."
              icon={<Layers className="h-4 w-4" />}
            />
            <div className="space-y-3 px-4 py-3.5">
              {current.platforms.map((platform) => (
                <PlatformPreview
                  key={platform}
                  platform={platform}
                  workspaceSlug={current.createdBy?.name ?? "socialpilot"}
                  title={current.title}
                  caption={editing ? draft.caption : current.caption}
                  hashtags={
                    editing
                      ? normalizeHashtags(draft.hashtags)
                      : current.hashtags
                  }
                />
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* ─── Modals ──────────────────────────────────────── */}
      <Modal
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        title="Approve this post"
        description="Approval unlocks publishing. You can publish immediately or schedule it for later."
        size="lg"
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setApproveOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={approve}
              loading={busy === "approve"}
              disabled={blockingIssues.length > 0}
              className="gap-1.5"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {scheduleMode === "now" ? "Approve & queue" : "Approve & schedule"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {blockingIssues.length > 0 ? (
            <InlineAlert variant="danger" title="Blocking compliance issues">
              Fix {blockingIssues.length} high-risk claim
              {blockingIssues.length === 1 ? "" : "s"} before approving. The server
              will reject this approval otherwise.
            </InlineAlert>
          ) : (
            <InlineAlert variant="success" title="Ready for approval">
              {current.platforms.length} platform job
              {current.platforms.length === 1 ? "" : "s"} will be created with
              idempotency keys.
            </InlineAlert>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setScheduleMode("now")}
              className={cn(
                "focus-ring rounded-xl border px-3.5 py-3 text-left transition",
                scheduleMode === "now"
                  ? "border-violet-400/40 bg-violet-400/[0.09]"
                  : "border-white/10 bg-white/[0.02] hover:border-white/20",
              )}
            >
              <div className="flex items-center gap-2">
                <Play className="h-3.5 w-3.5 text-violet-300" />
                <p className="text-[12px] font-medium text-white">Publish now</p>
              </div>
              <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
                Queue the jobs immediately. The worker picks them up in seconds.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setScheduleMode("schedule")}
              className={cn(
                "focus-ring rounded-xl border px-3.5 py-3 text-left transition",
                scheduleMode === "schedule"
                  ? "border-violet-400/40 bg-violet-400/[0.09]"
                  : "border-white/10 bg-white/[0.02] hover:border-white/20",
              )}
            >
              <div className="flex items-center gap-2">
                <CalendarClock className="h-3.5 w-3.5 text-sky-300" />
                <p className="text-[12px] font-medium text-white">Schedule</p>
              </div>
              <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
                Hold the approved jobs in a delayed queue until the chosen time.
              </p>
            </button>
          </div>

          {scheduleMode === "schedule" ? (
            <Field label="Publish at" hint="Your local time">
              <Input
                type="datetime-local"
                value={scheduledFor}
                onChange={(event) => setScheduledFor(event.target.value)}
                min={toLocalInputValue(new Date(Date.now() + 60_000))}
              />
            </Field>
          ) : null}

          <Field label="Reviewer note" hint="Optional, recorded in the audit trail">
            <Textarea
              value={approveNote}
              onChange={(event) => setApproveNote(event.target.value)}
              placeholder="Looks good — the claims are all substantiated."
              maxLength={500}
              className="min-h-[70px]"
            />
          </Field>

          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
            <Switch
              checked={simulateFailure}
              onChange={setSimulateFailure}
              label="Simulate a provider failure"
              description="Great for demos: both platform jobs fail once, then succeed on retry with exponential backoff."
            />
          </div>

          <div className="rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2.5 text-[10px] leading-relaxed text-zinc-500">
            On approval: status →{" "}
            <span className="text-zinc-300">
              {scheduleMode === "now" ? "Queued" : "Scheduled"}
            </span>
            . Jobs are created per platform with a unique{" "}
            <span className="font-mono text-zinc-400">[postId, platform]</span>{" "}
            guard, so retries can never double-publish.
          </div>
        </div>
      </Modal>

      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject this post"
        description="Rejection cancels any pending jobs and sends the post back to the writer."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setRejectOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={reject}
              loading={busy === "reject"}
              className="gap-1.5"
            >
              <XCircle className="h-3.5 w-3.5" />
              Reject post
            </Button>
          </>
        }
      >
        <Field label="Reason for rejection" hint="Shared with the author">
          <Textarea
            value={rejectReason}
            onChange={(event) => setRejectReason(event.target.value)}
            placeholder="The giveaway promises free coffee for a year without legal sign-off. Rewrite without guarantees."
            maxLength={500}
            className="min-h-[100px]"
          />
        </Field>
      </Modal>

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel this post"
        description="Cancelling withdraws the post and cancels any queued or scheduled jobs. This cannot be undone."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setCancelOpen(false)}>
              Keep post
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={cancel}
              loading={busy === "cancel"}
              className="gap-1.5"
            >
              <Ban className="h-3.5 w-3.5" />
              Cancel post
            </Button>
          </>
        }
      >
        <Field label="Reason" hint="Optional">
          <Input
            value={cancelReason}
            onChange={(event) => setCancelReason(event.target.value)}
            placeholder="Campaign paused by the client."
            maxLength={500}
          />
        </Field>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={remove}
        title="Delete this post?"
        description="This permanently removes the post, its versions, audit events and platform jobs. Only drafts, rejected and cancelled posts can be deleted."
        confirmLabel="Delete permanently"
        destructive
        loading={busy === "delete"}
      />

      <Modal
        open={autofixOpen}
        onClose={() => setAutofixOpen(false)}
        title="Apply compliance auto-fix"
        description="A deterministic rewrite that softens risky claims without calling an AI model."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setAutofixOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={autofix}
              loading={busy === "autofix"}
              className="gap-1.5"
            >
              <Wand2 className="h-3.5 w-3.5" />
              Apply fixes
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          <p className="text-[12px] text-zinc-400">
            The auto-fix will:
          </p>
          <ul className="space-y-1.5 text-[11.5px] text-zinc-400">
            {[
              "Replace absolute guarantees with softer, defensible wording",
              "Remove your workspace's banned phrases",
              "Strip fake urgency and engagement bait",
              "Normalise and de-duplicate hashtags",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
                {item}
              </li>
            ))}
          </ul>
          {report.issues.length > 0 ? (
            <div className="mt-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2">
              <p className="text-[10px] text-zinc-500">
                {report.issues.length} issue
                {report.issues.length === 1 ? "" : "s"} will be addressed.
              </p>
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span>{label}</span>
      <span className="text-right text-zinc-300">{value}</span>
    </div>
  );
}

function PlatformPreview({
  platform,
  workspaceSlug,
  title,
  caption,
  hashtags,
}: {
  platform: PlatformValue;
  workspaceSlug: string;
  title: string;
  caption: string;
  hashtags: string[];
}) {
  const Icon = platform === "INSTAGRAM" ? Instagram : Facebook;
  const meta = PLATFORM_META[platform];
  const slug = workspaceSlug.toLowerCase().replaceAll(/[^a-z0-9]+/g, "_");
  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#0a0a12]">
      <div className="flex items-center gap-2 px-3 py-2">
        <span
          className={cn(
            "flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br",
            meta.gradient,
          )}
        >
          <Icon className="h-3 w-3 text-white" />
        </span>
        <span className="truncate text-[10.5px] font-medium text-zinc-200">
          {slug}
        </span>
        <span className="ml-auto text-[9px] text-zinc-600">{meta.label}</span>
      </div>
      <div className="px-3 pb-2.5">
        <p className="line-clamp-2 text-[10px] font-semibold text-zinc-200">
          {title}
        </p>
        <p className="mt-1 line-clamp-4 whitespace-pre-line text-[9.5px] leading-relaxed text-zinc-400">
          {caption}
        </p>
        {hashtags.length ? (
          <p className="mt-1 line-clamp-1 text-[9px] text-sky-400/70">
            {hashtags.join(" ")}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function JobCard({ job }: { job: PublishJobDTO }) {
  const [open, setOpen] = useState(job.status === "FAILED");
  const Icon = job.platform === "INSTAGRAM" ? Instagram : Facebook;
  const meta = PLATFORM_META[job.platform];

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.06] px-4 py-3">
        <span
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br",
            meta.gradient,
          )}
        >
          <Icon className="h-3.5 w-3.5 text-white" />
        </span>
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-zinc-100">{meta.label}</p>
          <p className="font-mono text-[9px] text-zinc-600">
            {job.idempotencyKey}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {job.simulateFailure ? (
            <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-2 py-0.5 text-[9px] text-amber-300">
              failure simulated
            </span>
          ) : null}
          <span className="font-mono text-[9.5px] text-zinc-500">
            {job.attempts}/{job.maxAttempts} attempts
          </span>
          <JobStatusBadge status={job.status} />
        </div>
      </div>

      <div className="grid gap-2 px-4 py-3 sm:grid-cols-3">
        <JobMeta label="Queued" value={formatDateTime(job.createdAt)} />
        <JobMeta
          label="Started"
          value={job.startedAt ? formatDateTime(job.startedAt) : "—"}
        />
        <JobMeta
          label="Finished"
          value={job.finishedAt ? formatDateTime(job.finishedAt) : "—"}
        />
      </div>

      {job.providerRef ? (
        <div className="mx-4 mb-3 rounded-lg border border-emerald-400/15 bg-emerald-400/[0.04] px-3 py-2">
          <p className="text-[9px] uppercase tracking-wider text-emerald-300/70">
            Published reference
          </p>
          <p className="mt-0.5 font-mono text-[10.5px] text-emerald-200">
            {job.providerRef}
          </p>
        </div>
      ) : null}

      {job.lastError ? (
        <div className="mx-4 mb-3 rounded-lg border border-rose-400/20 bg-rose-400/[0.05] px-3 py-2">
          <p className="flex items-center gap-1.5 text-[10px] font-medium text-rose-200">
            <AlertTriangle className="h-3 w-3" />
            {job.lastErrorCode ?? "PUBLISH_FAILED"}
          </p>
          <p className="mt-1 text-[10.5px] leading-relaxed text-rose-200/75">
            {job.lastError}
          </p>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between border-t border-white/[0.06] px-4 py-2.5 text-[10.5px] text-zinc-500 transition hover:bg-white/[0.02] hover:text-zinc-300"
      >
        <span className="inline-flex items-center gap-1.5">
          <Activity className="h-3 w-3" />
          Attempt log ({job.logs.length})
        </span>
        <ChevronDown
          className={cn("h-3.5 w-3.5 transition", open && "rotate-180")}
        />
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="space-y-1 border-t border-white/[0.05] bg-black/20 px-4 py-3 font-mono">
              {job.logs.length === 0 ? (
                <p className="text-[10px] text-zinc-600">No log entries.</p>
              ) : (
                job.logs.map((log) => (
                  <div key={log.id} className="flex gap-2 text-[9.5px]">
                    <span className="shrink-0 text-zinc-600">
                      {formatDateTime(log.createdAt)}
                    </span>
                    <span
                      className={cn(
                        "w-10 shrink-0 uppercase",
                        log.level === "error"
                          ? "text-rose-400"
                          : log.level === "success"
                            ? "text-emerald-400"
                            : "text-zinc-500",
                      )}
                    >
                      {log.level}
                    </span>
                    <span
                      className={cn(
                        "min-w-0 break-words",
                        log.level === "error"
                          ? "text-rose-300/80"
                          : "text-zinc-400",
                      )}
                    >
                      {log.message}
                    </span>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </Card>
  );
}

function JobMeta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/[0.05] bg-white/[0.015] px-2.5 py-1.5">
      <p className="text-[9px] uppercase tracking-wider text-zinc-600">{label}</p>
      <p className="mt-0.5 text-[10px] text-zinc-400">{value}</p>
    </div>
  );
}
