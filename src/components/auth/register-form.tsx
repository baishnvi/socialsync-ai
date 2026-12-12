"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { InlineAlert } from "@/components/ui/feedback";
import { postJson, ApiClientError } from "@/lib/client";
import { INDUSTRY_OPTIONS } from "@/lib/utils";
import type { SessionDTO } from "@/lib/types";

export function RegisterForm() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [industry, setIndustry] = useState<string>(INDUSTRY_OPTIONS[0]);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    try {
      await postJson<SessionDTO>("/api/auth/register", {
        name,
        email,
        password,
        businessName,
        industry,
      });
      toast.success("Workspace created", {
        description: "Let's generate your first post.",
      });
      router.push("/studio");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Something went wrong creating your workspace.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="mb-5">
        <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-violet-400/20 bg-violet-400/10 text-violet-300">
          <ShieldCheck className="h-4 w-4" />
        </div>
        <h1 className="font-display text-xl font-semibold tracking-tight text-white">
          Create your workspace
        </h1>
        <p className="mt-1 text-[12px] text-zinc-500">
          Free, instant, and ready for your first AI draft.
        </p>
      </div>

      {error ? (
        <InlineAlert variant="danger" className="mb-4">
          {error}
        </InlineAlert>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-3.5">
        <Field label="Your name" htmlFor="name">
          <Input
            id="name"
            placeholder="Aarav Mehta"
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={60}
            required
          />
        </Field>

        <Field label="Work email" htmlFor="email">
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

        <Field label="Password" hint="8+ characters" htmlFor="password">
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Create a strong password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="pr-10"
              minLength={8}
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

        <div className="my-1 h-px bg-white/[0.06]" />

        <Field label="Business / brand name" htmlFor="businessName">
          <Input
            id="businessName"
            placeholder="Brew & Bloom Coffee Roasters"
            value={businessName}
            onChange={(event) => setBusinessName(event.target.value)}
            minLength={2}
            required
          />
        </Field>

        <Field label="Industry" htmlFor="industry">
          <Select
            id="industry"
            value={industry}
            onChange={(event) => setIndustry(event.target.value)}
          >
            {INDUSTRY_OPTIONS.map((option) => (
              <option key={option} value={option} className="bg-[#0c0c15]">
                {option}
              </option>
            ))}
          </Select>
        </Field>

        <Button type="submit" fullWidth loading={loading} className="mt-1 gap-2">
          Create workspace
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      <p className="mt-4 text-center text-[10px] leading-relaxed text-zinc-600">
        No credit card. Your demo data stays in your own workspace.
      </p>
    </div>
  );
}
