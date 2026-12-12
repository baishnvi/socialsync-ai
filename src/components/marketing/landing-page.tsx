"use client";

import Link from "next/link";
import { motion } from "motion/react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bot,
  Braces,
  Check,
  CheckCircle2,
  Clock3,
  Database,
  Facebook,
  Instagram,
  Layers,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wand2,
  Zap,
} from "lucide-react";
import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";

const fadeUp = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
};

const FEATURES = [
  {
    icon: Wand2,
    title: "AI that knows your brand",
    description:
      "A multi-step generation pipeline drafts captions, hashtags, CTAs and image prompts from your business profile, audience and tone.",
    accent: "from-violet-500/25 to-fuchsia-500/5",
    iconColor: "text-violet-300",
    tag: "brief → draft → guardrail",
  },
  {
    icon: ShieldCheck,
    title: "Approval is a hard gate",
    description:
      "Content can only publish after a recorded human approval. Edits invalidate the approval automatically, and every action is logged.",
    accent: "from-emerald-500/20 to-emerald-500/0",
    iconColor: "text-emerald-300",
    tag: "approve · reject · edit",
  },
  {
    icon: RefreshCw,
    title: "Reliable background publishing",
    description:
      "Redis + BullMQ queue with exponential backoff, stale-job recovery and idempotency keys that make duplicate publishing impossible.",
    accent: "from-cyan-500/20 to-sky-500/0",
    iconColor: "text-cyan-300",
    tag: "retry · idempotent · durable",
  },
  {
    icon: BarChart3,
    title: "Operational visibility",
    description:
      "Live dashboard for queued, scheduled, processing, published and failed jobs — with per-attempt logs you can actually debug.",
    accent: "from-amber-500/20 to-orange-500/0",
    iconColor: "text-amber-300",
    tag: "jobs · attempts · audit",
  },
];

const STEPS = [
  {
    step: "01",
    icon: Sparkles,
    title: "Describe the campaign",
    text: "Topic, audience, tone and platforms. Your brand voice and banned claims are already loaded.",
  },
  {
    step: "02",
    icon: Bot,
    title: "AI drafts, guardrails check",
    text: "Structured generation, then an automated compliance pass blocks risky claims before a human ever sees it.",
  },
  {
    step: "03",
    icon: CheckCircle2,
    title: "A human approves",
    text: "Reviewers approve, reject or edit. Scheduling only unlocks after an explicit, logged approval.",
  },
  {
    step: "04",
    icon: Activity,
    title: "The queue publishes",
    text: "Jobs are processed with retries and idempotency. Every attempt is visible in the dashboard.",
  },
];

const STACK = [
  { label: "Next.js 15", icon: Braces },
  { label: "TypeScript", icon: Braces },
  { label: "PostgreSQL", icon: Database },
  { label: "Prisma ORM", icon: Layers },
  { label: "Redis + BullMQ", icon: Activity },
  { label: "Provider-agnostic AI", icon: Bot },
  { label: "Docker", icon: Lock },
];

export function LandingPage() {
  return (
    <div className="relative overflow-x-clip">
      {/* ─── Nav ─────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-white/[0.05] bg-[#06060b]/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
          <Logo />
          <nav className="hidden items-center gap-7 text-[12.5px] text-zinc-400 md:flex">
            <a href="#features" className="transition hover:text-white">
              Features
            </a>
            <a href="#workflow" className="transition hover:text-white">
              Workflow
            </a>
            <a href="#architecture" className="transition hover:text-white">
              Architecture
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm" className="gap-1.5">
                Get started
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* ─── Hero ────────────────────────────────────────────── */}
      <section className="relative">
        <div className="pointer-events-none absolute inset-0 grid-lines" />
        <div className="pointer-events-none absolute -left-32 top-10 h-80 w-80 animate-pulse-slow rounded-full bg-violet-600/20 blur-[110px]" />
        <div className="pointer-events-none absolute -right-24 top-40 h-72 w-72 animate-pulse-slow rounded-full bg-cyan-500/10 blur-[110px]" />

        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-16 lg:grid-cols-[1.02fr_0.98fr] lg:pb-28 lg:pt-24">
          <div>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-400/[0.07] px-3 py-1 text-[11px] font-medium text-violet-200"
            >
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet-400 opacity-70" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-violet-300" />
              </span>
              AI content · human approval · automated publishing
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.06 }}
              className="mt-6 font-display text-[42px] font-semibold leading-[1.04] tracking-[-0.035em] text-white sm:text-[58px] lg:text-[64px]"
            >
              From blank page
              <br />
              to <span className="text-gradient">published</span>.
              <br />
              <span className="text-zinc-500">Without the guesswork.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.14 }}
              className="mt-5 max-w-xl text-[14.5px] leading-relaxed text-zinc-400"
            >
              SocialPilot AI generates on-brand social content, routes it
              through a real approval workflow, then publishes to Facebook and
              Instagram with a reliable, retry-safe background queue.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.2 }}
              className="mt-7 flex flex-wrap items-center gap-3"
            >
              <Link href="/login">
                <Button size="lg" className="group gap-2">
                  Open the live demo
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Button>
              </Link>
              <a href="#workflow">
                <Button size="lg" variant="secondary" className="gap-2">
                  See how it works
                </Button>
              </a>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.28 }}
              className="mt-6 inline-flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 text-[11.5px] text-zinc-400"
            >
              <span className="flex items-center gap-1.5 font-medium text-zinc-200">
                <Lock className="h-3 w-3 text-emerald-400" />
                Demo workspace
              </span>
              <span className="hidden h-3 w-px bg-white/10 sm:block" />
              <span className="font-mono text-[11px] text-zinc-300">
                demo@socialpilot.ai
              </span>
              <span className="text-zinc-600">/</span>
              <span className="font-mono text-[11px] text-zinc-300">
                demo1234
              </span>
            </motion.div>

            <div className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-zinc-500">
              {[
                "Approval-first by design",
                "Idempotent publishing",
                "Automatic retries",
                "Full audit trail",
              ].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <Check className="h-3 w-3 text-emerald-400" />
                  {item}
                </span>
              ))}
            </div>
          </div>

          {/* Hero product mock */}
          <motion.div
            initial={{ opacity: 0, y: 30, rotate: 1 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ duration: 0.85, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="relative mx-auto w-full max-w-md lg:max-w-none"
          >
            <div className="absolute -inset-6 rounded-[36px] bg-gradient-to-br from-violet-500/15 via-transparent to-cyan-400/10 blur-2xl" />
            <div className="glass-strong relative overflow-hidden rounded-3xl p-3.5 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]">
              <div className="flex items-center justify-between px-1.5 pb-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-rose-400/70" />
                  <span className="h-2 w-2 rounded-full bg-amber-400/70" />
                  <span className="h-2 w-2 rounded-full bg-emerald-400/70" />
                </div>
                <div className="rounded-md border border-white/[0.07] bg-black/20 px-2 py-0.5 font-mono text-[9px] text-zinc-500">
                  socialpilot.ai/dashboard
                </div>
                <div className="w-8" />
              </div>

              <div className="rounded-2xl border border-white/[0.07] bg-[#08080f] p-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[9px] uppercase tracking-[0.14em] text-zinc-600">
                      Publishing queue
                    </p>
                    <p className="mt-0.5 font-display text-[13px] font-semibold text-white">
                      Today&apos;s content
                    </p>
                  </div>
                  <span className="flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-medium text-emerald-300">
                    <span className="h-1 w-1 animate-pulse rounded-full bg-emerald-400" />
                    worker online
                  </span>
                </div>

                <div className="mt-3 space-y-2">
                  <div className="rounded-xl border border-violet-400/15 bg-violet-500/[0.07] p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-orange-400/80 to-pink-500/80">
                          <Instagram className="h-3 w-3 text-white" />
                        </span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#2f6bff]">
                          <Facebook className="h-3 w-3 text-white" />
                        </span>
                        <p className="text-[11.5px] font-medium text-zinc-100">
                          Monsoon single-origin
                        </p>
                      </div>
                      <StatusBadge status="PUBLISHED" size="sm" />
                    </div>
                    <p className="mt-2 line-clamp-2 text-[10.5px] leading-relaxed text-zinc-400">
                      The monsoon coffees are here. ☔ This year&apos;s
                      Chikmagalur lot is floral up front, with a slow honeyed
                      finish…
                    </p>
                    <div className="mt-2 flex items-center gap-1.5 text-[9px] text-zinc-500">
                      <CheckCircle2 className="h-2.5 w-2.5 text-emerald-400" />
                      Approved by Priya · 2 platforms · 2 attempts
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] text-zinc-300">
                        Saturday cupping table
                      </p>
                      <StatusBadge status="SCHEDULED" size="sm" />
                    </div>
                    <div className="mt-2 flex items-center gap-1.5 text-[9px] text-zinc-500">
                      <Clock3 className="h-2.5 w-2.5 text-sky-400" />
                      Tomorrow · 11:00 AM · Instagram + Facebook
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: "Published", value: "12" },
                      { label: "Scheduled", value: "3" },
                      { label: "Success", value: "96%" },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-2 text-center"
                      >
                        <p className="font-display text-[15px] font-semibold text-white">
                          {stat.value}
                        </p>
                        <p className="text-[8.5px] text-zinc-500">
                          {stat.label}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-white/[0.07] bg-black/25 p-3">
                    <div className="flex items-center justify-between text-[9px] text-zinc-500">
                      <span>Generation pipeline</span>
                      <span className="text-violet-300">guardrail passed</span>
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {[
                        { label: "Campaign brief", done: true },
                        { label: "AI draft", done: true },
                        { label: "Brand-safety check", done: true },
                        { label: "Quality score · 88/100", done: true },
                      ].map((step) => (
                        <div
                          key={step.label}
                          className="flex items-center gap-2 text-[9.5px] text-zinc-400"
                        >
                          <span className="flex h-3 w-3 items-center justify-center rounded-full bg-emerald-400/15">
                            <Check className="h-2 w-2 text-emerald-400" />
                          </span>
                          {step.label}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Floating cards */}
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              className="glass absolute -left-5 bottom-24 hidden rounded-xl px-3 py-2.5 shadow-xl sm:block"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400/15">
                  <ShieldCheck className="h-3 w-3 text-emerald-300" />
                </span>
                <div>
                  <p className="text-[10px] font-medium text-white">
                    Approval required
                  </p>
                  <p className="text-[9px] text-zinc-500">0 posts bypass the gate</p>
                </div>
              </div>
            </motion.div>

            <motion.div
              animate={{ y: [0, 9, 0] }}
              transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
              className="glass absolute -right-4 top-16 hidden rounded-xl px-3 py-2.5 shadow-xl sm:block"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-cyan-400/15">
                  <RefreshCw className="h-3 w-3 text-cyan-300" />
                </span>
                <div>
                  <p className="text-[10px] font-medium text-white">
                    Retried automatically
                  </p>
                  <p className="text-[9px] text-zinc-500">
                    429 → backoff → published
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ─── Feature grid ────────────────────────────────────── */}
      <section id="features" className="relative border-t border-white/[0.06] py-20">
        <div className="mx-auto max-w-6xl px-5">
          <motion.div {...fadeUp} className="max-w-2xl">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-violet-300">
              Built for the full lifecycle
            </p>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-[38px]">
              Not a demo wrapper.
              <br />
              <span className="text-zinc-500">An actual publishing system.</span>
            </h2>
          </motion.div>

          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {FEATURES.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <motion.div
                  key={feature.title}
                  {...fadeUp}
                  transition={{ ...fadeUp.transition, delay: index * 0.05 }}
                  className="group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 transition hover:border-white/[0.14] hover:bg-white/[0.035]"
                >
                  <div
                    className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br ${feature.accent} opacity-60 blur-2xl transition group-hover:opacity-100`}
                  />
                  <div className="relative">
                    <div className="flex items-center justify-between">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
                        <Icon className={`h-4 w-4 ${feature.iconColor}`} />
                      </span>
                      <span className="rounded-full border border-white/[0.07] bg-black/20 px-2 py-0.5 font-mono text-[9px] text-zinc-500">
                        {feature.tag}
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-[15.5px] font-semibold text-white">
                      {feature.title}
                    </h3>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-zinc-400">
                      {feature.description}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── Workflow ────────────────────────────────────────── */}
      <section id="workflow" className="relative border-t border-white/[0.06] py-20">
        <div className="pointer-events-none absolute inset-0 grid-lines-soft opacity-40" />
        <div className="relative mx-auto max-w-6xl px-5">
          <motion.div {...fadeUp} className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-300">
                How it works
              </p>
              <h2 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-[38px]">
                Four steps. Zero shortcuts.
              </h2>
            </div>
            <p className="max-w-sm text-[12.5px] leading-relaxed text-zinc-500">
              Every step is persisted, observable and reversible — until a post
              is published, at which point it becomes immutable.
            </p>
          </motion.div>

          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.step}
                  {...fadeUp}
                  transition={{ ...fadeUp.transition, delay: index * 0.06 }}
                  className="relative rounded-2xl border border-white/[0.07] bg-gradient-to-b from-white/[0.035] to-transparent p-4"
                >
                  <span className="font-mono text-[10px] text-zinc-600">
                    {step.step}
                  </span>
                  <div className="mt-4 flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-violet-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-3 font-display text-[13.5px] font-semibold text-white">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-zinc-500">
                    {step.text}
                  </p>
                  {index < STEPS.length - 1 ? (
                    <span className="absolute -right-2.5 top-1/2 hidden h-px w-5 bg-gradient-to-r from-white/20 to-transparent lg:block" />
                  ) : null}
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── Architecture ────────────────────────────────────── */}
      <section id="architecture" className="border-t border-white/[0.06] py-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-[1fr_1fr] lg:items-center">
          <motion.div {...fadeUp}>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-300">
              Under the hood
            </p>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-[38px]">
              A production-shaped architecture, not a prototype.
            </h2>
            <p className="mt-4 max-w-lg text-[13px] leading-relaxed text-zinc-400">
              A typed Next.js backend, PostgreSQL with a normalised audit model,
              a dedicated worker process, and a provider abstraction that can
              swap mock publishing for the real Meta Graph API without touching
              the domain logic.
            </p>
            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {[
                {
                  title: "Durable jobs",
                  text: "BullMQ + DB fallback sweep, stale-job recovery and atomic claims.",
                },
                {
                  title: "Idempotency",
                  text: "Unique post+platform keys prevent duplicate publishing across retries.",
                },
                {
                  title: "Guardrailed AI",
                  text: "Schema-validated JSON, automatic repair and a deterministic safety net.",
                },
                {
                  title: "Test coverage",
                  text: "Unit tests for state machine, retries, compliance and idempotency.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3"
                >
                  <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-zinc-200">
                    <Zap className="h-3 w-3 text-violet-300" />
                    {item.title}
                  </p>
                  <p className="mt-1 text-[10.5px] leading-relaxed text-zinc-500">
                    {item.text}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div
            {...fadeUp}
            transition={{ ...fadeUp.transition, delay: 0.1 }}
            className="relative"
          >
            <div className="glass rounded-2xl p-5">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                <p className="text-[11px] font-medium text-zinc-300">
                  Request path
                </p>
                <span className="font-mono text-[9px] text-zinc-600">
                  TYPE-SAFE END-TO-END
                </span>
              </div>
              <div className="mt-4 space-y-2">
                {[
                  ["Studio form", "Zod validation → generation pipeline"],
                  ["Post API", "Workspace-scoped service + state machine"],
                  ["PostgreSQL", "Post ⇄ versions ⇄ events ⇄ jobs"],
                  ["BullMQ queue", "Idempotent enqueue · delayed jobs"],
                  ["Worker", "Atomic claim → provider → retry policy"],
                  ["Dashboard", "Live status, attempts and audit timeline"],
                ].map(([label, detail], index) => (
                  <div key={label} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-violet-400/20 bg-violet-400/10 font-mono text-[9px] text-violet-300">
                      {index + 1}
                    </span>
                    <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3 border-b border-white/[0.04] pb-2">
                      <span className="text-[11.5px] font-medium text-zinc-200">
                        {label}
                      </span>
                      <span className="text-right text-[9.5px] text-zinc-500">
                        {detail}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {STACK.map((tech) => (
                  <span
                    key={tech.label}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.02] px-2 py-1 text-[9.5px] text-zinc-400"
                  >
                    <tech.icon className="h-2.5 w-2.5 text-zinc-500" />
                    {tech.label}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ─── CTA ─────────────────────────────────────────────── */}
      <section className="relative border-t border-white/[0.06] py-20">
        <div className="mx-auto max-w-4xl px-5 text-center">
          <motion.div {...fadeUp}>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-[10.5px] text-zinc-400">
              <Sparkles className="h-3 w-3 text-violet-300" />
              Ready in one click
            </span>
            <h2 className="mt-5 font-display text-3xl font-semibold tracking-tight text-white sm:text-[44px]">
              Your next post is already
              <br />
              <span className="text-gradient-warm">half-written.</span>
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-[13px] leading-relaxed text-zinc-400">
              Explore the seeded workspace with published, scheduled, failed and
              pending posts — then generate, approve and publish your own.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link href="/login">
                <Button size="lg" className="gap-2">
                  Enter the demo workspace
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/register">
                <Button size="lg" variant="secondary">
                  Create your own workspace
                </Button>
              </Link>
            </div>
            <p className="mt-4 font-mono text-[10.5px] text-zinc-600">
              demo@socialpilot.ai · demo1234
            </p>
          </motion.div>
        </div>
      </section>

      <footer className="border-t border-white/[0.06] py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5">
          <Logo size="sm" />
          <p className="text-[10.5px] text-zinc-600">
            Built for the RUDRA Omniverse technical assessment · Mock publishing
            provider · {new Date().getFullYear()}
          </p>
        </div>
      </footer>
    </div>
  );
}
