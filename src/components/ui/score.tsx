"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

function scoreColor(score: number) {
  if (score >= 80) return { stroke: "#34d399", text: "text-emerald-300" };
  if (score >= 60) return { stroke: "#38bdf8", text: "text-sky-300" };
  if (score >= 40) return { stroke: "#fbbf24", text: "text-amber-300" };
  return { stroke: "#fb7185", text: "text-rose-300" };
}

export function ScoreRing({
  score,
  size = 64,
  strokeWidth = 5,
  label,
  className,
  showNumber = true,
}: {
  score: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  className?: string;
  showNumber?: boolean;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  const [mounted, setMounted] = useState(false);
  const color = scoreColor(safeScore);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const offset = mounted
    ? circumference - (safeScore / 100) * circumference
    : circumference;

  return (
    <div
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: size, height: size }}
      aria-label={`${safeScore} out of 100`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="ring-track"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color.stroke}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="ring-progress"
          style={{ filter: `drop-shadow(0 0 6px ${color.stroke}55)` }}
        />
      </svg>
      {showNumber ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={cn(
              "font-display font-semibold leading-none",
              color.text,
            )}
            style={{ fontSize: size * 0.3 }}
          >
            {safeScore}
          </span>
          {label ? (
            <span className="mt-0.5 text-[8.5px] uppercase tracking-wider text-zinc-500">
              {label}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function CountUp({
  value,
  duration = 900,
  decimals = 0,
  prefix = "",
  suffix = "",
  className,
}: {
  value: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const [display, setDisplay] = useState(0);
  const previous = useRef(0);

  useEffect(() => {
    const from = previous.current;
    const to = value;
    previous.current = value;

    if (from === to) {
      setDisplay(to);
      return;
    }

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) {
      setDisplay(to);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(from + (to - from) * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  return (
    <span className={cn("tabular-nums", className)}>
      {prefix}
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}
