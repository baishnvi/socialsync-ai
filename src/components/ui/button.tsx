"use client";

import { Loader2 } from "lucide-react";
import { forwardRef } from "react";
import { cn } from "@/lib/utils";

type Variant =
  | "primary"
  | "secondary"
  | "ghost"
  | "outline"
  | "danger"
  | "success"
  | "magenta";

type Size = "xs" | "sm" | "md" | "lg" | "icon" | "icon-sm";

const variants: Record<Variant, string> = {
  primary:
    "bg-gradient-to-r from-violet-500 via-fuchsia-500 to-violet-500 bg-[length:200%_100%] text-white shadow-[0_12px_40px_-12px_rgba(139,92,246,0.8)] hover:bg-[position:100%_0] active:scale-[0.98]",
  secondary:
    "bg-white/[0.06] text-white border border-white/10 hover:bg-white/[0.11] hover:border-white/20",
  ghost:
    "text-zinc-300 hover:text-white hover:bg-white/[0.06]",
  outline:
    "border border-white/15 text-zinc-200 hover:bg-white/[0.06] hover:border-white/25",
  danger:
    "bg-rose-500/15 text-rose-300 border border-rose-400/25 hover:bg-rose-500/25",
  success:
    "bg-emerald-500/15 text-emerald-300 border border-emerald-400/25 hover:bg-emerald-500/25",
  magenta:
    "bg-gradient-to-r from-pink-500 to-orange-400 text-white shadow-[0_12px_40px_-14px_rgba(236,72,153,0.8)] hover:brightness-110 active:scale-[0.98]",
};

const sizes: Record<Size, string> = {
  xs: "h-7 px-2.5 text-[11px] gap-1.5 rounded-lg",
  sm: "h-8.5 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-xl",
  lg: "h-12 px-6 text-sm gap-2 rounded-xl",
  icon: "h-10 w-10 rounded-xl",
  "icon-sm": "h-8 w-8 rounded-lg",
};

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  fullWidth?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      fullWidth,
      disabled,
      children,
      ...props
    },
    ref,
  ) {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          "focus-ring inline-flex select-none items-center justify-center font-medium transition-all duration-200",
          "disabled:cursor-not-allowed disabled:opacity-50",
          variants[variant],
          sizes[size],
          fullWidth && "w-full",
          className,
        )}
        {...props}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {children}
      </button>
    );
  },
);
