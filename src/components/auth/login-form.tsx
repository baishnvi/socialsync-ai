"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, Loader2, LogIn, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { InlineAlert } from "@/components/ui/feedback";
import { postJson, ApiClientError } from "@/lib/client";
import type { SessionDTO } from "@/lib/types";

const DEMO_EMAIL = "demo@socialpilot.ai";
const DEMO_PASSWORD = "demo1234";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn(credentials: { email: string; password: string }) {
    setError(null);
    try {
      await postJson<SessionDTO>("/api/auth/login", credentials);
      toast.success("Welcome back", {
        description: "Loading your workspace…",
      });
      router.push(next.startsWith("/") ? next : "/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to sign in. Please try again.",
      );
      throw err;
    }
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    try {
      await signIn({ email, password });
    } catch {
      /* handled */
    } finally {
      setLoading(false);
    }
  }

  async function onDemo() {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    setDemoLoading(true);
    try {
      await signIn({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
    } catch {
      /* handled */
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <div>
      <div className="mb-6">
        <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-violet-400/20 bg-violet-400/10 text-violet-300">
          <LogIn className="h-4 w-4" />
        </div>
        <h1 className="font-display text-xl font-semibold tracking-tight text-white">
          Sign in to SocialPilot
        </h1>
        <p className="mt-1 text-[12px] text-zinc-500">
          Pick up where your content left off.
        </p>
      </div>

      {error ? (
        <InlineAlert variant="danger" className="mb-4">
          {error}
        </InlineAlert>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Email address" htmlFor="email">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </Field>

        <Field label="Password" htmlFor="password">
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 transition hover:text-zinc-200"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </Field>

        <Button type="submit" size="md" fullWidth loading={loading}>
          Sign in
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-white/[0.07]" />
        <span className="text-[9.5px] uppercase tracking-[0.16em] text-zinc-600">
          or explore instantly
        </span>
        <span className="h-px flex-1 bg-white/[0.07]" />
      </div>

      <Button
        type="button"
        variant="secondary"
        size="md"
        fullWidth
        onClick={onDemo}
        disabled={demoLoading}
        className="gap-2"
      >
        {demoLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Sparkles className="h-4 w-4 text-violet-300" />
        )}
        Enter the demo workspace
      </Button>

      <div className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5 text-center">
        <p className="text-[10px] text-zinc-500">
          Seeded with 10 posts · published, scheduled, failed &amp; pending
        </p>
        <p className="mt-1 font-mono text-[10px] text-zinc-400">
          demo@socialpilot.ai / demo1234
        </p>
      </div>

      <p className="mt-5 text-center text-[10.5px] text-zinc-600">
        <Link href="/" className="transition hover:text-zinc-300">
          ← Back to overview
        </Link>
      </p>
    </div>
  );
}
