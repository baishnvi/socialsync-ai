import Link from "next/link";
import {
  CheckCircle2,
  Clock3,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { Logo } from "@/components/brand";

export function AuthShell({
  children,
  mode,
}: {
  children: React.ReactNode;
  mode: "login" | "register";
}) {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 grid-lines opacity-60" />
      <div className="pointer-events-none absolute -left-24 top-0 h-96 w-96 animate-pulse-slow rounded-full bg-violet-600/20 blur-[120px]" />
      <div className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 animate-pulse-slow rounded-full bg-cyan-500/10 blur-[120px]" />

      <div className="relative mx-auto grid min-h-screen w-full max-w-6xl lg:grid-cols-2">
        {/* Brand panel */}
        <div className="relative hidden flex-col justify-between px-10 py-10 lg:flex xl:px-14">
          <Logo size="md" />

          <div className="max-w-md">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-400/[0.07] px-3 py-1 text-[10.5px] font-medium text-violet-200">
              <Sparkles className="h-3 w-3" />
              AI content · approval · publishing
            </div>
            <h1 className="mt-5 font-display text-[34px] font-semibold leading-[1.1] tracking-tight text-white xl:text-[40px]">
              Everything between an idea and a{" "}
              <span className="text-gradient">published post.</span>
            </h1>
            <p className="mt-4 text-[13px] leading-relaxed text-zinc-400">
              Generate on-brand content, keep a human in the loop, and let a
              durable queue handle the publishing — with retries, idempotency
              and a full audit trail.
            </p>

            <div className="mt-8 space-y-2.5">
              {[
                {
                  icon: ShieldCheck,
                  title: "Approval is mandatory",
                  text: "Nothing publishes without a recorded human review.",
                },
                {
                  icon: Zap,
                  title: "Retry-safe by design",
                  text: "Exponential backoff + idempotency keys on every job.",
                },
                {
                  icon: Clock3,
                  title: "Scheduled publishing",
                  text: "Queue jobs now or at a precise future time.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3"
                >
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-violet-300">
                    <item.icon className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="text-[12px] font-medium text-zinc-200">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      {item.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8 rounded-xl border border-white/[0.07] bg-gradient-to-br from-white/[0.045] to-transparent p-4">
              <p className="text-[12px] leading-relaxed text-zinc-300">
                “The approval trail and per-attempt job logs are the parts I
                trust most. We can see exactly what was approved, by whom, and
                what happened when it published.”
              </p>
              <div className="mt-3 flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400/80 to-sky-600/80 text-[10px] font-semibold text-white">
                  PN
                </span>
                <div>
                  <p className="text-[10.5px] font-medium text-zinc-200">
                    Priya Nair
                  </p>
                  <p className="text-[9.5px] text-zinc-500">
                    Brand reviewer · Brew &amp; Bloom
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 text-[10px] text-zinc-600">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3 w-3 text-emerald-500/70" />
              PostgreSQL
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3 w-3 text-emerald-500/70" />
              Redis + BullMQ
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3 w-3 text-emerald-500/70" />
              Docker
            </span>
          </div>
        </div>

        {/* Form panel */}
        <div className="flex min-h-screen flex-col justify-center px-5 py-10 sm:px-8">
          <div className="mx-auto w-full max-w-[400px]">
            <div className="mb-8 flex items-center justify-between lg:hidden">
              <Logo size="sm" />
              <Link
                href="/"
                className="text-[11px] text-zinc-500 transition hover:text-white"
              >
                ← Back
              </Link>
            </div>
            <div className="glass-strong rounded-2xl p-6 shadow-2xl sm:p-7">
              {children}
            </div>
            <p className="mt-5 text-center text-[10.5px] leading-relaxed text-zinc-600">
              {mode === "login" ? (
                <>
                  New here?{" "}
                  <Link
                    href="/register"
                    className="font-medium text-violet-300 hover:text-violet-200"
                  >
                    Create a workspace
                  </Link>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <Link
                    href="/login"
                    className="font-medium text-violet-300 hover:text-violet-200"
                  >
                    Sign in
                  </Link>
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
