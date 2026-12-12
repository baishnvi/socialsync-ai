"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";

type Point = { date: string; created: number; published: number };

function smoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const current = points[i];
    const next = points[i + 1];
    const previous = points[i - 1] ?? current;
    const following = points[i + 2] ?? next;

    const cp1x = current.x + (next.x - previous.x) / 6;
    const cp1y = current.y + (next.y - previous.y) / 6;
    const cp2x = next.x - (following.x - current.x) / 6;
    const cp2y = next.y - (following.y - current.y) / 6;

    path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${next.x} ${next.y}`;
  }
  return path;
}

function shortDate(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
}

function longDate(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
}

export function VolumeChart({ data }: { data: Point[] }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const width = 720;
  const height = 236;
  const padding = { left: 32, right: 14, top: 18, bottom: 30 };

  const { createdPath, publishedPath, createdArea, publishedArea, xs, maxValue } =
    useMemo(() => {
      const max = Math.max(
        3,
        ...data.map((point) => Math.max(point.created, point.published)),
      );
      const plotWidth = width - padding.left - padding.right;
      const plotHeight = height - padding.top - padding.bottom;
      const xFor = (index: number) =>
        padding.left +
        (data.length <= 1 ? 0 : (index / (data.length - 1)) * plotWidth);
      const yFor = (value: number) =>
        padding.top + (1 - value / max) * plotHeight;

      const createdPoints = data.map((point, index) => ({
        x: xFor(index),
        y: yFor(point.created),
      }));
      const publishedPoints = data.map((point, index) => ({
        x: xFor(index),
        y: yFor(point.published),
      }));
      const bottom = padding.top + plotHeight;

      const lineFor = (points: { x: number; y: number }[]) => smoothPath(points);
      const areaFor = (points: { x: number; y: number }[]) =>
        `${smoothPath(points)} L ${points[points.length - 1]?.x ?? padding.left} ${bottom} L ${points[0]?.x ?? padding.left} ${bottom} Z`;

      return {
        createdPath: lineFor(createdPoints),
        publishedPath: lineFor(publishedPoints),
        createdArea: areaFor(createdPoints),
        publishedArea: areaFor(publishedPoints),
        xs: data.map((_, index) => xFor(index)),
        maxValue: max,
      };
    }, [data]);

  const active = hovered !== null ? data[hovered] : null;
  const activeX = hovered !== null ? xs[hovered] : null;

  return (
    <div className="relative">
      <div className="mb-2 flex flex-wrap items-center gap-4 text-[10.5px] text-zinc-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-violet-400" />
          Created
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-cyan-400" />
          Published
        </span>
        <span className="ml-auto font-mono text-[9.5px] text-zinc-600">
          14-DAY WINDOW
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        role="img"
        aria-label="Posts created and published over the last 14 days"
        onMouseLeave={() => setHovered(null)}
        onMouseMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          const ratio = (event.clientX - rect.left) / rect.width;
          const raw = ((ratio * width - padding.left) /
            (width - padding.left - padding.right)) *
            (data.length - 1);
          const index = Math.max(0, Math.min(data.length - 1, Math.round(raw)));
          setHovered(index);
        }}
      >
        <defs>
          <linearGradient id="created-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="published-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
          const y =
            padding.top +
            fraction * (height - padding.top - padding.bottom);
          const value = Math.round(maxValue * (1 - fraction));
          return (
            <g key={fraction}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.055)"
                strokeDasharray="3 5"
              />
              <text
                x={padding.left - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-zinc-600"
                fontSize="8.5"
              >
                {value}
              </text>
            </g>
          );
        })}

        <path d={createdArea} fill="url(#created-fill)" />
        <path d={publishedArea} fill="url(#published-fill)" />

        <path
          d={createdPath}
          fill="none"
          stroke="#a78bfa"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.8"
        />
        <path
          d={publishedPath}
          fill="none"
          stroke="#22d3ee"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {data.map((point, index) => {
          const step = Math.ceil(data.length / 5);
          if (index % step !== 0 && index !== data.length - 1) return null;
          return (
            <text
              key={point.date}
              x={xs[index]}
              y={height - 9}
              textAnchor="middle"
              className="fill-zinc-600"
              fontSize="8.5"
            >
              {shortDate(point.date)}
            </text>
          );
        })}

        {activeX !== null ? (
          <line
            x1={activeX}
            x2={activeX}
            y1={padding.top}
            y2={height - padding.bottom}
            stroke="rgba(255,255,255,0.16)"
            strokeDasharray="3 4"
          />
        ) : null}
      </svg>

      {active && activeX !== null ? (
        <div
          className="pointer-events-none absolute top-8 z-10 w-40 -translate-x-1/2 rounded-xl border border-white/10 bg-[#0c0c15]/95 p-2.5 shadow-xl backdrop-blur"
          style={{
            left: `${Math.min(88, Math.max(12, (activeX / width) * 100))}%`,
          }}
        >
          <p className="text-[10px] font-medium text-zinc-300">
            {longDate(active.date)}
          </p>
          <div className="mt-1.5 space-y-1">
            <div className="flex items-center justify-between text-[10px]">
              <span className="flex items-center gap-1.5 text-zinc-500">
                <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
                Created
              </span>
              <span className={cn("font-mono text-zinc-200")}>
                {active.created}
              </span>
            </div>
            <div className="flex items-center justify-between text-[10px]">
              <span className="flex items-center gap-1.5 text-zinc-500">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                Published
              </span>
              <span className="font-mono text-zinc-200">{active.published}</span>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
