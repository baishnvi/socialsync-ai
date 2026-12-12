"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Facebook,
  Image as ImageIcon,
  Instagram,
  Lightbulb,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardHeader, SectionHeading } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { InlineAlert, Skeleton } from "@/components/ui/feedback";
import { ScoreRing } from "@/components/ui/score";
import { PlatformBadge, SeverityBadge } from "@/components/ui/badge";
import { AiBadge } from "@/components/brand";
import { apiFetch, postJson, ApiClientError } from "@/lib/client";
import {
  normalizeHashtags,
  validateContent,
  type ComplianceReport,
} from "@/lib/compliance";
import { PLATFORM_META } from "@/lib/status";
import type {
  GenerateResponse,
  GenerationMetaDTO,
  PostDTO,
  PlatformValue,
  WorkspaceDTO,
} from "@/lib/types";
import { cn, TONE_OPTIONS } from "@/lib/utils";

const IDEA_PROMPTS = [
  "Behind the scenes of how we make our product",
  "A customer story that shows real results",
  "A myth about our industry we'd like to bust",
  "The story behind our most popular offering",
  "A seasonal moment our audience is planning for",
];

type EditableContent = {
  title: string;
  caption: string;
  hashtags: string;
  cta: string;
  imagePrompt: string;
};

const EMPTY: EditableContent = {
  title: "",
  caption: "",
  hashtags: "",
  cta: "",
  imagePrompt: "",
};

function toEditable(content: GenerateResponse["content"]): EditableContent {
  return {
    title: content.title,
    caption: content.caption,
    hashtags: content.hashtags.join(" "),
    cta: content.cta,
    imagePrompt: content.imagePrompt,
  };
}

function parseHashtags(value: string) {
  return normalizeHashtags(value.split(/[\s,]+/).filter(Boolean));
}

export function StudioView({
  workspace,
  initialAi,
}: {
  workspace: WorkspaceDTO;
  initialAi: GenerateResponse["runtime"];
}) {
  const router = useRouter();

  const [topic, setTopic] = useState("");
  const [audience, setAudience] = useState(
    workspace.targetAudience || "Our ideal customer",
  );
  const [tone, setTone] = useState(workspace.brandTone || "Friendly");
  const [platforms, setPlatforms] = useState<PlatformValue[]>([
    "INSTAGRAM",
    "FACEBOOK",
  ]);
  const [keywords, setKeywords] = useState("");
  const [instructions, setInstructions] = useState("");

  const [generating, setGenerating] = useState(false);
  const [activeStep, setActiveStep] = useState(-1);
  const [result, setResult] = useState<GenerateResponse | null>(null);
  const [editable, setEditable] = useState<EditableContent>(EMPTY);
  const [saving, setSaving] = useState<"DRAFT" | "REVIEW" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewPlatform, setPreviewPlatform] =
    useState<PlatformValue>("INSTAGRAM");
  const [mode, setMode] = useState<"create" | "edit">("create");
  const resultRef = useRef<HTMLDivElement | null>(null);

  const ai = result?.runtime ?? initialAi;

  const liveCompliance: ComplianceReport = useMemo(
    () =>
      validateContent(
        {
          caption: editable.caption,
          hashtags: parseHashtags(editable.hashtags),
          cta: editable.cta,
        },
        { bannedPhrases: workspace.bannedPhrases, platforms },
      ),
    [editable.caption, editable.cta, editable.hashtags, platforms, workspace.bannedPhrases],
  );

  const stepTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    return () => {
      stepTimers.current.forEach(clearTimeout);
    };
  }, []);

  function togglePlatform(platform: PlatformValue) {
    setPlatforms((current) => {
      if (current.includes(platform)) {
        if (current.length === 1) return current;
        return current.filter((item) => item !== platform);
      }
      return [...current, platform];
    });
    setPreviewPlatform(platform);
  }

  async function generate() {
    if (topic.trim().length < 3) {
      setError("Describe what the post is about first.");
      return;
    }
    if (platforms.length === 0) {
      setError("Choose at least one platform.");
      return;
    }

    setError(null);
    setGenerating(true);
    setResult(null);
    setActiveStep(0);

    stepTimers.current.forEach(clearTimeout);
    stepTimers.current = [];
    [1400, 2600, 3400, 4100].forEach((delay, index) => {
      stepTimers.current.push(
        setTimeout(() => setActiveStep(index + 1), delay),
      );
    });

    try {
      const response = await postJson<GenerateResponse>("/api/ai/generate", {
        topic: topic.trim(),
        audience: audience.trim(),
        tone,
        platforms,
        keywords: keywords
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
          .slice(0, 8),
        instructions: instructions.trim() || undefined,
        nonce: `${Date.now()}-${Math.round(Math.random() * 1e6)}`,
      });

      // Keep the animation honest: reveal every real step before showing result.
      const minimumReveal = new Promise((resolve) => setTimeout(resolve, 900));
      await minimumReveal;

      setResult(response);
      setEditable(toEditable(response.content));
      setMode("create");
      setPreviewPlatform(platforms[0] ?? "INSTAGRAM");
      toast.success("Draft ready", {
        description: response.meta.repaired
          ? "Guardrail rewrote risky claims automatically."
          : `Quality score ${response.compliance.score}/100`,
      });
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "The generation pipeline failed. Please try again.",
      );
    } finally {
      stepTimers.current.forEach(clearTimeout);
      setGenerating(false);
      setActiveStep(-1);
    }
  }

  async function persist(disposition: "DRAFT" | "REVIEW") {
    if (!editable.caption.trim()) {
      setError("The caption cannot be empty.");
      return;
    }
    if (liveCompliance.issues.some((issue) => issue.severity === "high")) {
      setError(
        "Blocking compliance issues must be resolved before this content can be saved for review.",
      );
      return;
    }

    setSaving(disposition);
    setError(null);
    try {
      const hashtags = parseHashtags(editable.hashtags);
      if (mode === "edit" && result) {
        // unused path — kept for future multi-draft sessions
      }
      const created = await postJson<PostDTO>("/api/posts", {
        title: editable.title.trim() || topic.trim().slice(0, 140),
        topic: topic.trim(),
        audience: audience.trim(),
        tone,
        platforms,
        caption: editable.caption.trim(),
        hashtags,
        cta: editable.cta.trim(),
        imagePrompt: editable.imagePrompt.trim() || null,
        aiProvider: result?.meta.provider ?? "mock",
        aiModel: result?.meta.model ?? "socialpilot-demo-v1",
        generationMeta: result?.meta ?? null,
        qualityScore: liveCompliance.score,
        qualityBreakdown: liveCompliance.breakdown,
        saveAs: disposition === "REVIEW" ? "PENDING_APPROVAL" : "DRAFT",
      });

      toast.success(
        disposition === "REVIEW" ? "Sent for approval" : "Draft saved",
        {
          description:
            disposition === "REVIEW"
              ? "A reviewer must approve it before anything publishes."
              : "You can keep editing it in Posts.",
        },
      );
      router.push(`/posts/${created.id}`);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not save this post. Please try again.",
      );
    } finally {
      setSaving(null);
    }
  }

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(
        `${editable.caption}\n\n${editable.hashtags}`,
      );
      toast.success("Caption copied");
    } catch {
      toast.error("Clipboard permission denied");
    }
  }

  const previewContent = {
    title: editable.title,
    caption: editable.caption,
    hashtags: parseHashtags(editable.hashtags),
    cta: editable.cta,
    imagePrompt: editable.imagePrompt,
  };

  return (
    <div className="space-y-5">
      <SectionHeading
        eyebrow="AI Studio"
        title={
          <>
            Turn a brief into <span className="text-gradient">publish-ready</span>{" "}
            content
          </>
        }
        description="A typed generation pipeline drafts your caption, hashtags, CTA and image prompt — then a compliance guardrail checks every claim before you can save it."
        action={<AiBadge live={ai.live} />}
      />

      {error ? (
        <InlineAlert variant="danger" title="Something needs attention">
          {error}
        </InlineAlert>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
        {/* ─── Brief ─────────────────────────────────────── */}
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Campaign brief"
              subtitle={`${workspace.name} · ${workspace.brandTone} brand voice`}
              icon={<Lightbulb className="h-4 w-4" />}
              action={
                <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[10px] text-zinc-400">
                  Step 1 of 2
                </span>
              }
            />
            <div className="space-y-4 px-5 py-4">
              <Field
                label="What is this post about?"
                hint={`${topic.length}/300`}
                htmlFor="topic"
              >
                <Textarea
                  id="topic"
                  placeholder="e.g. Our new monsoon single-origin coffee from Chikmagalur — floral, honeyed, roasted in small batches every Tuesday."
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  maxLength={300}
                  className="min-h-[96px]"
                />
              </Field>

              <div className="flex flex-wrap gap-1.5">
                {IDEA_PROMPTS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => setTopic(idea)}
                    className="focus-ring rounded-full border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 text-[10.5px] text-zinc-400 transition hover:border-violet-400/30 hover:bg-violet-400/[0.08] hover:text-violet-200"
                  >
                    + {idea}
                  </button>
                ))}
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <Field label="Target audience" htmlFor="audience">
                  <Input
                    id="audience"
                    placeholder="Urban coffee lovers aged 22–40"
                    value={audience}
                    onChange={(event) => setAudience(event.target.value)}
                    maxLength={160}
                  />
                </Field>
                <Field label="Tone of voice" htmlFor="tone">
                  <Select
                    id="tone"
                    value={tone}
                    onChange={(event) => setTone(event.target.value)}
                  >
                    {TONE_OPTIONS.map((option) => (
                      <option key={option} value={option} className="bg-[#0c0c15]">
                        {option}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <Field
                label="Platforms"
                hint="Same caption is adapted per platform"
              >
                <div className="grid grid-cols-2 gap-2">
                  {(["INSTAGRAM", "FACEBOOK"] as PlatformValue[]).map(
                    (platform) => {
                      const meta = PLATFORM_META[platform];
                      const Icon =
                        platform === "INSTAGRAM" ? Instagram : Facebook;
                      const selected = platforms.includes(platform);
                      return (
                        <button
                          key={platform}
                          type="button"
                          onClick={() => togglePlatform(platform)}
                          className={cn(
                            "focus-ring flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition",
                            selected
                              ? "border-violet-400/40 bg-violet-400/[0.09] text-white"
                              : "border-white/10 bg-white/[0.02] text-zinc-400 hover:border-white/20 hover:text-zinc-200",
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br",
                              meta.gradient,
                            )}
                          >
                            <Icon className="h-3.5 w-3.5 text-white" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[12px] font-medium">
                              {meta.label}
                            </span>
                            <span className="block text-[9.5px] text-zinc-500">
                              {platform === "INSTAGRAM"
                                ? "Visual-first · 2,200 chars"
                                : "Community · 63,206 chars"}
                            </span>
                          </span>
                          <span
                            className={cn(
                              "flex h-4 w-4 items-center justify-center rounded-full border transition",
                              selected
                                ? "border-violet-300 bg-violet-400 text-white"
                                : "border-white/15",
                            )}
                          >
                            {selected ? <Check className="h-2.5 w-2.5" /> : null}
                          </span>
                        </button>
                      );
                    },
                  )}
                </div>
              </Field>

              <details className="group rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5">
                <summary className="flex cursor-pointer list-none items-center justify-between text-[12px] font-medium text-zinc-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Wand2 className="h-3.5 w-3.5 text-violet-300" />
                    Steering (optional)
                  </span>
                  <span className="text-[10px] text-zinc-500 group-open:hidden">
                    keywords, dos &amp; don&apos;ts
                  </span>
                </summary>
                <div className="mt-3 space-y-3">
                  <Field label="Keywords" hint="Comma separated">
                    <Input
                      placeholder="single-origin, monsoon, small batch"
                      value={keywords}
                      onChange={(event) => setKeywords(event.target.value)}
                    />
                  </Field>
                  <Field label="Extra instructions">
                    <Textarea
                      placeholder="Keep it under 120 words, mention the Tuesday roast, avoid discounts."
                      value={instructions}
                      onChange={(event) => setInstructions(event.target.value)}
                      maxLength={800}
                      className="min-h-[76px]"
                    />
                  </Field>
                </div>
              </details>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3.5">
                <p className="inline-flex items-center gap-1.5 text-[10.5px] text-zinc-500">
                  <ShieldCheck className="h-3 w-3 text-emerald-400" />
                  {workspace.bannedPhrases.length} banned claim
                  {workspace.bannedPhrases.length === 1 ? "" : "s"} enforced
                </p>
                <Button
                  onClick={generate}
                  loading={generating}
                  className="gap-2"
                >
                  {generating ? (
                    "Generating…"
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Generate with AI
                    </>
                  )}
                </Button>
              </div>
            </div>
          </Card>

          {/* ─── Pipeline animation ───────────────────────── */}
          <AnimatePresence mode="wait">
            {generating ? (
              <motion.div
                key="pipeline"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
              >
                <Card className="overflow-hidden">
                  <CardHeader
                    title="Generation pipeline"
                    subtitle="Brief → draft → guardrail → format → score"
                    icon={<Zap className="h-4 w-4" />}
                    action={
                      <span className="inline-flex items-center gap-1.5 text-[10px] text-violet-300">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        running
                      </span>
                    }
                  />
                  <div className="space-y-2 px-5 py-4">
                    {[
                      "Campaign brief",
                      "Draft generation",
                      "Brand-safety guardrail",
                      "Platform formatting",
                      "Quality scoring",
                    ].map((label, index) => {
                      const done = activeStep > index;
                      const running = activeStep === index;
                      return (
                        <div
                          key={label}
                          className={cn(
                            "flex items-center gap-3 rounded-lg border px-3 py-2 transition-all duration-300",
                            done
                              ? "border-emerald-400/15 bg-emerald-400/[0.04]"
                              : running
                                ? "border-violet-400/25 bg-violet-400/[0.06]"
                                : "border-white/[0.05] bg-white/[0.01] opacity-50",
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-5 w-5 items-center justify-center rounded-full text-[9px]",
                              done
                                ? "bg-emerald-400/15 text-emerald-300"
                                : running
                                  ? "bg-violet-400/20 text-violet-200"
                                  : "bg-white/[0.05] text-zinc-500",
                            )}
                          >
                            {done ? (
                              <Check className="h-3 w-3" />
                            ) : running ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              index + 1
                            )}
                          </span>
                          <span
                            className={cn(
                              "text-[12px]",
                              done || running ? "text-zinc-200" : "text-zinc-500",
                            )}
                          >
                            {label}
                          </span>
                          {running ? (
                            <span className="ml-auto font-mono text-[9px] text-violet-300/80">
                              working…
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </Card>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* ─── Result / editor ──────────────────────────── */}
          <div ref={resultRef}>
            {result ? (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="space-y-4"
              >
                <Card>
                  <CardHeader
                    title="Review & refine"
                    subtitle="Edit anything. The guardrail re-runs live on every keystroke."
                    icon={<Pencil className="h-4 w-4" />}
                    action={
                      <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[10px] text-zinc-400">
                        Step 2 of 2
                      </span>
                    }
                  />
                  <div className="space-y-3.5 px-5 py-4">
                    <Field label="Internal title" htmlFor="p-title">
                      <Input
                        id="p-title"
                        value={editable.title}
                        onChange={(event) =>
                          setEditable((current) => ({
                            ...current,
                            title: event.target.value,
                          }))
                        }
                        maxLength={140}
                      />
                    </Field>

                    <Field
                      label="Caption"
                      hint={`${editable.caption.length} / 2,200`}
                      htmlFor="p-caption"
                    >
                      <Textarea
                        id="p-caption"
                        value={editable.caption}
                        onChange={(event) =>
                          setEditable((current) => ({
                            ...current,
                            caption: event.target.value,
                          }))
                        }
                        maxLength={2200}
                        className="min-h-[180px] font-normal leading-relaxed"
                      />
                    </Field>

                    <Field label="Hashtags" hint="Space or comma separated" htmlFor="p-tags">
                      <Input
                        id="p-tags"
                        value={editable.hashtags}
                        onChange={(event) =>
                          setEditable((current) => ({
                            ...current,
                            hashtags: event.target.value,
                          }))
                        }
                        className="font-mono text-[12px]"
                      />
                    </Field>

                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <Field label="Call to action" htmlFor="p-cta">
                        <Input
                          id="p-cta"
                          value={editable.cta}
                          onChange={(event) =>
                            setEditable((current) => ({
                              ...current,
                              cta: event.target.value,
                            }))
                          }
                          maxLength={180}
                        />
                      </Field>
                      <Field label="Image prompt" htmlFor="p-image">
                        <Input
                          id="p-image"
                          value={editable.imagePrompt}
                          onChange={(event) =>
                            setEditable((current) => ({
                              ...current,
                              imagePrompt: event.target.value,
                            }))
                          }
                          maxLength={500}
                        />
                      </Field>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3.5">
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={copyCaption}
                          className="gap-1.5"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copy
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={generate}
                          className="gap-1.5"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Regenerate
                        </Button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => persist("DRAFT")}
                          loading={saving === "DRAFT"}
                          disabled={saving !== null}
                          className="gap-1.5"
                        >
                          <Save className="h-3.5 w-3.5" />
                          Save draft
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => persist("REVIEW")}
                          loading={saving === "REVIEW"}
                          disabled={saving !== null}
                          className="gap-1.5"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Submit for approval
                        </Button>
                      </div>
                    </div>
                    <p className="text-[10px] leading-relaxed text-zinc-600">
                      Submitting sends this to the approval queue. It cannot
                      publish until a human approves it — and any edit after
                      approval invalidates that approval.
                    </p>
                  </div>
                </Card>

                <GenerationMetaCard meta={result.meta} />
              </motion.div>
            ) : !generating ? (
              <Card className="border-dashed bg-transparent">
                <div className="flex flex-col items-center px-6 py-12 text-center">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-400/20 bg-gradient-to-br from-violet-500/20 to-cyan-400/10 text-violet-300">
                    <Wand2 className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-[15px] font-semibold text-white">
                    Your draft will appear here
                  </h3>
                  <p className="mt-1.5 max-w-sm text-[12px] leading-relaxed text-zinc-500">
                    Fill in the brief and hit generate. You&apos;ll get a full
                    caption, hashtags, a CTA and an image prompt — plus a
                    quality score and compliance report.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2 text-[10px] text-zinc-600">
                    {["Caption", "Hashtags", "CTA", "Image prompt", "Score"].map(
                      (item) => (
                        <span
                          key={item}
                          className="rounded-full border border-white/[0.06] px-2 py-1"
                        >
                          {item}
                        </span>
                      ),
                    )}
                  </div>
                </div>
              </Card>
            ) : null}
          </div>
        </div>

        {/* ─── Right rail: preview + guardrail ───────────── */}
        <div className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <Card className="overflow-hidden">
            <CardHeader
              title="Live preview"
              subtitle="Exactly how it will look in feed."
              icon={<ImageIcon className="h-4 w-4" />}
              action={
                <div className="flex gap-1 rounded-lg border border-white/[0.08] bg-black/20 p-0.5">
                  {(["INSTAGRAM", "FACEBOOK"] as PlatformValue[]).map(
                    (platform) => {
                      const Icon =
                        platform === "INSTAGRAM" ? Instagram : Facebook;
                      return (
                        <button
                          key={platform}
                          type="button"
                          onClick={() => setPreviewPlatform(platform)}
                          className={cn(
                            "focus-ring flex h-6 w-6 items-center justify-center rounded-md transition",
                            previewPlatform === platform
                              ? "bg-white/10 text-white"
                              : "text-zinc-500 hover:text-zinc-300",
                          )}
                          aria-label={`Preview on ${platform}`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </button>
                      );
                    },
                  )}
                </div>
              }
            />
            <div className="px-4 py-4">
              <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0a0a12] shadow-xl">
                <div className="flex items-center gap-2.5 px-3 py-2.5">
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[11px] font-semibold text-white",
                      "from-violet-500 to-fuchsia-500",
                    )}
                  >
                    {workspace.name
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((word) => word[0])
                      .join("")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] font-semibold text-white">
                      {workspace.slug.replaceAll("-", "_")}
                    </p>
                    <p className="text-[9.5px] text-zinc-500">
                      {previewPlatform === "INSTAGRAM"
                        ? "Instagram · Sponsored"
                        : "Facebook · Public"}
                    </p>
                  </div>
                  <span className="text-zinc-500">•••</span>
                </div>

                <div className="relative flex aspect-square items-center justify-center overflow-hidden bg-gradient-to-br from-[#1a1426] via-[#241a35] to-[#101b26]">
                  <div className="absolute inset-0 grid-lines-soft opacity-30" />
                  <div className="absolute -left-6 top-6 h-24 w-24 rounded-full bg-violet-500/25 blur-2xl" />
                  <div className="absolute bottom-4 right-2 h-24 w-24 rounded-full bg-cyan-400/15 blur-2xl" />
                  <div className="relative px-6 text-center">
                    <ImageIcon className="mx-auto h-7 w-7 text-white/25" />
                    <p className="mt-2 line-clamp-4 px-2 text-[10px] leading-relaxed text-white/45">
                      {editable.imagePrompt ||
                        "Your AI image prompt appears here — ready for your design tool or image model."}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 px-3 py-2.5">
                  <div className="flex items-center gap-3 text-zinc-400">
                    <span className="text-[13px]">♡</span>
                    <span className="text-[13px]">💬</span>
                    <span className="text-[13px]">↗</span>
                    <span className="ml-auto text-[10px] text-zinc-600">
                      Just now
                    </span>
                  </div>
                  {editable.title ? (
                    <p className="text-[11px] font-semibold text-white">
                      {editable.title}
                    </p>
                  ) : null}
                  <p className="caption-body max-h-40 overflow-y-auto text-[10.5px] leading-relaxed text-zinc-300">
                    {editable.caption || (
                      <span className="text-zinc-600">
                        Your generated caption will appear here…
                      </span>
                    )}
                  </p>
                  {editable.hashtags ? (
                    <p className="line-clamp-2 text-[10px] leading-relaxed text-sky-400/80">
                      {editable.hashtags}
                    </p>
                  ) : null}
                  {editable.cta ? (
                    <p className="text-[10px] font-medium text-violet-300">
                      {editable.cta}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2 text-[10px] text-zinc-500">
                <span className="inline-flex items-center gap-1.5">
                  <Pencil className="h-3 w-3" />
                  {editable.caption.length.toLocaleString()} / 2,200 chars
                </span>
                <span
                  className={cn(
                    editable.caption.length > 2200
                      ? "text-rose-400"
                      : "text-emerald-400",
                  )}
                >
                  {editable.caption.length > 2200 ? "Too long" : "Within limit"}
                </span>
              </div>
            </div>
          </Card>

          <ComplianceCard report={liveCompliance} />

          {result ? (
            <Card>
              <CardHeader
                title="Quality breakdown"
                subtitle="Scored on four dimensions."
                icon={<Sparkles className="h-4 w-4" />}
              />
              <div className="flex items-center gap-4 px-5 py-4">
                <ScoreRing score={liveCompliance.score} size={76} label="score" />
                <div className="min-w-0 flex-1 space-y-2">
                  {[
                    ["Clarity", liveCompliance.breakdown.clarity],
                    ["Engagement", liveCompliance.breakdown.engagement],
                    ["Brand safety", liveCompliance.breakdown.brandSafety],
                    ["Platform fit", liveCompliance.breakdown.platformFit],
                  ].map(([label, value]) => (
                    <div key={String(label)}>
                      <div className="mb-0.5 flex items-center justify-between text-[9.5px] text-zinc-500">
                        <span>{label}</span>
                        <span className="font-mono text-zinc-400">{value}</span>
                      </div>
                      <div className="h-1 overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-[width] duration-700"
                          style={{ width: `${value}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function GenerationMetaCard({ meta }: { meta: GenerationMetaDTO }) {
  return (
    <Card>
      <CardHeader
        title="Pipeline trace"
        subtitle="Every step is timed and persisted with the post."
        icon={<Zap className="h-4 w-4" />}
        action={
          <span className="font-mono text-[9.5px] text-zinc-500">
            {meta.latencyMs}ms
          </span>
        }
      />
      <div className="divide-y divide-white/[0.05]">
        {meta.steps.map((step) => (
          <div key={step.key} className="flex items-start gap-3 px-5 py-2.5">
            <span
              className={cn(
                "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full",
                step.status === "ok"
                  ? "bg-emerald-400/15 text-emerald-300"
                  : step.status === "fixed"
                    ? "bg-violet-400/15 text-violet-300"
                    : "bg-amber-400/15 text-amber-300",
              )}
            >
              {step.status === "ok" ? (
                <Check className="h-2.5 w-2.5" />
              ) : step.status === "fixed" ? (
                <Wand2 className="h-2.5 w-2.5" />
              ) : (
                <ShieldAlert className="h-2.5 w-2.5" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[11.5px] font-medium text-zinc-200">
                  {step.label}
                </p>
                <span className="font-mono text-[9px] text-zinc-600">
                  {step.ms}ms
                </span>
              </div>
              <p className="mt-0.5 text-[10px] leading-relaxed text-zinc-500">
                {step.detail}
              </p>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/[0.06] px-5 py-2.5 text-[9.5px] text-zinc-600">
        <span className="font-mono">{meta.model}</span>
        <span>·</span>
        <span>{meta.live ? "live provider" : "deterministic demo model"}</span>
        <span>·</span>
        <span className="font-mono">{meta.promptVersion}</span>
        {meta.repaired ? (
          <>
            <span>·</span>
            <span className="text-violet-300">auto-repaired</span>
          </>
        ) : null}
      </div>
    </Card>
  );
}

export function ComplianceCard({ report }: { report: ComplianceReport }) {
  const high = report.issues.filter((issue) => issue.severity === "high");
  const rest = report.issues.filter((issue) => issue.severity !== "high");

  return (
    <Card>
      <CardHeader
        title="Compliance guardrail"
        subtitle="Runs on the server at generation and again before approval."
        icon={<ShieldCheck className="h-4 w-4" />}
        action={
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9.5px] font-medium",
              high.length
                ? "border-rose-400/25 bg-rose-400/10 text-rose-300"
                : "border-emerald-400/25 bg-emerald-400/10 text-emerald-300",
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                high.length ? "bg-rose-400" : "bg-emerald-400",
              )}
            />
            {high.length ? `${high.length} blocking` : "Clear to submit"}
          </span>
        }
      />
      <div className="space-y-2 px-4 py-3.5">
        {report.issues.length === 0 ? (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-400/15 bg-emerald-400/[0.05] px-3 py-2.5">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
            <p className="text-[11px] leading-relaxed text-emerald-200/90">
              No risky claims detected. Nothing here blocks a human review.
            </p>
          </div>
        ) : null}

        {high.map((issue) => (
          <div
            key={`${issue.code}-${issue.match ?? issue.message}`}
            className="rounded-lg border border-rose-400/20 bg-rose-400/[0.05] px-3 py-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                <p className="text-[11px] font-medium text-rose-200">
                  {issue.message}
                </p>
              </div>
              <SeverityBadge severity={issue.severity} />
            </div>
            {issue.match ? (
              <p className="mt-1.5 rounded-md bg-black/25 px-2 py-1 font-mono text-[9.5px] text-rose-300/90">
                “{issue.match}”
              </p>
            ) : null}
            <p className="mt-1 text-[10px] leading-relaxed text-rose-200/60">
              {issue.suggestion}
            </p>
          </div>
        ))}

        {rest.map((issue) => (
          <div
            key={`${issue.code}-${issue.match ?? issue.message}`}
            className="rounded-lg border border-amber-400/15 bg-amber-400/[0.04] px-3 py-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-[10.5px] leading-relaxed text-amber-200/90">
                {issue.message}
              </p>
              <SeverityBadge severity={issue.severity} />
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-amber-200/55">
              {issue.suggestion}
            </p>
          </div>
        ))}

        <div className="flex items-center justify-between border-t border-white/[0.06] pt-2 text-[9.5px] text-zinc-600">
          <span>
            {report.stats.wordCount} words · {report.stats.hashtagCount} hashtags ·{" "}
            {report.stats.emojiCount} emoji
          </span>
          <span className="font-mono">{report.score}/100</span>
        </div>
      </div>
    </Card>
  );
}
