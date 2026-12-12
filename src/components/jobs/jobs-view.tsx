"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Gauge,
  Loader2,
  RefreshCw,
  RotateCcw,
  ServerCog,
  Timer,
  XCircle,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardHeader, SectionHeading } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { Pagination } from "@/components/ui/motion";
import {
  JobStatusBadge,
  PlatformBadge,
} from "@/components/ui/badge";
import { useApi, postJson, ApiClientError } from "@/lib/client";
import { JOB_STATUS_META } from "@/lib/status";
import type { JobStatusValue, JobListResponse } from "@/lib/types";
import { cn, formatDateTime, timeAgo } from "@/lib/utils";

const PAGE_SIZE = 10;
const STATUS_TABS: (JobStatusValue | "ALL")[] = [
  "ALL",
  "SCHEDULED",
  "QUEUED",
  "PROCESSING",
  "PUBLISHED",
  "FAILED",
  "CANCELLED",
];

export function JobsView() {
  const router = useRouter();
  const params = useSearchParams();

  const statusParam = (params.get("status") ?? "ALL") as JobStatusValue | "ALL";
  const platformParam = (params.get("platform") ?? "ALL") as
    | "ALL"
    | "FACEBOOK"
    | "INSTAGRAM";
  const pageParam = Number(params.get("page") ?? "1") || 1;

  const [expanded, setExpanded] = useState<string | null>(null);
  const [retrying, setRetrying] = useState<string | null>(null);

  const query = useMemo(() => {
    const searchParams = new URLSearchParams();
    if (statusParam !== "ALL") searchParams.set("status", statusParam);
    if (platformParam !== "ALL") searchParams.set("platform", platformParam);
    searchParams.set("page", String(pageParam));
    searchParams.set("pageSize", String(PAGE_SIZE));
    return searchParams.toString();
  }, [statusParam, platformParam, pageParam]);

  const { data, error, isLoading, mutate } = useApi<JobListResponse>(
    `/api/jobs?${query}`,
    {
      refreshInterval:
        statusParam === "PROCESSING" || statusParam === "QUEUED" ? 3000 : 8000,
    },
  );

  const counts = data?.counts ?? {};
  const total = data?.metrics.total ?? 0;
  const published = counts.PUBLISHED ?? 0;
  const failed = counts.FAILED ?? 0;
  const successRate =
    published + failed === 0
      ? 100
      : Math.round((published / (published + failed)) * 100);

  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value === "ALL") next.delete(key);
    else next.set(key, value);
    if (key !== "page") next.delete("page");
    router.replace(`/jobs?${next.toString()}`, { scroll: false });
  }

  async function retryJob(id: string) {
    setRetrying(id);
    try {
      await postJson(`/api/jobs/${id}/retry`, {});
      toast.success("Job re-queued", {
        description: "The worker will retry it with the idempotency guard.",
      });
      await mutate();
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Unable to retry the job.",
      );
    } finally {
      setRetrying(null);
    }
  }

  return (
    <div className="space-y-5">
      <SectionHeading
        eyebrow="Job monitor"
        title={
          <>
            Queue, retries &amp; <span className="text-gradient">logs</span>
          </>
        }
        description="Every platform job with its attempts, backoff, error codes and provider reference. This is the operational truth of the publishing system."
        action={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => mutate()}
            className="gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard
          label="Total jobs"
          value={total}
          hint={`${counts.QUEUED ?? 0} queued · ${counts.SCHEDULED ?? 0} scheduled`}
          icon={ServerCog}
          tone="violet"
        />
        <MetricCard
          label="Success rate"
          value={`${successRate}%`}
          hint={`${published} published jobs`}
          icon={Gauge}
          tone="emerald"
        />
        <MetricCard
          label="Failed"
          value={failed}
          hint={`${counts.CANCELLED ?? 0} cancelled`}
          icon={AlertTriangle}
          tone="rose"
        />
        <MetricCard
          label="Avg attempts"
          value={data?.metrics.avgAttempts ?? 0}
          hint="Per published job"
          icon={Timer}
          tone="cyan"
        />
      </div>

      <div className="hide-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {STATUS_TABS.map((status) => {
          const active = statusParam === status;
          const meta = status === "ALL" ? null : JOB_STATUS_META[status];
          return (
            <button
              key={status}
              type="button"
              onClick={() => updateParam("status", status)}
              className={cn(
                "focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition",
                active
                  ? "border-violet-400/35 bg-violet-400/[0.12] text-white"
                  : "border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:border-white/[0.14] hover:text-zinc-200",
              )}
            >
              {meta ? (
                <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
              ) : null}
              {status === "ALL" ? "All jobs" : meta!.label}
              <span
                className={cn(
                  "rounded-full px-1.5 text-[9.5px] tabular-nums",
                  active ? "bg-white/15" : "bg-white/[0.06] text-zinc-500",
                )}
              >
                {status === "ALL" ? total : counts[status] ?? 0}
              </span>
            </button>
          );
        })}
        <div className="ml-auto flex shrink-0 items-center gap-2 pl-2">
          <Select
            value={platformParam}
            onChange={(event) => updateParam("platform", event.target.value)}
            className="h-8 w-[128px] text-[11px]"
            aria-label="Filter by platform"
          >
            <option value="ALL" className="bg-[#0c0c15]">All platforms</option>
            <option value="INSTAGRAM" className="bg-[#0c0c15]">Instagram</option>
            <option value="FACEBOOK" className="bg-[#0c0c15]">Facebook</option>
          </Select>
        </div>
      </div>

      <Card className="overflow-hidden">
        {error ? (
          <div className="px-5 py-10 text-center">
            <p className="text-[12.5px] text-rose-300">{error.message}</p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => mutate()}
              className="mt-3"
            >
              Try again
            </Button>
          </div>
        ) : isLoading && !data ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-20 w-full" />
            ))}
          </div>
        ) : (data?.items.length ?? 0) === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Activity className="h-5 w-5" />}
              title="No jobs in this view"
              description="Approve a post and the platform jobs will appear here with live status, retries and logs."
              action={
                <Link href="/approvals">
                  <Button size="sm" variant="secondary">
                    Open approvals
                  </Button>
                </Link>
              }
            />
          </div>
        ) : (
          <>
            <div className="divide-y divide-white/[0.05]">
              {data!.items.map((job, index) => {
                const isOpen = expanded === job.id;
                return (
                  <motion.div
                    key={job.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: Math.min(index, 6) * 0.03 }}
                  >
                    <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                      <PlatformBadge platform={job.platform} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/posts/${job.post.id}`}
                            className="truncate text-[12.5px] font-medium text-zinc-100 hover:text-violet-300"
                          >
                            {job.post.title}
                          </Link>
                          <JobStatusBadge status={job.status} />
                          {job.simulateFailure ? (
                            <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-1.5 py-0.5 text-[8.5px] text-amber-300">
                              simulated
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[9.5px] text-zinc-500">
                          <span className="font-mono">{job.idempotencyKey}</span>
                          <span>
                            attempt {job.attempts}/{job.maxAttempts}
                          </span>
                          <span suppressHydrationWarning>
                            created {timeAgo(job.createdAt)}
                          </span>
                          {job.finishedAt ? (
                            <span suppressHydrationWarning>
                              finished {timeAgo(job.finishedAt)}
                            </span>
                          ) : null}
                          {job.providerRef ? (
                            <span className="text-emerald-400/75">
                              ref {job.providerRef}
                            </span>
                          ) : null}
                        </div>
                        {job.lastError ? (
                          <p className="mt-1 line-clamp-1 text-[10px] text-rose-300/75">
                            {job.lastError}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2">
                        {job.status === "FAILED" ? (
                          <Button
                            size="xs"
                            onClick={() => retryJob(job.id)}
                            loading={retrying === job.id}
                            className="gap-1"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Retry
                          </Button>
                        ) : null}
                        <Link href={`/posts/${job.post.id}`}>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label="Open post"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                        <button
                          type="button"
                          onClick={() => setExpanded(isOpen ? null : job.id)}
                          className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-white/[0.05] hover:text-zinc-200"
                          aria-label={isOpen ? "Hide logs" : "Show logs"}
                          aria-expanded={isOpen}
                        >
                          <ChevronDown
                            className={cn("h-3.5 w-3.5 transition", isOpen && "rotate-180")}
                          />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-px border-y border-white/[0.04] bg-white/[0.02] sm:grid-cols-4">
                      <MetaCell label="Queued" value={formatDateTime(job.createdAt)} />
                      <MetaCell
                        label="Started"
                        value={job.startedAt ? formatDateTime(job.startedAt) : "—"}
                      />
                      <MetaCell
                        label="Next retry"
                        value={job.nextRetryAt ? formatDateTime(job.nextRetryAt) : "—"}
                      />
                      <MetaCell
                        label="Finished"
                        value={job.finishedAt ? formatDateTime(job.finishedAt) : "—"}
                      />
                    </div>

                    <AnimatePresence initial={false}>
                      {isOpen ? (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22 }}
                          className="overflow-hidden border-b border-white/[0.05] bg-black/20"
                        >
                          <div className="space-y-1 px-4 py-3 font-mono sm:px-5">
                            {job.logs.length === 0 ? (
                              <p className="text-[10px] text-zinc-600">
                                No log entries for this job yet.
                              </p>
                            ) : (
                              job.logs.map((log) => (
                                <div
                                  key={log.id}
                                  className="flex flex-wrap items-baseline gap-2 text-[9.5px]"
                                >
                                  <span className="shrink-0 text-zinc-600">
                                    {formatDateTime(log.createdAt)}
                                  </span>
                                  <span
                                    className={cn(
                                      "w-14 shrink-0 uppercase",
                                      log.level === "error"
                                        ? "text-rose-400"
                                        : log.level === "success"
                                          ? "text-emerald-400"
                                          : "text-zinc-500",
                                    )}
                                  >
                                    {log.level}
                                  </span>
                                  <span className="shrink-0 text-zinc-600">
                                    attempt {log.attempt}
                                  </span>
                                  <span
                                    className={cn(
                                      "min-w-0 flex-1 break-words",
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
                  </motion.div>
                );
              })}
            </div>

            <Pagination
              page={data!.pagination.page}
              totalPages={data!.pagination.totalPages}
              total={data!.pagination.total}
              pageSize={data!.pagination.pageSize}
              onPageChange={(page) => updateParam("page", String(page))}
            />
          </>
        )}
      </Card>

      <Card>
        <CardHeader
          title="How the queue behaves"
          subtitle="The reliability guarantees behind every job."
          icon={<Zap className="h-4 w-4" />}
        />
        <div className="grid gap-3 px-4 py-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: RefreshCw,
              title: "Exponential backoff",
              text: "5s → 15s → 45s → 2m, with jitter and a max of 4 attempts.",
            },
            {
              icon: ShieldCheckIcon,
              title: "Idempotency",
              text: "Unique post + platform keys and a provider-side cache prevent duplicates.",
            },
            {
              icon: Clock3,
              title: "Stale recovery",
              text: "Jobs stuck in processing are reclaimed by the sweep after 5 minutes.",
            },
            {
              icon: Activity,
              title: "Durable fallback",
              text: "If Redis is unavailable, a database scheduler still dispatches due jobs.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5"
              >
                <Icon className="h-3.5 w-3.5 text-violet-300" />
                <p className="mt-2 text-[11px] font-medium text-zinc-200">
                  {item.title}
                </p>
                <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
                  {item.text}
                </p>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function ShieldCheckIcon({ className }: { className?: string }) {
  return <CheckCircle2 className={className} />;
}

function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number | string;
  hint: string;
  icon: React.ElementType;
  tone: "violet" | "emerald" | "rose" | "cyan";
}) {
  const tones = {
    violet: "bg-violet-400/10 text-violet-300",
    emerald: "bg-emerald-400/10 text-emerald-300",
    rose: "bg-rose-400/10 text-rose-300",
    cyan: "bg-cyan-400/10 text-cyan-300",
  };
  return (
    <Card className="px-4 py-3.5">
      <div className="flex items-start justify-between">
        <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", tones[tone])}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className="mt-3 font-display text-[24px] font-semibold leading-none text-white">
        {value}
      </p>
      <p className="mt-1.5 text-[11px] text-zinc-300">{label}</p>
      <p className="mt-0.5 text-[9.5px] text-zinc-500">{hint}</p>
    </Card>
  );
}

function MetaCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-3 py-1.5">
      <p className="text-[8.5px] uppercase tracking-wider text-zinc-600">{label}</p>
      <p className="mt-0.5 truncate text-[9.5px] text-zinc-400">{value}</p>
    </div>
  );
}
