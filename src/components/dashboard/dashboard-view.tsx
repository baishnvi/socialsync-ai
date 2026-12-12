"use client";

import Link from "next/link";
import { motion } from "motion/react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  Clock3,
  FileText,
  Layers,
  Pencil,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Wand2,
  XCircle,
  Zap,
} from "lucide-react";
import { Card, CardHeader, SectionHeading } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { InlineAlert, Skeleton } from "@/components/ui/feedback";
import { CountUp } from "@/components/ui/score";
import {
  JobStatusBadge,
  PlatformBadge,
  StatusBadge,
} from "@/components/ui/badge";
import { VolumeChart } from "@/components/dashboard/volume-chart";
import { useApi } from "@/lib/client";
import { DASHBOARD_PIPELINE, POST_STATUS_META } from "@/lib/status";
import type { DashboardData, PostStatusValue } from "@/lib/types";
import { cn, timeAgo } from "@/lib/utils";

const ACTION_ICON: Record<
  string,
  { icon: React.ElementType; className: string }
> = {
  APPROVED: { icon: CheckCircle2, className: "text-emerald-300 bg-emerald-400/10" },
  REJECTED: { icon: XCircle, className: "text-rose-300 bg-rose-400/10" },
  PUBLISHED: { icon: Send, className: "text-emerald-300 bg-emerald-400/10" },
  PUBLISHING_STARTED: { icon: Activity, className: "text-cyan-300 bg-cyan-400/10" },
  RETRY_REQUESTED: { icon: RefreshCw, className: "text-amber-300 bg-amber-400/10" },
  SUBMITTED: { icon: FileText, className: "text-sky-300 bg-sky-400/10" },
  RESUBMITTED: { icon: FileText, className: "text-sky-300 bg-sky-400/10" },
  SCHEDULED: { icon: Clock3, className: "text-sky-300 bg-sky-400/10" },
  EDITED: { icon: Pencil, className: "text-zinc-300 bg-white/10" },
  CANCELLED: { icon: Ban, className: "text-zinc-400 bg-white/[0.06]" },
  REGENERATED: { icon: Wand2, className: "text-violet-300 bg-violet-400/10" },
};

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  iconClass,
  glow,
  href,
  index,
}: {
  label: string;
  value: number;
  sub: string;
  icon: React.ElementType;
  iconClass: string;
  glow: string;
  href: string;
  index: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: index * 0.06 }}
    >
      <Link href={href} className="focus-ring block rounded-2xl">
        <Card hover className="relative overflow-hidden p-4">
          <div
            className={cn(
              "pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full blur-2xl",
              glow,
            )}
          />
          <div className="relative">
            <div className="flex items-start justify-between">
              <span
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-lg border border-white/10",
                  iconClass,
                )}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-zinc-600 transition group-hover:text-zinc-300" />
            </div>
            <p className="mt-4 font-display text-[30px] font-semibold leading-none text-white">
              <CountUp value={value} />
            </p>
            <p className="mt-2 text-[11.5px] font-medium text-zinc-300">
              {label}
            </p>
            <p className="mt-0.5 text-[10px] text-zinc-500">{sub}</p>
          </div>
        </Card>
      </Link>
    </motion.div>
  );
}

function HealthRow({
  label,
  value,
  ok,
  detail,
}: {
  label: string;
  value: string;
  ok: boolean | null;
  detail?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-white/[0.05] py-2.5 last:border-0">
      <div className="min-w-0">
        <p className="text-[11px] text-zinc-400">{label}</p>
        <p className="mt-0.5 truncate text-[11.5px] font-medium text-zinc-200">
          {value}
        </p>
        {detail ? (
          <p className="mt-0.5 truncate text-[9.5px] text-zinc-600">{detail}</p>
        ) : null}
      </div>
      <span
        className={cn(
          "mt-1 flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-medium",
          ok === null
            ? "border-zinc-500/20 bg-zinc-500/10 text-zinc-400"
            : ok
              ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
              : "border-amber-400/20 bg-amber-400/10 text-amber-300",
        )}
      >
        <span
          className={cn(
            "h-1 w-1 rounded-full",
            ok === null ? "bg-zinc-400" : ok ? "bg-emerald-400" : "bg-amber-400",
          )}
        />
        {ok === null ? "info" : ok ? "online" : "degraded"}
      </span>
    </div>
  );
}

export function DashboardView({
  initialData,
  user,
  workspaceName,
}: {
  initialData: DashboardData;
  user: { name: string };
  workspaceName: string;
}) {
  const { data, error, isLoading, mutate } = useApi<DashboardData>(
    "/api/dashboard",
    { fallbackData: initialData, refreshInterval: 8000 },
  );

  const dashboard = data ?? initialData;
  const first = user.name.split(" ")[0];

  if (error && !data) {
    return (
      <InlineAlert variant="danger" title="Could not load the dashboard">
        {error.message}{" "}
        <button
          type="button"
          onClick={() => mutate()}
          className="underline underline-offset-2"
        >
          Retry
        </button>
      </InlineAlert>
    );
  }

  if (isLoading && !dashboard) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 w-full" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-36" />
          ))}
        </div>
        <Skeleton className="h-40 w-full" />
        <div className="grid gap-3 lg:grid-cols-3">
          <Skeleton className="h-72 lg:col-span-2" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  const pipelineCounts: Record<PostStatusValue, number> = {
    DRAFT: dashboard.counts.draft,
    PENDING_APPROVAL: dashboard.counts.pendingApproval,
    APPROVED: dashboard.counts.approved,
    REJECTED: dashboard.counts.rejected,
    SCHEDULED: dashboard.counts.scheduled,
    QUEUED: dashboard.counts.queued,
    PROCESSING: dashboard.counts.processing,
    PUBLISHED: dashboard.counts.published,
    PARTIALLY_PUBLISHED: dashboard.counts.partiallyPublished,
    FAILED: dashboard.counts.failed,
    CANCELLED: dashboard.counts.cancelled,
  };

  return (
    <div className="space-y-5">
      <SectionHeading
        eyebrow={workspaceName}
        title={
          <>
            Welcome back, <span className="text-gradient">{first}</span>
          </>
        }
        description="Your content pipeline at a glance. Everything here reflects real jobs, real approvals and real state — not mock numbers."
        action={
          <>
            {dashboard.counts.pendingApproval > 0 ? (
              <Link href="/approvals">
                <Button variant="secondary" size="sm" className="gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
                  Review {dashboard.counts.pendingApproval}
                </Button>
              </Link>
            ) : null}
            <Link href="/studio">
              <Button size="sm" className="gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                Generate post
              </Button>
            </Link>
          </>
        }
      />

      {dashboard.counts.pendingApproval > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/15 bg-gradient-to-r from-amber-400/[0.07] to-transparent px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-400/10 text-amber-300">
              <ShieldCheck className="h-3.5 w-3.5" />
            </span>
            <p className="text-[12px] text-zinc-300">
              <span className="font-medium text-amber-200">
                {dashboard.counts.pendingApproval} post
                {dashboard.counts.pendingApproval === 1 ? "" : "s"}
              </span>{" "}
              waiting for a human decision. Publishing stays locked until then.
            </p>
          </div>
          <Link
            href="/approvals"
            className="text-[11px] font-medium text-amber-200 hover:text-amber-100"
          >
            Open approval queue →
          </Link>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          index={0}
          label="Total posts"
          value={dashboard.counts.totalPosts}
          sub={`${dashboard.counts.draft} drafts · ${dashboard.counts.rejected} rejected`}
          icon={Layers}
          iconClass="bg-violet-400/10 text-violet-300"
          glow="bg-violet-500/25"
          href="/posts"
        />
        <StatCard
          index={1}
          label="Scheduled posts"
          value={dashboard.counts.scheduled}
          sub={
            dashboard.upcoming[0]
              ? `Next: ${timeAgo(dashboard.upcoming[0].scheduledFor)}`
              : "Nothing scheduled yet"
          }
          icon={Clock3}
          iconClass="bg-sky-400/10 text-sky-300"
          glow="bg-sky-500/25"
          href="/posts?status=SCHEDULED"
        />
        <StatCard
          index={2}
          label="Published posts"
          value={dashboard.counts.published}
          sub={`${dashboard.jobs.published} platform jobs live`}
          icon={CheckCircle2}
          iconClass="bg-emerald-400/10 text-emerald-300"
          glow="bg-emerald-500/25"
          href="/posts?status=PUBLISHED"
        />
        <StatCard
          index={3}
          label="Failed jobs"
          value={dashboard.jobs.failed}
          sub={`${dashboard.jobs.successRate}% job success rate`}
          icon={AlertTriangle}
          iconClass="bg-rose-400/10 text-rose-300"
          glow="bg-rose-500/25"
          href="/jobs?status=FAILED"
        />
      </div>

      {/* Pipeline */}
      <Card className="overflow-hidden">
        <CardHeader
          title="Publishing lifecycle"
          subtitle="Every post must pass through approval before it can enter the queue."
          icon={<Zap className="h-4 w-4" />}
          action={
            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[10px] text-zinc-400">
              {dashboard.jobs.total} platform jobs
            </span>
          }
        />
        <div className="grid grid-cols-2 divide-y divide-white/[0.05] sm:grid-cols-3 sm:divide-y-0 lg:grid-cols-6 lg:divide-x">
          {DASHBOARD_PIPELINE.map((status, index) => {
            const meta = POST_STATUS_META[status];
            return (
              <Link
                key={status}
                href={`/posts?status=${status}`}
                className="group relative flex items-center gap-2.5 px-4 py-3.5 transition hover:bg-white/[0.03]"
              >
                <span
                  className={cn(
                    "h-2 w-2 shrink-0 rounded-full ring-4 ring-white/[0.02]",
                    meta.dot,
                  )}
                />
                <div className="min-w-0">
                  <p className="font-display text-lg font-semibold leading-none text-white">
                    {pipelineCounts[status] ?? 0}
                  </p>
                  <p className="mt-1 truncate text-[10px] text-zinc-500">
                    {meta.label}
                  </p>
                </div>
                {index < DASHBOARD_PIPELINE.length - 1 ? (
                  <span className="ml-auto hidden text-zinc-700 lg:block">›</span>
                ) : null}
              </Link>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Publishing activity"
            subtitle="Content created vs posts that actually went live, last 14 days."
            icon={<Activity className="h-4 w-4" />}
            action={
              <span className="font-mono text-[10px] text-zinc-500">
                {dashboard.volume.reduce((sum, day) => sum + day.published, 0)}{" "}
                published
              </span>
            }
          />
          <div className="px-4 pb-4 pt-3 sm:px-5">
            <VolumeChart data={dashboard.volume} />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="System health"
            subtitle="Live worker, queue and AI provider status."
            icon={<Activity className="h-4 w-4" />}
            action={
              <Link
                href="/jobs"
                className="text-[10.5px] font-medium text-violet-300 hover:text-violet-200"
              >
                Jobs →
              </Link>
            }
          />
          <div className="px-5 py-1">
            <HealthRow
              label="Background worker"
              value={
                dashboard.health.workerOnline
                  ? "Running"
                  : "Waiting for worker"
              }
              ok={dashboard.health.workerOnline}
              detail={
                dashboard.health.workerLastSeen
                  ? `last heartbeat ${timeAgo(dashboard.health.workerLastSeen)} · ${dashboard.health.workerQueueMode ?? "unknown"} mode`
                  : "Start the worker to process jobs"
              }
            />
            <HealthRow
              label="Queue"
              value={
                dashboard.health.queue.connected
                  ? "Redis + BullMQ"
                  : "Database scheduler"
              }
              ok={
                dashboard.health.queue.configured
                  ? dashboard.health.queue.connected
                  : null
              }
              detail={
                dashboard.health.queue.connected
                  ? `${dashboard.health.queue.counts.waiting ?? 0} waiting · ${dashboard.health.queue.counts.delayed ?? 0} delayed`
                  : dashboard.health.queue.error ??
                    "Fallback mode — jobs still publish with retries"
              }
            />
            <HealthRow
              label="AI provider"
              value={dashboard.health.ai.label}
              ok={dashboard.health.ai.live}
              detail={
                dashboard.health.ai.live
                  ? "Live model generation enabled"
                  : "Local demo model — add an API key for live generation"
              }
            />
            <HealthRow
              label="Publishing provider"
              value="Mock Social Provider"
              ok={null}
              detail={`Simulated latency + ${Math.round(
                dashboard.health.publishing.failureRate * 100,
              )}% failure rate · Facebook & Instagram`}
            />
          </div>
          <div className="border-t border-white/[0.06] px-4 py-3">
            <div className="flex items-center gap-2 rounded-lg bg-white/[0.025] px-2.5 py-2 text-[10px] text-zinc-500">
              <ShieldCheck className="h-3 w-3 shrink-0 text-emerald-400" />
              Approval gate enforced at the worker level
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Recent posts"
            subtitle="The latest content across your workspace."
            icon={<FileText className="h-4 w-4" />}
            action={
              <Link
                href="/posts"
                className="text-[10.5px] font-medium text-violet-300 hover:text-violet-200"
              >
                View all →
              </Link>
            }
          />
          <div className="divide-y divide-white/[0.05]">
            {dashboard.recentPosts.length === 0 ? (
              <div className="px-5 py-8 text-center text-[12px] text-zinc-500">
                No posts yet. Generate your first one in the AI Studio.
              </div>
            ) : (
              dashboard.recentPosts.map((post) => (
                <Link
                  key={post.id}
                  href={`/posts/${post.id}`}
                  className="flex items-center gap-3 px-4 py-3 transition hover:bg-white/[0.025] sm:px-5"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03]">
                    <Layers className="h-3.5 w-3.5 text-zinc-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium text-zinc-200">
                      {post.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-500">
                      {post.platforms.map((platform) => (
                        <PlatformBadge
                          key={platform}
                          platform={platform}
                          size="sm"
                        />
                      ))}
                      <span suppressHydrationWarning>
                        updated {timeAgo(post.updatedAt)}
                      </span>
                      {post.scheduledFor ? (
                        <span className="text-sky-400/80">
                          · {timeAgo(post.scheduledFor)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {post.qualityScore ? (
                      <span className="hidden font-mono text-[10px] text-zinc-500 sm:block">
                        {post.qualityScore}/100
                      </span>
                    ) : null}
                    <StatusBadge status={post.status} size="sm" />
                  </div>
                </Link>
              ))
            )}
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Up next"
              subtitle="Approved and scheduled for publishing."
              icon={<Clock3 className="h-4 w-4" />}
              action={
                <Link
                  href="/posts?status=SCHEDULED"
                  className="text-[10.5px] font-medium text-violet-300 hover:text-violet-200"
                >
                  All →
                </Link>
              }
            />
            <div className="divide-y divide-white/[0.05]">
              {dashboard.upcoming.length === 0 ? (
                <div className="px-5 py-6 text-center text-[11.5px] text-zinc-500">
                  No scheduled posts. Approve a post to schedule it.
                </div>
              ) : (
                dashboard.upcoming.map((post) => (
                  <Link
                    key={post.id}
                    href={`/posts/${post.id}`}
                    className="block px-5 py-3 transition hover:bg-white/[0.025]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[12px] font-medium text-zinc-200">
                        {post.title}
                      </p>
                      <div className="flex shrink-0 gap-1">
                        {post.platforms.map((platform) => (
                          <PlatformBadge
                            key={platform}
                            platform={platform}
                            size="sm"
                          />
                        ))}
                      </div>
                    </div>
                    <p
                      className="mt-1.5 text-[10.5px] text-sky-300/80"
                      suppressHydrationWarning
                    >
                      {timeAgo(post.scheduledFor)}
                    </p>
                  </Link>
                ))
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Queue snapshot"
              subtitle="Platform jobs by status."
              icon={<Activity className="h-4 w-4" />}
            />
            <div className="grid grid-cols-2 gap-2 p-4">
              {[
                { label: "Queued", value: dashboard.jobs.queued },
                { label: "Scheduled", value: dashboard.jobs.scheduled },
                { label: "Processing", value: dashboard.jobs.processing },
                { label: "Failed", value: dashboard.jobs.failed },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2"
                >
                  <p className="font-display text-lg font-semibold text-white">
                    {item.value}
                  </p>
                  <p className="text-[9.5px] text-zinc-500">{item.label}</p>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-white/[0.06] px-4 py-2.5 text-[10px] text-zinc-500">
              <span>Avg attempts / published job</span>
              <span className="font-mono text-zinc-300">
                {dashboard.jobs.avgAttempts}
              </span>
            </div>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Approval & publishing activity"
          subtitle="A chronological audit trail of every important action."
          icon={<ShieldCheck className="h-4 w-4" />}
          action={
            <button
              type="button"
              onClick={() => mutate()}
              className="inline-flex items-center gap-1.5 text-[10.5px] text-zinc-500 transition hover:text-zinc-200"
            >
              <RefreshCw className="h-3 w-3" />
              Refresh
            </button>
          }
        />
        <div className="px-4 py-3 sm:px-5">
          {dashboard.activity.length === 0 ? (
            <p className="py-4 text-center text-[12px] text-zinc-500">
              No activity yet.
            </p>
          ) : (
            <div className="space-y-0">
              {dashboard.activity.map((event, index) => {
                const config = ACTION_ICON[event.action] ?? {
                  icon: Activity,
                  className: "text-zinc-300 bg-white/10",
                };
                const Icon = config.icon;
                return (
                  <div key={event.id} className="relative flex gap-3 pb-3.5 last:pb-0">
                    {index < dashboard.activity.length - 1 ? (
                      <span className="absolute left-[13px] top-7 h-[calc(100%-1.4rem)] w-px bg-white/[0.06]" />
                    ) : null}
                    <span
                      className={cn(
                        "relative z-10 mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/[0.06]",
                        config.className,
                      )}
                    >
                      <Icon className="h-3 w-3" />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <p className="text-[11.5px] text-zinc-300">
                        <span className="font-medium text-white">
                          {event.actorName}
                        </span>{" "}
                        <span className="text-zinc-500">
                          {event.action.toLowerCase().replaceAll("_", " ")}
                        </span>{" "}
                        <Link
                          href={`/posts/${event.post.id}`}
                          className="font-medium text-zinc-200 hover:text-violet-300"
                        >
                          {event.post.title}
                        </Link>
                      </p>
                      <span
                        className="text-[9.5px] text-zinc-600"
                        suppressHydrationWarning
                      >
                        {timeAgo(event.createdAt)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-[10px] text-zinc-500">
        <span className="inline-flex items-center gap-1.5">
          <StatusBadge status="PROCESSING" size="sm" withDot={false} />
          Live refresh every 8 seconds
        </span>
        <span>
          Auto-refresh paused when the tab is hidden · worker heartbeat monitored
        </span>
      </div>
    </div>
  );
}
