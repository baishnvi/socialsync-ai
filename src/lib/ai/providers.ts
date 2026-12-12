/**
 * Multi-provider LLM client.
 *
 * Supports OpenAI-compatible endpoints (OpenAI, Groq, OpenRouter, custom),
 * Google Gemini and Anthropic. Every call is JSON-structured, validated with
 * Zod, retried on transient errors and — critically — falls back to the local
 * demo model so the product never hard-fails during a review demo.
 */

import { z } from "zod";
import { env, resolveProvider, type AiProviderName } from "@/lib/env";
import { normalizeHashtags } from "@/lib/compliance";
import { sleep, truncate } from "@/lib/utils";
import { generateMockContent, type MockGenerationInput } from "@/lib/ai/mock";

export type Platform = "FACEBOOK" | "INSTAGRAM";

export type DraftContent = {
  title: string;
  caption: string;
  hashtags: string[];
  cta: string;
  imagePrompt: string;
  bestTime: string;
};

export type GenerationBrief = {
  business: {
    name: string;
    industry: string;
    description: string;
    website?: string;
    targetAudience?: string;
  };
  topic: string;
  audience: string;
  tone: string;
  platforms: Platform[];
  keywords?: string[];
  instructions?: string;
  bannedPhrases?: string[];
  brandHashtags?: string[];
  nonce?: string;
};

export type RepairContext = {
  previous: DraftContent;
  issues: { message: string; suggestion?: string; match?: string }[];
};

export type AiDraftResponse = {
  draft: DraftContent;
  provider: Exclude<AiProviderName, "auto">;
  model: string;
  live: boolean;
  fallback: boolean;
  fallbackReason?: string;
  latencyMs: number;
  tokens?: { prompt?: number; completion?: number; total?: number };
};

const DraftSchema = z.object({
  title: z.string().trim().min(2).max(140),
  caption: z.string().trim().min(10),
  hashtags: z.preprocess(
    (value) => {
      if (typeof value === "string") return value.split(/[\s,]+/);
      if (Array.isArray(value)) return value;
      return [];
    },
    z.array(z.string()).min(1).max(40),
  ),
  cta: z.string().trim().max(200).optional().default(""),
  imagePrompt: z.string().trim().max(500).optional().default(""),
  bestTime: z.string().trim().max(120).optional().default(""),
});

const PROMPT_VERSION = "socialpilot-2026-02-v3";

const PLATFORM_GUIDANCE: Record<Platform, string> = {
  FACEBOOK:
    "Facebook: conversational, 1-3 short paragraphs, one clear CTA, 3-8 hashtags, links are clickable.",
  INSTAGRAM:
    "Instagram: strong scroll-stopping first line, line breaks for skimmability, 5-12 hashtags, CTA that works without links in the caption.",
};

function buildSystemPrompt(): string {
  return `You are SocialPilot, a senior social media strategist and copywriter working inside a publishing platform.

Write platform-native social content for the supplied business. Return ONLY valid JSON — no markdown, no code fences, no commentary — using exactly this shape:

{
  "title": "short internal title (max 90 chars)",
  "caption": "the full post caption with line breaks",
  "hashtags": ["#Relevant", "#Tags"],
  "cta": "one specific call to action sentence",
  "imagePrompt": "a detailed text-to-image prompt for a matching visual",
  "bestTime": "recommended posting window, e.g. Tue-Thu 11:00-13:00 IST"
}

NON-NEGOTIABLE RULES
- Never use unverifiable guarantees or absolute claims ("guaranteed", "100%", "#1", "world's best", "risk-free", "cure", "FDA approved", "scientifically proven").
- Never invent statistics, awards, certifications or customer counts.
- Never make medical, financial or legal promises.
- No engagement bait ("comment YES", "DM me").
- No placeholder text such as [Insert ...], {{business}}, Lorem ipsum. Use the real business details provided.
- Caption must be 280-1500 characters, visually broken into 2-4 paragraphs.
- Hashtags: 5-12, each starting with #, relevant to the topic, audience and business. Include the brand hashtag when supplied.
- CTA must be a single actionable sentence, max 120 characters.
- Match the requested tone precisely. Avoid generic AI phrasing like "In today's fast-paced world" or "Unlock the power of".
- Do not mention that the content is AI-generated.

${PLATFORM_GUIDANCE.INSTAGRAM}
${PLATFORM_GUIDANCE.FACEBOOK}`;
}

function buildUserPrompt(
  brief: GenerationBrief,
  repair?: RepairContext,
): string {
  const banned = (brief.bannedPhrases ?? []).filter(Boolean);
  const lines = [
    "BUSINESS PROFILE",
    `Name: ${brief.business.name}`,
    `Industry: ${brief.business.industry || "not specified"}`,
    `Description: ${brief.business.description || "not specified"}`,
    brief.business.website ? `Website: ${brief.business.website}` : "",
    `Primary audience: ${brief.audience}`,
    "",
    "REQUEST",
    `Topic: ${brief.topic}`,
    `Target audience: ${brief.audience}`,
    `Preferred tone: ${brief.tone}`,
    `Platforms: ${brief.platforms.join(", ")}`,
    (brief.keywords ?? []).length
      ? `Must-include ideas/keywords: ${(brief.keywords ?? []).join(", ")}`
      : "",
    brief.instructions ? `Extra instructions: ${brief.instructions}` : "",
    (brief.brandHashtags ?? []).length
      ? `Brand hashtags to include: ${(brief.brandHashtags ?? []).map((t) => (t.startsWith("#") ? t : `#${t}`)).join(" ")}`
      : "",
    banned.length
      ? `Banned phrases (must not appear anywhere): ${banned.join(" | ")}`
      : "",
    "",
    "OUTPUT: JSON only, following the required schema exactly.",
  ];
  if (repair) {
    lines.push(
      "",
      "REWRITE TASK — the previous draft failed brand-safety validation.",
      "Previous caption:",
      repair.previous.caption,
      "",
      "Issues to fix:",
      ...repair.issues.map(
        (issue, i) =>
          `${i + 1}. ${issue.message}${issue.match ? ` (found: "${issue.match}")` : ""}${issue.suggestion ? ` → ${issue.suggestion}` : ""}`,
      ),
      "",
      "Produce a fresh JSON draft that fixes every issue while keeping the original intent and tone. Do not merely censor words — rewrite the affected lines naturally.",
    );
  }
  return lines.filter((line) => line !== "").join("\n");
}

function parseDraftJson(text: string): DraftContent {
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Provider response did not contain a JSON object.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    throw new Error("Provider returned malformed JSON.");
  }
  const result = DraftSchema.parse(parsed);
  return {
    title: result.title,
    caption: result.caption.slice(0, 2100),
    hashtags: normalizeHashtags(result.hashtags).slice(0, 15),
    cta: result.cta.slice(0, 160),
    imagePrompt: result.imagePrompt.slice(0, 500),
    bestTime: result.bestTime,
  };
}

type ChatOptions = {
  system: string;
  user: string;
  provider: Exclude<AiProviderName, "auto" | "mock">;
  apiKey: string;
  baseUrl: string;
  model: string;
  signal: AbortSignal;
};

type RawCall = {
  text: string;
  tokens?: { prompt?: number; completion?: number; total?: number };
};

function tokenUsage(usage: unknown) {
  if (!usage || typeof usage !== "object") return undefined;
  const u = usage as Record<string, number>;
  const prompt =
    typeof u.prompt_tokens === "number"
      ? u.prompt_tokens
      : typeof u.input_tokens === "number"
        ? u.input_tokens
        : undefined;
  const completion =
    typeof u.completion_tokens === "number"
      ? u.completion_tokens
      : typeof u.output_tokens === "number"
        ? u.output_tokens
        : undefined;
  const total =
    typeof u.total_tokens === "number"
      ? u.total_tokens
      : prompt !== undefined && completion !== undefined
        ? prompt + completion
        : undefined;
  return { prompt, completion, total };
}

async function callOpenAiCompatible(
  options: ChatOptions,
  includeJsonMode = true,
): Promise<RawCall> {
  const body: Record<string, unknown> = {
    model: options.model,
    messages: [
      { role: "system", content: options.system },
      { role: "user", content: options.user },
    ],
    temperature: 0.85,
    max_tokens: 1600,
  };
  if (includeJsonMode) {
    body.response_format = { type: "json_object" };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${options.apiKey}`,
  };
  if (options.provider === "openrouter") {
    headers["HTTP-Referer"] = "https://socialpilot.ai";
    headers["X-Title"] = env.appName;
  }

  const response = await fetch(`${options.baseUrl}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: options.signal,
  });

  if (!response.ok) {
    const text = await response.text();
    if (
      includeJsonMode &&
      response.status === 400 &&
      /response_format/i.test(text)
    ) {
      return callOpenAiCompatible(options, false);
    }
    throw new Error(
      `${options.provider} responded ${response.status}: ${truncate(text, 220)}`,
    );
  }

  const json = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: unknown;
  };
  const text = json.choices?.[0]?.message?.content;
  if (!text) throw new Error(`${options.provider} returned an empty response.`);
  return { text, tokens: tokenUsage(json.usage) };
}

async function callGemini(options: ChatOptions): Promise<RawCall> {
  const response = await fetch(
    `${options.baseUrl}/models/${encodeURIComponent(options.model)}:generateContent?key=${encodeURIComponent(options.apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: options.system }] },
        contents: [{ role: "user", parts: [{ text: options.user }] }],
        generationConfig: {
          temperature: 0.9,
          maxOutputTokens: 1600,
          responseMimeType: "application/json",
        },
      }),
      signal: options.signal,
    },
  );

  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `gemini responded ${response.status}: ${truncate(text, 220)}`,
    );
  }

  const json = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    usageMetadata?: unknown;
  };
  const text = json.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? "")
    .join("");
  if (!text) throw new Error("gemini returned an empty response.");
  return { text, tokens: tokenUsage(json.usageMetadata) };
}

async function callAnthropic(options: ChatOptions): Promise<RawCall> {
  const response = await fetch(`${options.baseUrl}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": options.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: options.model,
      max_tokens: 1600,
      temperature: 0.9,
      system: options.system,
      messages: [{ role: "user", content: options.user }],
    }),
    signal: options.signal,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `anthropic responded ${response.status}: ${truncate(text, 220)}`,
    );
  }

  const json = (await response.json()) as {
    content?: { type: string; text?: string }[];
    usage?: unknown;
  };
  const text = json.content
    ?.filter((part) => part.type === "text")
    .map((part) => part.text ?? "")
    .join("");
  if (!text) throw new Error("anthropic returned an empty response.");
  return { text, tokens: tokenUsage(json.usage) };
}

async function callModel(
  provider: Exclude<AiProviderName, "auto" | "mock">,
  options: Omit<ChatOptions, "provider">,
): Promise<RawCall> {
  const full: ChatOptions = { ...options, provider };
  if (provider === "gemini") return callGemini(full);
  if (provider === "anthropic") return callAnthropic(full);
  return callOpenAiCompatible(full);
}

function toMockInput(brief: GenerationBrief): MockGenerationInput {
  return {
    businessName: brief.business.name,
    industry: brief.business.industry,
    description: brief.business.description,
    topic: brief.topic,
    audience: brief.audience,
    tone: brief.tone,
    platforms: brief.platforms,
    keywords: brief.keywords,
    instructions: brief.instructions,
    nonce: brief.nonce,
  };
}

export async function generateDraft(
  brief: GenerationBrief,
  repair?: RepairContext,
): Promise<AiDraftResponse> {
  const resolved = resolveProvider();
  const started = Date.now();
  const system = buildSystemPrompt();
  const user = buildUserPrompt(brief, repair);

  if (resolved.provider === "mock") {
    // A small, realistic latency keeps the streaming/progress UI meaningful.
    await sleep(700 + Math.round(Math.random() * 500));
    const mock = generateMockContent(toMockInput(brief));
    return {
      draft: mock,
      provider: "mock",
      model: resolved.model,
      live: false,
      fallback: false,
      latencyMs: Date.now() - started,
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.aiTimeoutMs);

  try {
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const raw = await callModel(resolved.provider, {
          system,
          user,
          apiKey: resolved.apiKey,
          baseUrl: resolved.baseUrl,
          model: resolved.model,
          signal: controller.signal,
        });
        const draft = parseDraftJson(raw.text);
        return {
          draft,
          provider: resolved.provider,
          model: resolved.model,
          live: true,
          fallback: false,
          latencyMs: Date.now() - started,
          tokens: raw.tokens,
        };
      } catch (error) {
        lastError = error;
        if (attempt === 0) await sleep(500);
      }
    }
    throw lastError;
  } catch (error) {
    const reason =
      error instanceof Error
        ? truncate(error.message, 200)
        : "Unknown AI provider error";
    console.warn("[ai] provider failed, using demo model:", reason);
    const mock = generateMockContent(toMockInput(brief));
    return {
      draft: mock,
      provider: "mock",
      model: "socialpilot-demo-v1",
      live: false,
      fallback: true,
      fallbackReason: reason,
      latencyMs: Date.now() - started,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function getAiRuntimeInfo() {
  const resolved = resolveProvider();
  return {
    provider: resolved.provider,
    model: resolved.model,
    live: resolved.provider !== "mock",
    mode: resolved.provider === "mock" ? "demo" : "live",
    keyConfigured:
      resolved.provider === "mock" ? false : Boolean(resolved.apiKey),
    promptVersion: PROMPT_VERSION,
    label:
      resolved.provider === "mock"
        ? "SocialPilot Demo Model (no API key configured)"
        : `${resolved.provider} · ${resolved.model}`,
  };
}

export { PROMPT_VERSION };
