/**
 * AI orchestration pipeline.
 *
 * A typed, instrumented graph of steps (an equivalent, dependency-light take on
 * LangGraph for a linear content workflow):
 *
 *   brief → draft → compliance → repair (conditional) → finalize → score
 *
 * Every step is timed and surfaced in the UI so reviewers can see exactly what
 * the pipeline did. Content can never skip the compliance guardrail.
 */

import {
  autoFixContent,
  normalizeHashtags,
  validateContent,
  type ComplianceReport,
} from "@/lib/compliance";
import {
  generateDraft,
  PROMPT_VERSION,
  type DraftContent,
  type GenerationBrief,
} from "@/lib/ai/providers";

export type GenerationStep = {
  key: string;
  label: string;
  status: "ok" | "warn" | "fixed";
  detail: string;
  ms: number;
};

export type GenerationMeta = {
  provider: string;
  model: string;
  live: boolean;
  fallback: boolean;
  fallbackReason?: string;
  latencyMs: number;
  steps: GenerationStep[];
  tokens?: { prompt?: number; completion?: number; total?: number };
  generatedAt: string;
  promptVersion: string;
  repaired: boolean;
  autoFixNotes: string[];
};

export type GeneratedPack = {
  content: DraftContent & { hashtags: string[] };
  compliance: ComplianceReport;
  meta: GenerationMeta;
};

function now() {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

export async function runGenerationPipeline(
  brief: GenerationBrief,
): Promise<GeneratedPack> {
  const pipelineStart = now();
  const steps: GenerationStep[] = [];
  let repaired = false;
  const autoFixNotes: string[] = [];

  // ── 1. Brief ────────────────────────────────────────────────
  const briefStart = now();
  const bannedCount = (brief.bannedPhrases ?? []).filter(Boolean).length;
  steps.push({
    key: "brief",
    label: "Campaign brief",
    status: "ok",
    detail: `${brief.platforms.join(" + ")} · ${brief.tone} tone${bannedCount ? ` · ${bannedCount} banned claims loaded` : ""}`,
    ms: Math.max(1, Math.round(now() - briefStart)),
  });

  // ── 2. Draft ────────────────────────────────────────────────
  const draftStart = now();
  const response = await generateDraft(brief);
  steps.push({
    key: "draft",
    label: response.live ? "AI draft" : "Draft generation",
    status: response.fallback ? "warn" : "ok",
    detail: response.fallback
      ? `Provider unavailable — demo model used (${response.fallbackReason ?? "unknown error"})`
      : `${response.provider} · ${response.model}`,
    ms: Math.round(now() - draftStart),
  });

  let content: DraftContent = {
    ...response.draft,
    hashtags: normalizeHashtags(response.draft.hashtags),
  };

  // ── 3. Compliance guardrail ─────────────────────────────────
  const complianceStart = now();
  let report = validateContent(content, {
    bannedPhrases: brief.bannedPhrases,
    platforms: brief.platforms,
  });

  if (!report.ok) {
    const issues = report.issues.filter((issue) => issue.severity === "high");
    if (response.live) {
      try {
        const repairedResponse = await generateDraft(brief, {
          previous: content,
          issues,
        });
        const candidate = {
          ...repairedResponse.draft,
          hashtags: normalizeHashtags(repairedResponse.draft.hashtags),
        };
        const candidateReport = validateContent(candidate, {
          bannedPhrases: brief.bannedPhrases,
          platforms: brief.platforms,
        });
        if (candidateReport.issues.filter((i) => i.severity === "high").length <
            report.issues.filter((i) => i.severity === "high").length) {
          content = candidate;
          report = candidateReport;
          repaired = true;
        }
      } catch {
        autoFixNotes.push("AI rewrite attempt failed — applied rule-based fixes.");
      }
    }

    // Deterministic safety net (always runs if risks remain).
    if (!report.ok) {
      const fixed = autoFixContent(content, {
        bannedPhrases: brief.bannedPhrases,
        platforms: brief.platforms,
      });
      content = {
        caption: fixed.caption,
        hashtags: fixed.hashtags,
        cta: fixed.cta || content.cta,
        title: content.title,
        imagePrompt: content.imagePrompt,
        bestTime: content.bestTime,
      };
      if (fixed.replacedClaims.length) {
        autoFixNotes.push(`Softened claims: ${fixed.replacedClaims.join(", ")}`);
      }
      if (fixed.removedPhrases.length) {
        autoFixNotes.push(
          `Removed banned phrases: ${fixed.removedPhrases.join(", ")}`,
        );
      }
      report = validateContent(content, {
        bannedPhrases: brief.bannedPhrases,
        platforms: brief.platforms,
      });
      repaired = repaired || autoFixNotes.length > 0;
    }
  }

  const highRemaining = report.issues.filter((i) => i.severity === "high").length;
  steps.push({
    key: "compliance",
    label: "Brand-safety guardrail",
    status: highRemaining > 0 ? "warn" : repaired ? "fixed" : "ok",
    detail:
      highRemaining > 0
        ? `${highRemaining} high-risk claim${highRemaining === 1 ? "" : "s"} still detected — fix before approval`
        : repaired
          ? `Risky claims rewritten automatically${autoFixNotes.length ? ` · ${autoFixNotes.join(" · ")}` : ""}`
          : `Passed ${report.issues.length ? `${report.issues.length} advisory check${report.issues.length === 1 ? "" : "s"}` : "all checks"} · score ${report.score}/100`,
    ms: Math.round(now() - complianceStart),
  });

  // ── 4. Finalise ─────────────────────────────────────────────
  const finalizeStart = now();
  let hashtags = normalizeHashtags(content.hashtags).slice(0, 12);
  if (hashtags.length < 3) {
    const fallbackTags = normalizeHashtags([
      ...(brief.brandHashtags ?? []),
      brief.business.name,
      brief.business.industry,
      "SocialMedia",
    ]);
    hashtags = normalizeHashtags([...hashtags, ...fallbackTags]).slice(0, 12);
  }
  const cta =
    content.cta.trim() ||
    "Tap the link in bio to learn more.";
  content = {
    ...content,
    caption: content.caption.slice(0, 2200).trim(),
    hashtags,
    cta: cta.slice(0, 160),
  };
  report = validateContent(content, {
    bannedPhrases: brief.bannedPhrases,
    platforms: brief.platforms,
  });
  steps.push({
    key: "finalize",
    label: "Platform formatting",
    status: "ok",
    detail: `${hashtags.length} hashtags · ${content.caption.length.toLocaleString()} / 2,200 characters · CTA set`,
    ms: Math.max(1, Math.round(now() - finalizeStart)),
  });

  // ── 5. Score ────────────────────────────────────────────────
  steps.push({
    key: "score",
    label: "Quality scoring",
    status: "ok",
    detail: `${report.score}/100 overall · clarity ${report.breakdown.clarity} · engagement ${report.breakdown.engagement} · safety ${report.breakdown.brandSafety}`,
    ms: 1,
  });

  return {
    content,
    compliance: report,
    meta: {
      provider: response.provider,
      model: response.model,
      live: response.live,
      fallback: response.fallback,
      fallbackReason: response.fallbackReason,
      latencyMs: Math.round(now() - pipelineStart),
      steps,
      tokens: response.tokens,
      generatedAt: new Date().toISOString(),
      promptVersion: PROMPT_VERSION,
      repaired,
      autoFixNotes,
    },
  };
}
