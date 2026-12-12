/**
 * Content compliance + quality engine.
 *
 * Runs on the server before every approval and in the browser for live
 * feedback. Keeps risky marketing claims (guarantees, medical claims,
 * superlatives, custom brand-banned phrases) out of published content.
 *
 * Pure module: no Prisma or server imports, safe for client bundles.
 */

export type IssueSeverity = "high" | "medium" | "low";
export type IssueField = "caption" | "hashtags" | "cta" | "general";

export type ComplianceIssue = {
  code: string;
  severity: IssueSeverity;
  field: IssueField;
  message: string;
  match?: string;
  suggestion?: string;
};

export type QualityBreakdown = {
  clarity: number;
  engagement: number;
  brandSafety: number;
  platformFit: number;
};

export type ContentInput = {
  caption: string;
  hashtags: string[];
  cta: string;
};

export type ContentStats = {
  captionLength: number;
  wordCount: number;
  hashtagCount: number;
  emojiCount: number;
  sentenceCount: number;
  readTimeSeconds: number;
};

export type ComplianceReport = {
  ok: boolean;
  score: number;
  breakdown: QualityBreakdown;
  issues: ComplianceIssue[];
  stats: ContentStats;
  checkedAt: string;
};

export type ComplianceOptions = {
  bannedPhrases?: string[];
  platforms?: ("FACEBOOK" | "INSTAGRAM")[];
};

export const EMOJI_REGEX =
  /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}]/gu;

const PLATFORM_CAPTION_LIMIT = 2200;

type Rule = {
  code: string;
  pattern: RegExp;
  severity: IssueSeverity;
  field: IssueField;
  message: string;
  suggestion: string;
};

const RULES: Rule[] = [
  {
    code: "ABSOLUTE_GUARANTEE",
    pattern: /\b(guarantee(?:d|s)?|100\s?%|risk[-\s]?free|zero[-\s]risk|no[-\s]risk)\b/i,
    severity: "high",
    field: "caption",
    message: "Absolute guarantee language is not substantiable and can breach advertising rules.",
    suggestion: "Soften to “designed to help” or “up to”.",
  },
  {
    code: "MEDICAL_CLAIM",
    pattern: /\b(cures?|cured|heals?|healed|fda[-\s]?approved|clinically proven|diagnos(?:e|is|ed))\b/i,
    severity: "high",
    field: "caption",
    message: "Medical / health claims require regulatory substantiation.",
    suggestion: "Describe the experience instead of a medical outcome.",
  },
  {
    code: "FINANCIAL_PROMISE",
    pattern: /\b(get rich|guaranteed returns?|double your (?:money|income)|risk[-\s]?free investment)\b/i,
    severity: "high",
    field: "caption",
    message: "Financial return promises are regulated and cannot be guaranteed.",
    suggestion: "Remove the promise or add a clear disclaimer.",
  },
  {
    code: "SUPERLATIVE_CLAIM",
    pattern: /(?:^|\s)(?:#\s?1|no\.?\s?1|number\s+one|world'?s\s+best|best\s+in\s+the\s+world|unbeatable|perfect\s+for\s+everyone)(?:\s|$)/i,
    severity: "high",
    field: "caption",
    message: "Unverifiable superlatives (“#1”, “world's best”) can be treated as misleading.",
    suggestion: "Use a specific, provable proof point instead.",
  },
  {
    code: "FALSE_AUTHORITY",
    pattern: /\b(scientifically proven|studies prove|doctors recommend|experts agree)\b/i,
    severity: "high",
    field: "caption",
    message: "Claims of scientific authority need a cited, verifiable source.",
    suggestion: "Link to the actual study or drop the claim.",
  },
  {
    code: "FAKE_SCARCITY",
    pattern: /\b(only today|last chance|act now|hurry|limited time only)\b/i,
    severity: "medium",
    field: "caption",
    message: "Artificial urgency reads as spam and erodes trust.",
    suggestion: "Mention a real deadline or remove the urgency.",
  },
  {
    code: "MISLEADING_PRICING",
    pattern: /\b(cheapest|lowest price ever)\b/i,
    severity: "medium",
    field: "caption",
    message: "Price superlatives must be provable at the time of publishing.",
    suggestion: "State the actual offer instead.",
  },
  {
    code: "FAKE_ENGAGEMENT",
    pattern: /\b(comment\s+["']?(?:yes|link|me)["']?\s+(?:below|to get)|dm\s+(?:me|us)|whatsapp\s+me)\b/i,
    severity: "medium",
    field: "caption",
    message: "Engagement-bait and off-platform contact requests reduce reach.",
    suggestion: "Invite a genuine action and keep the conversation on-platform.",
  },
  {
    code: "CONTACT_SPAM",
    pattern: /(\+?\d[\d\s-]{8,}\d)/,
    severity: "low",
    field: "caption",
    message: "Phone numbers in captions look like spam on both platforms.",
    suggestion: "Move contact details to the profile or link in bio.",
  },
  {
    code: "PROFANITY",
    pattern: /\b(damn|shit|fuck|bitch|asshole)\b/i,
    severity: "high",
    field: "caption",
    message: "Profanity can get brand content down-ranked or removed.",
    suggestion: "Use brand-safe language.",
  },
];

/** Phrases so generic they deserve a warning rather than a block. */
const WEAK_HOOKS = [
  "check this out",
  "exciting news",
  "we are proud to announce",
  "don't miss out",
];

const CTA_POWER_WORDS = [
  "book",
  "shop",
  "save",
  "discover",
  "start",
  "join",
  "download",
  "explore",
  "try",
  "order",
  "grab",
  "claim",
  "tap",
  "learn",
  "get",
  "reserve",
  "follow",
  "share",
  "sign up",
];

export function normalizeHashtags(input: string[] | string): string[] {
  const raw = Array.isArray(input) ? input : input.split(/[\s,]+/);
  const seen = new Set<string>();
  const out: string[] = [];

  for (const item of raw) {
    const cleaned = item
      .trim()
      .replace(/^#+/, "")
      .replace(/[^A-Za-z0-9_\u00C0-\u024F]/g, "");
    if (!cleaned) continue;
    const tag = `#${cleaned}`;
    if (seen.has(tag.toLowerCase())) continue;
    seen.add(tag.toLowerCase());
    out.push(tag);
    if (out.length >= 30) break;
  }
  return out;
}

export function countEmojis(text: string): number {
  return (text.match(EMOJI_REGEX) ?? []).length;
}

export function getContentStats(
  content: Pick<ContentInput, "caption" | "hashtags">,
): ContentStats {
  const caption = content.caption ?? "";
  const words = caption.trim().split(/\s+/).filter(Boolean);
  const sentences = caption
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    captionLength: caption.length,
    wordCount: words.length,
    hashtagCount: content.hashtags?.length ?? 0,
    emojiCount: countEmojis(caption),
    sentenceCount: sentences.length,
    readTimeSeconds: Math.max(5, Math.round((words.length / 200) * 60)),
  };
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function validateContent(
  content: ContentInput,
  options: ComplianceOptions = {},
): ComplianceReport {
  const caption = content.caption ?? "";
  const cta = content.cta ?? "";
  const hashtags = normalizeHashtags(content.hashtags ?? []);
  const issues: ComplianceIssue[] = [];

  for (const rule of RULES) {
    const match = caption.match(rule.pattern);
    if (match) {
      issues.push({
        code: rule.code,
        severity: rule.severity,
        field: rule.field,
        message: rule.message,
        match: match[0].trim(),
        suggestion: rule.suggestion,
      });
    }
  }

  // Workspace-specific banned phrases
  const banned = (options.bannedPhrases ?? [])
    .map((p) => p.trim())
    .filter(Boolean);
  for (const phrase of banned) {
    const regex = new RegExp(escapeRegExp(phrase), "i");
    const match = caption.match(regex) ?? cta.match(regex);
    if (match) {
      issues.push({
        code: "BRAND_BANNED_PHRASE",
        severity: "high",
        field: caption.match(regex) ? "caption" : "cta",
        message: `“${phrase}” is on this workspace's banned-claims list.`,
        match: match[0],
        suggestion: "Remove it or replace it with an approved alternative.",
      });
    }
  }

  // Caption length + structure
  if (!caption.trim()) {
    issues.push({
      code: "CAPTION_EMPTY",
      severity: "high",
      field: "caption",
      message: "A caption is required before a post can be approved.",
      suggestion: "Generate or write a caption.",
    });
  } else {
    if (caption.length > PLATFORM_CAPTION_LIMIT) {
      issues.push({
        code: "CAPTION_TOO_LONG",
        severity: "high",
        field: "caption",
        message: `Instagram caps captions at ${PLATFORM_CAPTION_LIMIT.toLocaleString()} characters (currently ${caption.length.toLocaleString()}).`,
        suggestion: "Trim the caption before publishing.",
      });
    } else if (caption.length < 40) {
      issues.push({
        code: "CAPTION_TOO_SHORT",
        severity: "medium",
        field: "caption",
        message: "Very short captions rarely carry enough context to perform well.",
        suggestion: "Add a hook, one concrete benefit and a call to action.",
      });
    }
    if (caption.length > 1800) {
      issues.push({
        code: "CAPTION_NEAR_LIMIT",
        severity: "low",
        field: "caption",
        message: "This caption is close to the Instagram limit.",
        suggestion: "Consider moving detail into a carousel or thread.",
      });
    }
  }

  // ALL CAPS
  const capsWords = caption.match(/\b[A-Z]{5,}\b/g) ?? [];
  if (capsWords.length > 2) {
    issues.push({
      code: "EXCESSIVE_CAPS",
      severity: "medium",
      field: "caption",
      message: "Too many all-caps words can look promotional and hurt readability.",
      match: capsWords.slice(0, 3).join(", "),
      suggestion: "Use sentence case and emphasise with one short phrase.",
    });
  }

  if (/[!?]{3,}/.test(caption)) {
    issues.push({
      code: "PUNCTUATION_SPAM",
      severity: "low",
      field: "caption",
      message: "Repeated punctuation reads as clickbait.",
      suggestion: "Use a single exclamation mark at most.",
    });
  }

  const emojiCount = countEmojis(caption);
  if (emojiCount > 15) {
    issues.push({
      code: "TOO_MANY_EMOJIS",
      severity: "medium",
      field: "caption",
      message: "Too many emojis dilute the message.",
      suggestion: "Keep it to 3–6 relevant emojis.",
    });
  }

  for (const hook of WEAK_HOOKS) {
    if (caption.toLowerCase().includes(hook)) {
      issues.push({
        code: "WEAK_HOOK",
        severity: "low",
        field: "caption",
        message: "Generic phrasing reduces scroll-stopping power.",
        match: hook,
        suggestion: "Lead with a specific outcome or a surprising detail.",
      });
    }
  }

  // Hashtags
  if (hashtags.length < 3) {
    issues.push({
      code: "FEW_HASHTAGS",
      severity: "low",
      field: "hashtags",
      message: "Fewer than 3 hashtags limits discoverability.",
      suggestion: "Aim for 5–10 relevant hashtags.",
    });
  }
  if (hashtags.length > 15) {
    issues.push({
      code: "TOO_MANY_HASHTAGS",
      severity: "medium",
      field: "hashtags",
      message: "More than 15 hashtags looks spammy and can reduce reach.",
      suggestion: "Keep 5–12 tightly relevant hashtags.",
    });
  }

  // CTA
  if (!cta.trim()) {
    issues.push({
      code: "CTA_MISSING",
      severity: "medium",
      field: "cta",
      message: "Every post should ask the audience to do one thing.",
      suggestion: "Add a single, specific call to action.",
    });
  } else if (cta.length > 140) {
    issues.push({
      code: "CTA_TOO_LONG",
      severity: "low",
      field: "cta",
      message: "Long CTAs get ignored.",
      suggestion: "Keep it under 140 characters.",
    });
  }

  // ── Quality score ────────────────────────────────────────────
  const stats = getContentStats({ caption, hashtags });

  let clarity = 92;
  if (stats.captionLength < 80) clarity -= 18;
  if (stats.captionLength > 1600) clarity -= 10;
  if (stats.wordCount > 220) clarity -= 12;
  if (capsWords.length > 2) clarity -= 8;
  if (/[!?]{3,}/.test(caption)) clarity -= 6;
  if (stats.sentenceCount > 9) clarity -= 6;

  let engagement = 48;
  if (caption.includes("?")) engagement += 8;
  if (emojiCount >= 1 && emojiCount <= 10) engagement += 8;
  if (hashtags.length >= 3 && hashtags.length <= 12) engagement += 12;
  if (cta.trim()) engagement += 8;
  if (CTA_POWER_WORDS.some((w) => cta.toLowerCase().includes(w))) engagement += 8;
  if (caption.split("\n").filter(Boolean).length >= 3) engagement += 6;
  if (WEAK_HOOKS.some((h) => caption.toLowerCase().includes(h))) engagement -= 10;
  engagement = Math.min(100, engagement);

  const highCount = issues.filter((i) => i.severity === "high").length;
  const mediumCount = issues.filter((i) => i.severity === "medium").length;
  const lowCount = issues.filter((i) => i.severity === "low").length;
  let brandSafety = 100 - highCount * 34 - mediumCount * 9 - lowCount * 3;
  brandSafety = Math.max(0, Math.min(100, brandSafety));

  let platformFit = 100;
  if (stats.captionLength > PLATFORM_CAPTION_LIMIT) platformFit -= 55;
  else if (stats.captionLength > 1800) platformFit -= 15;
  if (hashtags.length > 15) platformFit -= 20;
  if (hashtags.length < 3) platformFit -= 10;
  if (options.platforms?.includes("INSTAGRAM") && cta.length > 140) platformFit -= 6;
  platformFit = Math.max(0, Math.min(100, platformFit));

  clarity = Math.max(0, Math.min(100, clarity));

  const score = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        clarity * 0.25 +
          engagement * 0.3 +
          brandSafety * 0.3 +
          platformFit * 0.15,
      ),
    ),
  );

  return {
    ok: highCount === 0,
    score,
    breakdown: { clarity, engagement, brandSafety, platformFit },
    issues,
    stats,
    checkedAt: new Date().toISOString(),
  };
}

export type AutoFixResult = ContentInput & {
  removedPhrases: string[];
  replacedClaims: string[];
};

/**
 * Deterministic, no-LLM repair used by the “Auto-fix” action and by the
 * generation pipeline when a provider returns a risky draft.
 */
export function autoFixContent(
  content: ContentInput,
  options: ComplianceOptions = {},
): AutoFixResult {
  let caption = content.caption ?? "";
  let cta = content.cta ?? "";
  const replacedClaims: string[] = [];
  const removedPhrases: string[] = [];

  const replacements: { pattern: RegExp; replacement: string; label: string }[] = [
    { pattern: /\b100\s?%/gi, replacement: "up to", label: "100%" },
    { pattern: /\bguarantee(?:d|s)?\b/gi, replacement: "designed to help", label: "guarantee" },
    { pattern: /\brisk[-\s]?free\b/gi, replacement: "low-risk", label: "risk-free" },
    { pattern: /\bzero[-\s]risk\b/gi, replacement: "considered", label: "zero-risk" },
    { pattern: /\bno[-\s]risk\b/gi, replacement: "carefully planned", label: "no-risk" },
    { pattern: /\bcures?\b/gi, replacement: "supports", label: "cure" },
    { pattern: /\bheals?\b/gi, replacement: "nourishes", label: "heal" },
    { pattern: /\bfda[-\s]?approved\b/gi, replacement: "quality-tested", label: "FDA approved" },
    { pattern: /\bclinically proven\b/gi, replacement: "love from our community", label: "clinically proven" },
    { pattern: /(?:world'?s\s+best|best\s+in\s+the\s+world|unbeatable)/gi, replacement: "loved by our customers", label: "superlative" },
    { pattern: /(?:^|\s)(?:#\s?1|no\.?\s?1|number\s+one)(?=\s|$)/gi, replacement: " a trusted", label: "#1" },
    { pattern: /\b(only today|last chance|act now|hurry|limited time only)\b/gi, replacement: "for a limited window", label: "fake urgency" },
    { pattern: /\b(cheapest|lowest price ever)\b/gi, replacement: "great value", label: "price superlative" },
    { pattern: /[!?]{3,}/g, replacement: "!", label: "repeated punctuation" },
    { pattern: /\b(get rich|guaranteed returns?|double your (?:money|income))\b/gi, replacement: "build long-term value", label: "financial promise" },
    { pattern: /\bdm\s+(?:me|us)\b/gi, replacement: "send us a message", label: "DM bait" },
    { pattern: /\b(clinically|scientifically)\s+proven\b/gi, replacement: "popular with our community", label: "authority claim" },
  ];

  for (const item of replacements) {
    if (!item.pattern.test(caption) && !item.pattern.test(cta)) continue;
    // Reset lastIndex for global regexes between test and replace.
    item.pattern.lastIndex = 0;
    caption = caption.replace(item.pattern, item.replacement);
    item.pattern.lastIndex = 0;
    cta = cta.replace(item.pattern, item.replacement);
    replacedClaims.push(item.label);
  }

  for (const phrase of options.bannedPhrases ?? []) {
    const trimmed = phrase.trim();
    if (!trimmed) continue;
    const regex = new RegExp(escapeRegExp(trimmed), "gi");
    if (regex.test(caption) || regex.test(cta)) {
      caption = caption.replace(new RegExp(escapeRegExp(trimmed), "gi"), "").replace(/\s{2,}/g, " ");
      cta = cta.replace(new RegExp(escapeRegExp(trimmed), "gi"), "").replace(/\s{2,}/g, " ");
      removedPhrases.push(trimmed);
    }
  }

  caption = caption
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\s+([,.!?])/g, "$1")
    .trim();

  cta = cta.replace(/[ \t]{2,}/g, " ").trim();

  return {
    caption,
    hashtags: normalizeHashtags(content.hashtags ?? []),
    cta,
    removedPhrases,
    replacedClaims,
  };
}

/** Convert an issue list into a compact human summary for toast messages. */
export function summarizeIssues(issues: ComplianceIssue[]): string {
  const high = issues.filter((i) => i.severity === "high");
  if (high.length) {
    return high[0].message;
  }
  const medium = issues.filter((i) => i.severity === "medium");
  if (medium.length) return medium[0].message;
  return "Content passed the brand-safety checks.";
}
