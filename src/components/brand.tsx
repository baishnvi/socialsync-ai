import Link from "next/link";
import { cn, initials } from "@/lib/utils";

export function Logo({
  size = "md",
  showText = true,
  href = "/",
  className,
}: {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  href?: string | null;
  className?: string;
}) {
  const dims = {
    sm: { box: "h-7 w-7 rounded-[9px]", icon: "h-3.5 w-3.5", text: "text-[14px]" },
    md: { box: "h-9 w-9 rounded-xl", icon: "h-[18px] w-[18px]", text: "text-[17px]" },
    lg: { box: "h-11 w-11 rounded-2xl", icon: "h-5 w-5", text: "text-xl" },
  }[size];

  const inner = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "relative flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br from-violet-500 via-fuchsia-500 to-cyan-400 shadow-[0_8px_28px_-8px_rgba(139,92,246,0.9)]",
          dims.box,
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className={cn("relative z-10 text-white", dims.icon)}
          aria-hidden="true"
        >
          <path
            d="M4 5.5 20 12 4 18.5l2.6-6.5L4 5.5Z"
            fill="currentColor"
            fillOpacity="0.95"
          />
          <path d="M6.6 12 20 12" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
        </svg>
        <span className="absolute inset-0 bg-[radial-gradient(circle_at_28%_20%,rgba(255,255,255,0.55),transparent_55%)]" />
      </span>
      {showText ? (
        <span
          className={cn(
            "font-display font-semibold tracking-tight text-white",
            dims.text,
          )}
        >
          SocialPilot
          <span className="ml-1 bg-gradient-to-r from-violet-300 to-cyan-300 bg-clip-text text-transparent">
            AI
          </span>
        </span>
      ) : null}
    </span>
  );

  if (!href) return inner;
  return (
    <Link href={href} className="focus-ring rounded-lg">
      {inner}
    </Link>
  );
}

export function Avatar({
  name,
  color = "#8b5cf6",
  size = 32,
  className,
  ring,
}: {
  name: string;
  color?: string;
  size?: number;
  className?: string;
  ring?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white",
        ring && "ring-2 ring-white/10",
        className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `linear-gradient(135deg, ${color}, ${color}88)`,
        boxShadow: `0 4px 16px -6px ${color}88`,
      }}
      title={name}
    >
      {initials(name)}
    </span>
  );
}

export function AiBadge({ live }: { live: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium",
        live
          ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-300"
          : "border-violet-400/25 bg-violet-400/10 text-violet-300",
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          live ? "bg-emerald-400" : "bg-violet-400",
        )}
      />
      {live ? "Live AI" : "Demo model"}
    </span>
  );
}
