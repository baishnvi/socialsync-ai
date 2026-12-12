"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock3,
  Inbox,
  Play,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardHeader, SectionHeading } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Switch, Textarea } from "@/components/ui/form";
import { EmptyState, InlineAlert, Skeleton } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";
import { ScoreRing } from "@/components/ui/score";
import {
  PlatformBadge,
  QualityBadge,
  SeverityBadge,
  StatusBadge,
} from "@/components/ui/badge";
import { useApi, postJson, ApiClientError } from "@/lib/client";
import type {
  PostListItemDTO,
  PostListResponse,
  PostDTO,
  ComplianceReport,
} from "@/lib/types";
import { cn, formatDateTime, timeAgo, toLocalInputValue } from "@/lib/utils";

export function ApprovalsView() {
  const { data, error, isLoading, mutate } = useApi<PostListResponse>(
    "/api/posts?status=PENDING_APPROVAL&pageSize=50&sort=oldest",
    { refreshInterval: 15_000 },
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<PostDTO | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [scheduleMode, setScheduleMode] = useState<"now" | "schedule">("now");
  const [scheduledFor, setScheduledFor] = useState(() => {
    const date = new Date(Date.now() + 60 * 60 * 1000);
    date.setSeconds(0, 0);
    return toLocalInputValue(date);
  });
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const items = data?.items ?? [];

  useEffect(() => {
    if (items.length === 0) {
      setSelectedId(null);
      setDetail(null);
      return;
    }
    if (!selectedId || !items.some((item) => item.id === selectedId)) {
      setSelectedId(items[0].id);
    }
  }, [items, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    setLoadingDetail(true);
    fetch(`/api/posts/${selectedId}`, { cache: "no-store" })
      .then((response) => response.json())
      .then((payload: { data?: PostDTO; error?: { message?: string } }) => {
        if (cancelled) return;
        if (payload.data) {
          setDetail(payload.data);
          setActionError(null);
        } else {
          setActionError(payload.error?.message ?? "Could not load the post.");
        }
      })
      .catch(() => {
        if (!cancelled) setActionError("Could not load the post.");
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const selected = items.find((item) => item.id === selectedId) ?? null;
  const compliance = detail?.compliance ?? null;
  const blocking = compliance?.issues.filter(
    (issue) => issue.severity === "high",
  ).length ?? 0;

  async function approve() {
    if (!selectedId) return;
    if (blocking > 0) {
      setActionError("Resolve the blocking compliance issues first.");
      return;
    }
    setBusy("approve");
    setActionError(null);
    try {
      await postJson(`/api/posts/${selectedId}/approve`, {
        mode: scheduleMode,
        scheduledFor:
          scheduleMode === "schedule"
            ? new Date(scheduledFor).toISOString()
            : undefined,
        simulateFailure,
        note: note.trim() || undefined,
      });
      toast.success(
        scheduleMode === "now" ? "Approved & queued" : "Approved & scheduled",
        { description: "The publishing queue is handling it now." },
      );
      setApproveOpen(false);
      setNote("");
      setSimulateFailure(false);
      setDetail(null);
      await mutate();
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : "Approval failed.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function reject() {
    if (!selectedId) return;
    if (reason.trim().length < 3) {
      setActionError("Add a short reason for the writer.");
      return;
    }
    setBusy("reject");
    setActionError(null);
    try {
      await postJson(`/api/posts/${selectedId}/reject`, {
        reason: reason.trim(),
      });
      toast.success("Post rejected");
      setRejectOpen(false);
      setReason("");
      setDetail(null);
      await mutate();
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : "Rejection failed.",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <SectionHeading
        eyebrow="Human-in-the-loop"
        title={
          <>
            Approval <span className="text-gradient">queue</span>
          </>
        }
        description="Nothing publishes without a decision here. Review the content, the guardrail report and the platform preview — then approve or send it back."
        action={
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-400/[0.08] px-2.5 py-1 text-[10.5px] text-amber-200">
              <Clock3 className="h-3 w-3" />
              {items.length} waiting
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => mutate()}
              className="gap-1.5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>
        }
      />

      {error ? (
        <InlineAlert variant="danger" title="Could not load the queue">
          {error.message}
        </InlineAlert>
      ) : null}

      {actionError ? (
        <InlineAlert variant="danger">{actionError}</InlineAlert>
      ) : null}

      {isLoading && !data ? (
        <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <div className="p-6">
            <EmptyState
              icon={<CheckCircle2 className="h-5 w-5" />}
              title="Queue is clear"
              description="Every submitted post has been reviewed. New submissions will appear here automatically."
              action={
                <Link href="/studio">
                  <Button size="sm" variant="secondary" className="gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    Generate a post
                  </Button>
                </Link>
              }
            />
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
          {/* Queue list */}
          <div className="space-y-2">
            <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
              Waiting for review
            </p>
            {items.map((item, index) => (
              <motion.button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.03 }}
                className={cn(
                  "focus-ring w-full rounded-xl border px-3.5 py-3 text-left transition",
                  selectedId === item.id
                    ? "border-violet-400/35 bg-violet-400/[0.08]"
                    : "border-white/[0.07] bg-white/[0.02] hover:border-white/[0.14] hover:bg-white/[0.035]",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-2 text-[12px] font-medium leading-snug text-zinc-100">
                    {item.title}
                  </p>
                  {item.qualityScore !== null && item.qualityScore !== undefined ? (
                    <QualityBadge score={item.qualityScore} />
                  ) : null}
                </div>
                <p className="mt-1 line-clamp-2 text-[10.5px] leading-relaxed text-zinc-500">
                  {item.caption}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex gap-1">
                    {item.platforms.map((platform) => (
                      <PlatformBadge key={platform} platform={platform} size="sm" />
                    ))}
                  </div>
                  <span className="text-[9px] text-zinc-600" suppressHydrationWarning>
                    {timeAgo(item.updatedAt)}
                  </span>
                </div>
              </motion.button>
            ))}
          </div>

          {/* Review panel */}
          <div className="min-w-0">
            {loadingDetail && !detail ? (
              <Skeleton className="h-[520px]" />
            ) : !detail || !selected ? (
              <Card className="h-full">
                <div className="flex h-full min-h-[320px] flex-col items-center justify-center p-8 text-center">
                  <Inbox className="h-7 w-7 text-zinc-600" />
                  <p className="mt-3 text-[12.5px] text-zinc-400">
                    Select a post to review
                  </p>
                </div>
              </Card>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={detail.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-4"
                >
                  <Card>
                    <CardHeader
                      title={detail.title}
                      subtitle={`${detail.topic} · submitted ${timeAgo(detail.updatedAt)}`}
                      icon={<ShieldCheck className="h-4 w-4" />}
                      action={
                        <Link
                          href={`/posts/${detail.id}`}
                          className="inline-flex items-center gap-1 text-[10.5px] text-violet-300 hover:text-violet-200"
                        >
                          Open full view
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      }
                    />

                    <div className="space-y-4 px-5 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={detail.status} />
                        {detail.platforms.map((platform) => (
                          <PlatformBadge
                            key={platform}
                            platform={platform}
                            showLabel
                            size="sm"
                          />
                        ))}
                        <QualityBadge score={detail.qualityScore} />
                        <span className="ml-auto inline-flex items-center gap-1.5 text-[10px] text-zinc-500">
                          <Clock3 className="h-3 w-3" />
                          Awaiting decision
                        </span>
                      </div>

                      <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3.5">
                        <p className="caption-body text-[12.5px] leading-[1.7] text-zinc-200">
                          {detail.caption}
                        </p>
                        {detail.hashtags.length ? (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {detail.hashtags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded border border-sky-400/15 bg-sky-400/[0.05] px-1.5 py-0.5 font-mono text-[9.5px] text-sky-300/80"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        ) : null}
                        {detail.cta ? (
                          <p className="mt-3 text-[11px] font-medium text-violet-300">
                            {detail.cta}
                          </p>
                        ) : null}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
                        <div className="flex flex-col items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
                          <ScoreRing
                            score={compliance?.score ?? detail.qualityScore ?? 0}
                            size={72}
                            label="score"
                          />
                          <span className="text-[9.5px] text-zinc-500">
                            quality score
                          </span>
                        </div>
                        <div className="space-y-2">
                          {(compliance?.issues ?? []).length === 0 ? (
                            <div className="flex h-full items-start gap-2 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.05] px-3 py-3">
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                              <div>
                                <p className="text-[11.5px] font-medium text-emerald-200">
                                  Guardrail clear
                                </p>
                                <p className="mt-0.5 text-[10.5px] leading-relaxed text-emerald-200/65">
                                  No risky claims or banned phrases detected. Safe
                                  to approve.
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              {compliance!.issues.slice(0, 4).map((issue) => (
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
                                    <p className="mt-1 font-mono text-[9px] text-rose-300/70">
                                      “{issue.match}”
                                    </p>
                                  ) : null}
                                </div>
                              ))}
                            </div>
                          )}
                          {blocking > 0 ? (
                            <div className="flex items-center gap-1.5 rounded-lg border border-rose-400/20 bg-rose-400/[0.05] px-2.5 py-2 text-[10px] text-rose-200/80">
                              <ShieldAlert className="h-3 w-3 shrink-0" />
                              {blocking} blocking issue
                              {blocking === 1 ? "" : "s"} — approval is disabled
                              until fixed.
                            </div>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3.5">
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setRejectOpen(true)}
                          className="gap-1.5"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </Button>
                        <div className="flex flex-wrap gap-2">
                          <Link href={`/posts/${detail.id}`}>
                            <Button variant="secondary" size="sm" className="gap-1.5">
                              <CalendarClock className="h-3.5 w-3.5" />
                              Edit first
                            </Button>
                          </Link>
                          <Button
                            size="sm"
                            onClick={() => setApproveOpen(true)}
                            disabled={blocking > 0}
                            className="gap-1.5"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Approve
                          </Button>
                        </div>
                      </div>
                    </div>
                  </Card>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Card>
                      <div className="px-4 py-3">
                        <p className="text-[9.5px] uppercase tracking-wider text-zinc-600">
                          Submission
                        </p>
                        <p className="mt-1 text-[11px] text-zinc-300">
                          {detail.createdBy?.name ?? "Author"} ·{" "}
                          <span suppressHydrationWarning>
                            {timeAgo(detail.updatedAt)}
                          </span>
                        </p>
                        <p className="mt-1 text-[10px] text-zinc-500">
                          Version v{detail.version} ·{" "}
                          {detail.versions.length} recorded version
                          {detail.versions.length === 1 ? "" : "s"}
                        </p>
                      </div>
                    </Card>
                    <Card>
                      <div className="px-4 py-3">
                        <p className="text-[9.5px] uppercase tracking-wider text-zinc-600">
                          If approved
                        </p>
                        <p className="mt-1 text-[11px] text-zinc-300">
                          {detail.platforms.length} platform job
                          {detail.platforms.length === 1 ? "" : "s"}
                        </p>
                        <p className="mt-1 text-[10px] text-zinc-500">
                          Idempotency keys prevent any double-publish on retries.
                        </p>
                      </div>
                    </Card>
                  </div>
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        </div>
      )}

      {/* Approve modal */}
      <Modal
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        title="Approve & publish"
        description={
          detail
            ? `${detail.title} · ${detail.platforms.length} platform${detail.platforms.length === 1 ? "" : "s"}`
            : undefined
        }
        size="lg"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setApproveOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={approve}
              loading={busy === "approve"}
              disabled={blocking > 0}
              className="gap-1.5"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {scheduleMode === "now" ? "Approve & queue" : "Approve & schedule"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setScheduleMode("now")}
              className={cn(
                "focus-ring rounded-xl border px-3.5 py-3 text-left transition",
                scheduleMode === "now"
                  ? "border-violet-400/40 bg-violet-400/[0.09]"
                  : "border-white/10 bg-white/[0.02]",
              )}
            >
              <div className="flex items-center gap-2">
                <Play className="h-3.5 w-3.5 text-violet-300" />
                <p className="text-[12px] font-medium text-white">Publish now</p>
              </div>
              <p className="mt-1 text-[10px] text-zinc-500">
                Enqueue immediately for the worker.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setScheduleMode("schedule")}
              className={cn(
                "focus-ring rounded-xl border px-3.5 py-3 text-left transition",
                scheduleMode === "schedule"
                  ? "border-violet-400/40 bg-violet-400/[0.09]"
                  : "border-white/10 bg-white/[0.02]",
              )}
            >
              <div className="flex items-center gap-2">
                <CalendarClock className="h-3.5 w-3.5 text-sky-300" />
                <p className="text-[12px] font-medium text-white">Schedule</p>
              </div>
              <p className="mt-1 text-[10px] text-zinc-500">
                Publish at a chosen local time.
              </p>
            </button>
          </div>

          {scheduleMode === "schedule" ? (
            <Field label="Publish at">
              <Input
                type="datetime-local"
                value={scheduledFor}
                onChange={(event) => setScheduledFor(event.target.value)}
                min={toLocalInputValue(new Date(Date.now() + 60_000))}
              />
            </Field>
          ) : null}

          <Field label="Reviewer note" hint="Optional">
            <Textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Approved — every claim has a proof point."
              maxLength={500}
              className="min-h-[70px]"
            />
          </Field>

          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
            <Switch
              checked={simulateFailure}
              onChange={setSimulateFailure}
              label="Simulate a provider failure"
              description="Fails the first attempt so you can watch exponential-backoff retries in the job monitor."
            />
          </div>
        </div>
      </Modal>

      {/* Reject modal */}
      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject this submission"
        description="The writer will see your reason in the audit trail and can resubmit."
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
              Reject
            </Button>
          </>
        }
      >
        <Field label="Reason" hint="Shared with the author">
          <Textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="This makes an unverifiable health claim. Rephrase it as an experience."
            maxLength={500}
            className="min-h-[100px]"
          />
        </Field>
      </Modal>
    </div>
  );
}
