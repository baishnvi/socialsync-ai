import { describe, expect, it } from "vitest";
import {
  autoFixContent,
  countEmojis,
  getContentStats,
  normalizeHashtags,
  validateContent,
} from "@/lib/compliance";

const base = {
  caption:
    "Our new monsoon single-origin is here. Floral up front, with a slow honeyed finish. Roasted in small batches every Tuesday.",
  hashtags: ["#Coffee", "#SingleOrigin", "#BrewAndBloom"],
  cta: "Tap the link in bio to meet the lot.",
};

describe("normalizeHashtags", () => {
  it("adds the hash, strips punctuation, de-duplicates case-insensitively", () => {
    expect(
      normalizeHashtags(["coffee", "#Coffee", " single-origin ", "#Brew & Bloom"]),
    ).toEqual(["#coffee", "#singleorigin", "#BrewBloom"]);
  });

  it("accepts a raw string", () => {
    expect(normalizeHashtags("#One, two  #three")).toEqual([
      "#One",
      "#two",
      "#three",
    ]);
  });

  it("drops empty entries", () => {
    expect(normalizeHashtags(["", "  ", "#"])).toEqual([]);
  });
});

describe("validateContent", () => {
  it("passes clean brand-safe content", () => {
    const report = validateContent(base, { platforms: ["INSTAGRAM"] });
    expect(report.ok).toBe(true);
    expect(report.issues.filter((i) => i.severity === "high")).toHaveLength(0);
    expect(report.score).toBeGreaterThanOrEqual(60);
    expect(report.breakdown.brandSafety).toBeGreaterThan(80);
  });

  it("blocks absolute guarantees as a high-severity issue", () => {
    const report = validateContent(
      { ...base, caption: "Guaranteed results, 100% risk-free." },
      { platforms: ["INSTAGRAM"] },
    );
    expect(report.ok).toBe(false);
    const codes = report.issues.map((issue) => issue.code);
    expect(codes).toContain("ABSOLUTE_GUARANTEE");
    expect(report.breakdown.brandSafety).toBeLessThan(60);
  });

  it("blocks medical claims", () => {
    const report = validateContent(
      { ...base, caption: "This coffee cures fatigue and heals headaches." },
      { platforms: ["FACEBOOK"] },
    );
    expect(report.issues.some((issue) => issue.code === "MEDICAL_CLAIM")).toBe(
      true,
    );
  });

  it("flags unverifiable superlatives", () => {
    const report = validateContent(
      { ...base, caption: "The world's best coffee, number one in the city." },
      { platforms: ["INSTAGRAM"] },
    );
    expect(
      report.issues.some((issue) => issue.code === "SUPERLATIVE_CLAIM"),
    ).toBe(true);
  });

  it("enforces workspace banned phrases", () => {
    const report = validateContent(
      { ...base, caption: "We are the cheapest coffee in India, honestly." },
      { bannedPhrases: ["cheapest coffee in india"], platforms: ["INSTAGRAM"] },
    );
    expect(
      report.issues.some((issue) => issue.code === "BRAND_BANNED_PHRASE"),
    ).toBe(true);
    expect(report.ok).toBe(false);
  });

  it("flags captions over the Instagram limit", () => {
    const report = validateContent(
      { ...base, caption: "a".repeat(2300) },
      { platforms: ["INSTAGRAM"] },
    );
    expect(
      report.issues.some((issue) => issue.code === "CAPTION_TOO_LONG"),
    ).toBe(true);
  });

  it("flags too many hashtags and missing hashtags", () => {
    const tooMany = validateContent(
      {
        ...base,
        hashtags: Array.from({ length: 22 }, (_, i) => `#tag${i}`),
      },
      { platforms: ["INSTAGRAM"] },
    );
    expect(
      tooMany.issues.some((issue) => issue.code === "TOO_MANY_HASHTAGS"),
    ).toBe(true);

    const none = validateContent(
      { ...base, hashtags: [] },
      { platforms: ["INSTAGRAM"] },
    );
    expect(
      none.issues.some((issue) => issue.code === "FEW_HASHTAGS"),
    ).toBe(true);
  });

  it("flags cringe urgency and engagement bait", () => {
    const report = validateContent(
      {
        ...base,
        caption: "Only today! Act now — comment YES below to claim your prize!!!",
      },
      { platforms: ["FACEBOOK"] },
    );
    const codes = report.issues.map((issue) => issue.code);
    expect(codes).toContain("FAKE_SCARCITY");
    expect(codes).toContain("FAKE_ENGAGEMENT");
  });

  it("scores a weaker caption lower than a clean one", () => {
    const clean = validateContent(base, { platforms: ["INSTAGRAM"] });
    const weak = validateContent(
      {
        caption: "check this out",
        hashtags: [],
        cta: "",
      },
      { platforms: ["INSTAGRAM"] },
    );
    expect(weak.score).toBeLessThan(clean.score);
  });
});

describe("autoFixContent", () => {
  it("softens guarantees and removes banned phrases", () => {
    const fixed = autoFixContent(
      {
        caption:
          "Guaranteed results, 100% risk-free. Only today — our magic beans are here!",
        hashtags: ["coffee", "#Coffee", "#coffee"],
        cta: "Act now",
      },
      {
        bannedPhrases: ["magic beans"],
        platforms: ["INSTAGRAM"],
      },
    );

    const lowered = fixed.caption.toLowerCase();
    expect(lowered).not.toContain("guaranteed");
    expect(lowered).not.toContain("100%");
    expect(lowered).not.toContain("risk-free");
    expect(lowered).not.toContain("only today");
    expect(lowered).not.toContain("magic beans");
    expect(fixed.replacedClaims.length).toBeGreaterThan(0);
    expect(fixed.removedPhrases).toContain("magic beans");
    expect(new Set(fixed.hashtags.map((t) => t.toLowerCase())).size).toBe(
      fixed.hashtags.length,
    );
  });

  it("produces a report with fewer high-risk issues than the original", () => {
    const original = {
      caption:
        "Guaranteed to cure fatigue — scientifically proven, 100% risk-free, and the cheapest coffee in India. Act now!",
      hashtags: ["#Coffee"],
      cta: "DM us",
    };
    const before = validateContent(original, {
      bannedPhrases: ["cheapest coffee in india"],
      platforms: ["INSTAGRAM"],
    });
    const fixed = autoFixContent(original, {
      bannedPhrases: ["cheapest coffee in india"],
      platforms: ["INSTAGRAM"],
    });
    const after = validateContent(
      {
        caption: fixed.caption,
        hashtags: fixed.hashtags,
        cta: fixed.cta,
      },
      { bannedPhrases: ["cheapest coffee in india"], platforms: ["INSTAGRAM"] },
    );

    const countHigh = (issues: { severity: string }[]) =>
      issues.filter((issue) => issue.severity === "high").length;

    expect(countHigh(before.issues)).toBeGreaterThan(0);
    expect(countHigh(after.issues)).toBeLessThan(countHigh(before.issues));
  });
});

describe("content stats", () => {
  it("counts emojis and words", () => {
    expect(countEmojis("Hello ☕️ world 🎉🚀")).toBeGreaterThanOrEqual(2);
    const stats = getContentStats({
      caption: "One two three. Four five!",
      hashtags: ["#a", "#b"],
    });
    expect(stats.wordCount).toBeGreaterThanOrEqual(4);
    expect(stats.hashtagCount).toBe(2);
    expect(stats.sentenceCount).toBeGreaterThanOrEqual(1);
  });
});
