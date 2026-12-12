import { Facebook, Instagram } from "lucide-react";
import {
  JOB_STATUS_META,
  PLATFORM_META,
  POST_STATUS_META,
} from "@/lib/status";
import type { JobStatusValue, PostStatusValue } from "@/lib/domain/post-machine";
import type { PlatformValue } from "@/lib/types";
import { cn } from "@/lib/utils";

export function Badge({
  children,
  className,
  tone = "border-white/10 bg-white/[0.06] text-zinc-300",
}: {
  children: React.ReactNode;
  className?: string;
  tone?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
        tone,
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({
  status,
  size = "md",
  className,
  withDot = true,
}: {
  status: PostStatusValue | string;
  size?: "sm" | "md";
  className?: string;
  withDot?: boolean;
}) {
  const meta =
    POST_STATUS_META[status as PostStatusValue] ?? {
      label: String(status),
      tone: "border-white/10 bg-white/5 text-zinc-300",
      description: "",
      dot: "bg-zinc-400",
    };
  return (
    <span
      title={meta.description}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-medium",
        size === "sm" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]",
        meta.tone,
        className,
      )}
    >
      {withDot ? (
        <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
      ) : null}
      {meta.label}
    </span>
  );
}

export function JobStatusBadge({
  status,
  className,
}: {
  status: JobStatusValue | string;
  className?: string;
}) {
  const meta =
    JOB_STATUS_META[status as JobStatusValue] ?? {
      label: String(status),
      tone: "border-white/10 bg-white/5 text-zinc-300",
      dot: "bg-zinc-400",
    };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-medium",
        meta.tone,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </span>
  );
}

export function PlatformBadge({
  platform,
  size = "md",
  showLabel = false,
  className,
}: {
  platform: PlatformValue | string;
  size?: "sm" | "md";
  showLabel?: boolean;
  className?: string;
}) {
  const meta = PLATFORM_META[platform as PlatformValue];
  const Icon = platform === "FACEBOOK" ? Facebook : Instagram;
  return (
    <span
      title={meta?.label ?? String(platform)}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.05] font-medium text-zinc-200",
        size === "sm" ? "h-6 px-1.5 text-[10px]" : "h-7 px-2 text-[11px]",
        className,
      )}
    >
      <Icon
        className={cn(
          meta?.tone ?? "text-zinc-300",
          size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5",
        )}
      />
      {showLabel ? meta?.label ?? platform : null}
    </span>
  );
}

export function PlatformIcon({
  platform,
  className,
}: {
  platform: PlatformValue | string;
  className?: string;
}) {
  const Icon = platform === "FACEBOOK" ? Facebook : Instagram;
  return <Icon className={cn("h-4 w-4", className)} />;
}

export function QualityBadge({
  score,
  className,
}: {
  score: number | null | undefined;
  className?: string;
}) {
  if (score === null || score === undefined) return null;
  const tone =
    score >= 80
      ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-300"
      : score >= 60
        ? "border-sky-400/25 bg-sky-400/10 text-sky-300"
        : score >= 40
          ? "border-amber-400/25 bg-amber-400/10 text-amber-300"
          : "border-rose-400/25 bg-rose-400/10 text-rose-300";
  return (
    <Badge tone={tone} className={cn("font-mono", className)}>
      {score}/100
    </Badge>
  );
}

export function SeverityBadge({
  severity,
}: {
  severity: "high" | "medium" | "low";
}) {
  const tone =
    severity === "high"
      ? "border-rose-400/25 bg-rose-400/10 text-rose-300"
      : severity === "medium"
        ? "border-amber-400/25 bg-amber-400/10 text-amber-300"
        : "border-sky-400/25 bg-sky-400/10 text-sky-300";
  return (
    <Badge tone={tone} className="uppercase tracking-wide">
      {severity}
    </Badge>
  );
}
