"use client";

import { useState } from "react";
import {
  Bot,
  Check,
  CheckCircle2,
  Facebook,
  Globe2,
  Instagram,
  KeyRound,
  Layers,
  Plus,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Timer,
  Users,
  Webhook,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardHeader, SectionHeading } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { InlineAlert } from "@/components/ui/feedback";
import { Avatar } from "@/components/brand";
import { patchJson, ApiClientError } from "@/lib/client";
import { normalizeHashtags } from "@/lib/compliance";
import type { WorkspaceDTO, SessionDTO } from "@/lib/types";
import { cn, INDUSTRY_OPTIONS, TONE_OPTIONS } from "@/lib/utils";

const TIMEZONES = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Los_Angeles",
  "Australia/Sydney",
  "UTC",
];

export function SettingsView({
  initialWorkspace,
  user,
  ai,
  publishing,
}: {
  initialWorkspace: WorkspaceDTO;
  user: SessionDTO["user"];
  ai: {
    provider: string;
    model: string;
    live: boolean;
    mode: string;
    label: string;
    promptVersion: string;
    keyConfigured: boolean;
  };
  publishing: {
    provider: string;
    label: string;
    mode: string;
    failureRate: number;
    supports: string[];
  };
}) {
  const [form, setForm] = useState({
    name: initialWorkspace.name,
    industry: initialWorkspace.industry,
    description: initialWorkspace.description,
    website: initialWorkspace.website,
    targetAudience: initialWorkspace.targetAudience,
    brandTone: initialWorkspace.brandTone,
    brandHashtags: initialWorkspace.brandHashtags.join(" "),
    timezone: initialWorkspace.timezone,
  });
  const [bannedPhrases, setBannedPhrases] = useState<string[]>(
    initialWorkspace.bannedPhrases,
  );
  const [phraseInput, setPhraseInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function addPhrase() {
    const value = phraseInput.trim().toLowerCase();
    if (!value) return;
    if (bannedPhrases.includes(value)) {
      setPhraseInput("");
      return;
    }
    setBannedPhrases((current) => [...current, value].slice(0, 30));
    setPhraseInput("");
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await patchJson<WorkspaceDTO>("/api/workspace", {
        name: form.name.trim(),
        industry: form.industry.trim(),
        description: form.description.trim(),
        website: form.website.trim(),
        targetAudience: form.targetAudience.trim(),
        brandTone: form.brandTone,
        brandHashtags: normalizeHashtags(form.brandHashtags),
        bannedPhrases,
        timezone: form.timezone,
      });
      toast.success("Brand profile saved", {
        description: "Generation and the compliance guardrail use these settings.",
      });
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not save your settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <SectionHeading
        eyebrow="Workspace"
        title={
          <>
            Brand profile &amp; <span className="text-gradient">guardrails</span>
          </>
        }
        description="Everything the AI knows about your brand — and everything the compliance layer refuses to publish."
        action={
          <Button size="sm" onClick={save} loading={saving} className="gap-1.5">
            <Save className="h-3.5 w-3.5" />
            Save changes
          </Button>
        }
      />

      {error ? (
        <InlineAlert variant="danger" title="Could not save">
          {error}
        </InlineAlert>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Brand profile"
              subtitle="Used in every generation brief."
              icon={<Sparkles className="h-4 w-4" />}
            />
            <div className="space-y-3.5 px-5 py-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <Field label="Business name">
                  <Input
                    value={form.name}
                    onChange={(event) => update("name", event.target.value)}
                    maxLength={80}
                  />
                </Field>
                <Field label="Industry">
                  <Select
                    value={form.industry || INDUSTRY_OPTIONS[0]}
                    onChange={(event) => update("industry", event.target.value)}
                  >
                    {[...new Set([form.industry, ...INDUSTRY_OPTIONS])]
                      .filter(Boolean)
                      .map((option) => (
                        <option key={option} value={option} className="bg-[#0c0c15]">
                          {option}
                        </option>
                      ))}
                  </Select>
                </Field>
              </div>

              <Field label="What does your business do?" hint="2–3 sentences">
                <Textarea
                  value={form.description}
                  onChange={(event) => update("description", event.target.value)}
                  maxLength={600}
                  className="min-h-[86px]"
                />
              </Field>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <Field label="Website">
                  <Input
                    value={form.website}
                    onChange={(event) => update("website", event.target.value)}
                    placeholder="https://example.com"
                  />
                </Field>
                <Field label="Default audience">
                  <Input
                    value={form.targetAudience}
                    onChange={(event) =>
                      update("targetAudience", event.target.value)
                    }
                    maxLength={200}
                  />
                </Field>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <Field label="Default tone">
                  <Select
                    value={form.brandTone}
                    onChange={(event) => update("brandTone", event.target.value)}
                  >
                    {[...new Set([form.brandTone, ...TONE_OPTIONS])]
                      .filter(Boolean)
                      .map((option) => (
                        <option key={option} value={option} className="bg-[#0c0c15]">
                          {option}
                        </option>
                      ))}
                  </Select>
                </Field>
                <Field label="Timezone">
                  <Select
                    value={form.timezone}
                    onChange={(event) => update("timezone", event.target.value)}
                  >
                    {[...new Set([form.timezone, ...TIMEZONES])].map((zone) => (
                      <option key={zone} value={zone} className="bg-[#0c0c15]">
                        {zone}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <Field
                label="Brand hashtags"
                hint="Always considered by the generator"
              >
                <Input
                  value={form.brandHashtags}
                  onChange={(event) =>
                    update("brandHashtags", event.target.value)
                  }
                  placeholder="#YourBrand #YourCategory"
                  className="font-mono text-[12px]"
                />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Compliance guardrail"
              subtitle="These phrases are blocked before a post can be submitted or approved."
              icon={<ShieldAlert className="h-4 w-4" />}
              action={
                <span className="rounded-full border border-rose-400/20 bg-rose-400/[0.08] px-2 py-0.5 text-[9.5px] text-rose-300">
                  {bannedPhrases.length} blocked
                </span>
              }
            />
            <div className="space-y-3 px-5 py-4">
              <div className="flex flex-wrap gap-1.5">
                {bannedPhrases.length === 0 ? (
                  <p className="text-[11.5px] text-zinc-500">
                    No banned phrases yet. Add claims your brand must never make.
                  </p>
                ) : (
                  bannedPhrases.map((phrase) => (
                    <span
                      key={phrase}
                      className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-rose-400/[0.06] px-2.5 py-1 text-[10.5px] text-rose-200"
                    >
                      {phrase}
                      <button
                        type="button"
                        onClick={() =>
                          setBannedPhrases((current) =>
                            current.filter((item) => item !== phrase),
                          )
                        }
                        className="rounded-full p-0.5 text-rose-300/60 transition hover:bg-rose-400/15 hover:text-rose-200"
                        aria-label={`Remove ${phrase}`}
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </span>
                  ))
                )}
              </div>

              <div className="flex gap-2">
                <Input
                  value={phraseInput}
                  onChange={(event) => setPhraseInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addPhrase();
                    }
                  }}
                  placeholder="e.g. guaranteed results"
                  className="h-9"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={addPhrase}
                  className="shrink-0 gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </Button>
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
                <p className="flex items-center gap-1.5 text-[10.5px] font-medium text-zinc-300">
                  <ShieldCheck className="h-3 w-3 text-emerald-400" />
                  Always-on rules (cannot be disabled)
                </p>
                <div className="mt-1.5 grid gap-1 text-[10px] text-zinc-500 sm:grid-cols-2">
                  {[
                    "Absolute guarantees",
                    "Medical claims",
                    "Financial promises",
                    "Fake scarcity & urgency",
                    "Unverifiable superlatives",
                    "Engagement bait",
                  ].map((rule) => (
                    <span key={rule} className="inline-flex items-center gap-1.5">
                      <Check className="h-2.5 w-2.5 text-emerald-400/70" />
                      {rule}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Social accounts"
              subtitle="Demo workspaces use a clearly labelled mock publishing provider."
              icon={<Layers className="h-4 w-4" />}
            />
            <div className="divide-y divide-white/[0.05]">
              {[
                {
                  platform: "Instagram",
                  Icon: Instagram,
                  handle: "@brewandbloom",
                  gradient: "from-[#f58529] via-[#dd2a7b] to-[#8134af]",
                },
                {
                  platform: "Facebook",
                  Icon: Facebook,
                  handle: "Brew & Bloom Coffee Roasters",
                  gradient: "from-[#2f6bff] to-[#4b9bff]",
                },
              ].map((account) => (
                <div
                  key={account.platform}
                  className="flex flex-wrap items-center gap-3 px-5 py-3"
                >
                  <span
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br",
                      account.gradient,
                    )}
                  >
                    <account.Icon className="h-4 w-4 text-white" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-medium text-zinc-200">
                      {account.platform}
                    </p>
                    <p className="text-[10px] text-zinc-500">{account.handle}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-400/[0.08] px-2 py-0.5 text-[9.5px] font-medium text-amber-300">
                    <span className="h-1 w-1 rounded-full bg-amber-400" />
                    Mock connected
                  </span>
                </div>
              ))}
            </div>
            <div className="border-t border-white/[0.06] px-5 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-zinc-500">
                <span className="inline-flex items-center gap-1.5">
                  <Webhook className="h-3 w-3" />
                  Provider: {publishing.label}
                </span>
                <span className="font-mono">
                  {Math.round(publishing.failureRate * 100)}% simulated failure
                </span>
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="AI runtime"
              subtitle="Provider-agnostic with a deterministic fallback."
              icon={<Bot className="h-4 w-4" />}
            />
            <div className="space-y-3 px-4 py-3.5">
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-3">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] uppercase tracking-wider text-zinc-600">
                    Active model
                  </p>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9px]",
                      ai.live
                        ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
                        : "border-violet-400/20 bg-violet-400/10 text-violet-300",
                    )}
                  >
                    <span
                      className={cn(
                        "h-1 w-1 rounded-full",
                        ai.live ? "bg-emerald-400" : "bg-violet-400",
                      )}
                    />
                    {ai.live ? "live" : "demo"}
                  </span>
                </div>
                <p className="mt-1 text-[12px] font-medium text-zinc-200">
                  {ai.label}
                </p>
                <p className="mt-0.5 font-mono text-[9.5px] text-zinc-600">
                  {ai.provider} · {ai.model}
                </p>
              </div>

              <div className="space-y-1.5 text-[10.5px]">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">Prompt version</span>
                  <span className="font-mono text-zinc-300">
                    {ai.promptVersion}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">API key</span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1",
                      ai.keyConfigured ? "text-emerald-400" : "text-zinc-400",
                    )}
                  >
                    <KeyRound className="h-2.5 w-2.5" />
                    {ai.keyConfigured ? "configured" : "not set"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">Fallback</span>
                  <span className="text-zinc-300">Deterministic demo model</span>
                </div>
              </div>

              <div className="rounded-lg border border-white/[0.06] bg-black/20 px-3 py-2 text-[10px] leading-relaxed text-zinc-500">
                Set{" "}
                <span className="font-mono text-zinc-300">
                  AI_PROVIDER
                </span>{" "}
                and a matching key to switch to a live model. The pipeline,
                guardrail and scoring are identical either way.
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Team"
              subtitle="Roles and reviewer access."
              icon={<Users className="h-4 w-4" />}
            />
            <div className="divide-y divide-white/[0.05]">
              <div className="flex items-center gap-2.5 px-4 py-3">
                <Avatar name={user.name} color={user.avatarColor} size={30} ring />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11.5px] font-medium text-zinc-200">
                    {user.name}{" "}
                    <span className="text-[9.5px] font-normal text-zinc-500">
                      (you)
                    </span>
                  </p>
                  <p className="truncate text-[9.5px] text-zinc-500">
                    {user.email}
                  </p>
                </div>
                <span className="rounded-full border border-violet-400/20 bg-violet-400/10 px-1.5 py-0.5 text-[9px] text-violet-300">
                  {user.role.toLowerCase()}
                </span>
              </div>
              <div className="flex items-center gap-2.5 px-4 py-3">
                <Avatar name="Priya Nair" color="#06b6d4" size={30} ring />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11.5px] font-medium text-zinc-200">
                    Priya Nair
                  </p>
                  <p className="truncate text-[9.5px] text-zinc-500">
                    priya@socialpilot.ai
                  </p>
                </div>
                <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-1.5 py-0.5 text-[9px] text-cyan-300">
                  reviewer
                </span>
              </div>
            </div>
            <div className="border-t border-white/[0.06] px-4 py-2.5 text-[9.5px] leading-relaxed text-zinc-600">
              Reviewer accounts can approve or reject, but publishing is always
              blocked without an approval record.
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Environment"
              subtitle="What powers this deployment."
              icon={<Globe2 className="h-4 w-4" />}
            />
            <div className="space-y-1.5 px-4 py-3.5">
              {[
                ["Database", "PostgreSQL + Prisma"],
                ["Queue", "Redis + BullMQ"],
                ["Worker", "Dedicated process + DB sweep"],
                ["Auth", "JWT · httpOnly cookie"],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-center justify-between text-[10.5px]"
                >
                  <span className="text-zinc-500">{label}</span>
                  <span className="text-zinc-300">{value}</span>
                </div>
              ))}
              <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-emerald-400/15 bg-emerald-400/[0.05] px-2.5 py-2 text-[10px] text-emerald-200/85">
                <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-300" />
                Health endpoint at <span className="font-mono">/api/health</span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
        <p className="inline-flex items-center gap-1.5 text-[10.5px] text-zinc-500">
          <Timer className="h-3 w-3" />
          Changes apply to new generations and the next approval check.
        </p>
        <Button size="sm" onClick={save} loading={saving} className="gap-1.5">
          <Save className="h-3.5 w-3.5" />
          Save changes
        </Button>
      </div>
    </div>
  );
}
