"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  FileText,
  Layers,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { Card, SectionHeading } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import {
  PlatformBadge,
  QualityBadge,
  StatusBadge,
} from "@/components/ui/badge";
import { Pagination } from "@/components/ui/motion";
import { useApi } from "@/lib/client";
import { POST_STATUS_META, POST_STATUS_ORDER } from "@/lib/status";
import type { PostListResponse, PostStatusValue, PlatformValue } from "@/lib/types";
import { cn, formatDateTime, timeAgo } from "@/lib/utils";

const PAGE_SIZE = 12;

export function PostsView() {
  const router = useRouter();
  const params = useSearchParams();

  const statusParam = (params.get("status") ?? "ALL") as PostStatusValue | "ALL";
  const platformParam = (params.get("platform") ?? "ALL") as PlatformValue | "ALL";
  const sortParam = (params.get("sort") ?? "newest") as
    | "newest"
    | "oldest"
    | "scheduled";
  const pageParam = Number(params.get("page") ?? "1") || 1;
  const initialQuery = params.get("q") ?? "";

  const [search, setSearch] = useState(initialQuery);
  const [debounced, setDebounced] = useState(initialQuery);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 320);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setSearch(initialQuery);
    setDebounced(initialQuery);
  }, [initialQuery]);

  const query = useMemo(() => {
    const searchParams = new URLSearchParams();
    if (statusParam && statusParam !== "ALL") searchParams.set("status", statusParam);
    if (platformParam && platformParam !== "ALL")
      searchParams.set("platform", platformParam);
    if (debounced) searchParams.set("q", debounced);
    if (sortParam !== "newest") searchParams.set("sort", sortParam);
    if (pageParam > 1) searchParams.set("page", String(pageParam));
    searchParams.set("pageSize", String(PAGE_SIZE));
    return searchParams.toString();
  }, [statusParam, platformParam, debounced, sortParam, pageParam]);

  const { data, error, isLoading, mutate } = useApi<PostListResponse>(
    `/api/posts?${query}`,
  );

  const counts = data?.counts ?? {};
  const totalAll = Object.values(counts).reduce((sum, value) => sum + value, 0);

  function updateParam(key: string, value: string | null) {
    const next = new URLSearchParams(params.toString());
    if (!value || value === "ALL" || value === "newest" || value === "") {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    if (key !== "page") next.delete("page");
    router.replace(`/posts?${next.toString()}`, { scroll: false });
  }

  const hasFilters =
    statusParam !== "ALL" ||
    platformParam !== "ALL" ||
    sortParam !== "newest" ||
    Boolean(debounced);

  return (
    <div className="space-y-5">
      <SectionHeading
        eyebrow="Content library"
        title={
          <>
            Every post, <span className="text-gradient">every state</span>
          </>
        }
        description="Drafts, pending reviews, scheduled content, live posts and failures — all in one workspace-scoped library."
        action={
          <Link href="/studio">
            <Button size="sm" className="gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              New post
            </Button>
          </Link>
        }
      />

      {/* Status tabs */}
      <div className="hide-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        <FilterChip
          active={statusParam === "ALL"}
          onClick={() => updateParam("status", "ALL")}
          label="All posts"
          count={totalAll}
        />
        {POST_STATUS_ORDER.filter((status) => status !== "APPROVED").map(
          (status) => {
            const meta = POST_STATUS_META[status];
            return (
              <FilterChip
                key={status}
                active={statusParam === status}
                onClick={() => updateParam("status", status)}
                label={meta.label}
                count={counts[status] ?? 0}
                dot={meta.dot}
              />
            );
          },
        )}
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] px-4 py-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search titles, captions and topics…"
              className="h-9 pl-9 pr-9 text-[12px]"
              aria-label="Search posts"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-500 hover:text-white"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-500" />
            <Select
              value={platformParam}
              onChange={(event) => updateParam("platform", event.target.value)}
              className="h-9 w-[132px] text-[11.5px]"
              aria-label="Filter by platform"
            >
              <option value="ALL" className="bg-[#0c0c15]">All platforms</option>
              <option value="INSTAGRAM" className="bg-[#0c0c15]">Instagram</option>
              <option value="FACEBOOK" className="bg-[#0c0c15]">Facebook</option>
            </Select>
            <Select
              value={sortParam}
              onChange={(event) => updateParam("sort", event.target.value)}
              className="h-9 w-[138px] text-[11.5px]"
              aria-label="Sort posts"
            >
              <option value="newest" className="bg-[#0c0c15]">Recently updated</option>
              <option value="oldest" className="bg-[#0c0c15]">Oldest first</option>
              <option value="scheduled" className="bg-[#0c0c15]">By schedule</option>
            </Select>
            {hasFilters ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("");
                  router.replace("/posts", { scroll: false });
                }}
                className="gap-1 px-2 text-[11px]"
              >
                <X className="h-3 w-3" />
                Reset
              </Button>
            ) : null}
          </div>
        </div>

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
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-52" />
            ))}
          </div>
        ) : (data?.items.length ?? 0) === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title={hasFilters ? "No posts match those filters" : "No posts yet"}
              description={
                hasFilters
                  ? "Try a broader search or clear the filters to see everything in your workspace."
                  : "Generate your first piece of content in the AI Studio — the pipeline will draft it and check it for risky claims."
              }
              action={
                hasFilters ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => router.replace("/posts")}
                  >
                    Clear filters
                  </Button>
                ) : (
                  <Link href="/studio">
                    <Button size="sm" className="gap-1.5">
                      <Plus className="h-3.5 w-3.5" />
                      Open AI Studio
                    </Button>
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <>
            <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
              {data!.items.map((post, index) => (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: Math.min(index, 8) * 0.03 }}
                >
                  <Link
                    href={`/posts/${post.id}`}
                    className="focus-ring group block h-full rounded-2xl"
                  >
                    <div className="card-hover flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
                      <div className="flex items-center justify-between gap-2 border-b border-white/[0.05] px-4 py-2.5">
                        <StatusBadge status={post.status} size="sm" />
                        <div className="flex items-center gap-1.5">
                          {post.platforms.map((platform) => (
                            <PlatformBadge
                              key={platform}
                              platform={platform}
                              size="sm"
                            />
                          ))}
                          <ArrowUpRight className="ml-0.5 h-3 w-3 text-zinc-600 transition group-hover:text-violet-300" />
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col px-4 py-3">
                        <h3 className="line-clamp-2 text-[13px] font-semibold leading-snug text-zinc-100">
                          {post.title}
                        </h3>
                        <p className="mt-1.5 line-clamp-3 whitespace-pre-line text-[11px] leading-relaxed text-zinc-500">
                          {post.caption}
                        </p>

                        <div className="mt-auto space-y-2 pt-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {post.jobs.map((job) => (
                              <span
                                key={job.id}
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9px]",
                                  job.status === "PUBLISHED"
                                    ? "border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-300"
                                    : job.status === "FAILED"
                                      ? "border-rose-400/20 bg-rose-400/[0.07] text-rose-300"
                                      : "border-white/10 bg-white/[0.03] text-zinc-400",
                                )}
                              >
                                {job.platform === "INSTAGRAM" ? "IG" : "FB"} ·{" "}
                                {job.status.toLowerCase()}
                                {job.attempts > 1 ? ` · ${job.attempts}×` : ""}
                              </span>
                            ))}
                            {post.jobs.length === 0 ? (
                              <span className="text-[9.5px] text-zinc-600">
                                No platform jobs yet
                              </span>
                            ) : null}
                          </div>

                          <div className="flex items-center justify-between gap-2 border-t border-white/[0.05] pt-2 text-[9.5px] text-zinc-600">
                            <span className="inline-flex items-center gap-1">
                              {post.scheduledFor ? (
                                <>
                                  <CalendarClock className="h-2.5 w-2.5 text-sky-400" />
                                  <span suppressHydrationWarning>
                                    {timeAgo(post.scheduledFor)}
                                  </span>
                                </>
                              ) : post.publishedAt ? (
                                <>
                                  <CheckCircle2 className="h-2.5 w-2.5 text-emerald-400" />
                                  <span suppressHydrationWarning>
                                    published {timeAgo(post.publishedAt)}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Layers className="h-2.5 w-2.5" />
                                  <span suppressHydrationWarning>
                                    updated {timeAgo(post.updatedAt)}
                                  </span>
                                </>
                              )}
                            </span>
                            <div className="flex items-center gap-2">
                              {post.scheduledFor ? (
                                <span
                                  className="hidden text-zinc-500 sm:inline"
                                  suppressHydrationWarning
                                >
                                  {formatDateTime(post.scheduledFor)}
                                </span>
                              ) : null}
                              <QualityBadge score={post.qualityScore} />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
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
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  label,
  count,
  dot,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count?: number;
  dot?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition",
        active
          ? "border-violet-400/35 bg-violet-400/[0.12] text-white"
          : "border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:border-white/[0.14] hover:text-zinc-200",
      )}
    >
      {dot ? <span className={cn("h-1.5 w-1.5 rounded-full", dot)} /> : null}
      {label}
      {count !== undefined ? (
        <span
          className={cn(
            "rounded-full px-1.5 text-[9.5px] tabular-nums",
            active ? "bg-white/15 text-white" : "bg-white/[0.06] text-zinc-500",
          )}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}
