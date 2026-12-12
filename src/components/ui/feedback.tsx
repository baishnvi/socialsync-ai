import { AlertTriangle, CheckCircle2, Info, Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-4 w-4 animate-spin", className)} />;
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "shimmer rounded-lg border border-white/[0.04] bg-white/[0.03]",
        className,
      )}
    />
  );
}

export function ProgressBar({
  value,
  className,
  tone = "from-violet-500 to-fuchsia-500",
}: {
  value: number;
  className?: string;
  tone?: string;
}) {
  return (
    <div
      className={cn(
        "h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]",
        className,
      )}
    >
      <div
        className={cn(
          "h-full rounded-full bg-gradient-to-r transition-[width] duration-700 ease-out",
          tone,
        )}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-14 text-center",
        className,
      )}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-gradient-to-br from-violet-500/20 to-cyan-500/10 text-violet-300">
        {icon ?? <Sparkles className="h-5 w-5" />}
      </div>
      <h3 className="font-display text-[15px] font-semibold text-white">
        {title}
      </h3>
      {description ? (
        <p className="mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-zinc-500">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function InlineAlert({
  variant = "info",
  title,
  children,
  className,
}: {
  variant?: "info" | "success" | "warning" | "danger";
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const styles = {
    info: {
      wrap: "border-sky-400/20 bg-sky-400/[0.06] text-sky-200",
      icon: "text-sky-300",
      Icon: Info,
    },
    success: {
      wrap: "border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-200",
      icon: "text-emerald-300",
      Icon: CheckCircle2,
    },
    warning: {
      wrap: "border-amber-400/20 bg-amber-400/[0.06] text-amber-200",
      icon: "text-amber-300",
      Icon: AlertTriangle,
    },
    danger: {
      wrap: "border-rose-400/20 bg-rose-400/[0.06] text-rose-200",
      icon: "text-rose-300",
      Icon: AlertTriangle,
    },
  }[variant];
  const Icon = styles.Icon;

  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[12.5px] leading-relaxed",
        styles.wrap,
        className,
      )}
    >
      <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", styles.icon)} />
      <div className="min-w-0">
        {title ? <div className="font-medium">{title}</div> : null}
        {children ? (
          <div className={cn(title && "mt-0.5", "text-current/80 opacity-85")}>
            {children}
          </div>
        ) : null}
      </div>
    </div>
  );
}
