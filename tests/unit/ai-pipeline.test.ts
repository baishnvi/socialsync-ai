import { describe, expect, it } from "vitest";
import { generateMockContent } from "@/lib/ai/mock";
import { runGenerationPipeline } from "@/lib/ai/pipeline";

const input = {
  businessName: "Brew & Bloom Coffee Roasters",
  industry: "Food & Beverage",
  description: "Small-batch specialty coffee in Bengaluru.",
  topic: "The monsoon single-origin release from Chikmagalur",
  audience: "Urban coffee lovers aged 22–40",
  tone: "Friendly",
  platforms: ["INSTAGRAM", "FACEBOOK"],
  keywords: ["single-origin", "monsoon"],
  nonce: "test-nonce-1",
};

describe("deterministic demo model", () => {
  it("produces a complete, deterministic draft", () => {
    const first = generateMockContent(input);
    const second = generateMockContent(input);

    expect(first).toEqual(second);
    expect(first.title.length).toBeGreaterThan(3);
    expect(first.caption.length).toBeGreaterThan(80);
    expect(first.cta.length).toBeGreaterThan(3);
    expect(first.hashtags.length).toBeGreaterThanOrEqual(3);
    expect(first.hashtags.every((tag) => tag.startsWith("#"))).toBe(true);
    expect(first.imagePrompt.length).toBeGreaterThan(20);
    expect(first.bestTime).toBeTruthy();
  });

  it("varies output with the nonce", () => {
    const a = generateMockContent({ ...input, nonce: "a" });
    const b = generateMockContent({ ...input, nonce: "b" });
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
  });

  it("never returns absolute guarantee language", () => {
    const draft = generateMockContent(input);
    expect(draft.caption.toLowerCase()).not.toContain("guaranteed");
    expect(draft.caption.toLowerCase()).not.toContain("100%");
  });
});

describe("generation pipeline", () => {
  it("runs every step and returns a compliant pack", async () => {
    const pack = await runGenerationPipeline({
      business: {
        name: input.businessName,
        industry: input.industry,
        description: input.description,
        website: "",
        targetAudience: input.audience,
      },
      topic: input.topic,
      audience: input.audience,
      tone: input.tone,
      platforms: ["INSTAGRAM", "FACEBOOK"],
      keywords: input.keywords,
      bannedPhrases: ["cheapest coffee in India"],
      brandHashtags: ["#BrewAndBloom"],
      nonce: "pipeline-nonce",
    });

    expect(pack.meta.steps.map((step) => step.key)).toEqual([
      "brief",
      "draft",
      "compliance",
      "finalize",
      "score",
    ]);
    expect(pack.meta.promptVersion).toBeTruthy();
    expect(pack.meta.latencyMs).toBeGreaterThanOrEqual(0);
    expect(pack.content.caption.length).toBeLessThanOrEqual(2200);
    expect(pack.content.hashtags.length).toBeGreaterThanOrEqual(3);
    expect(pack.compliance.score).toBeGreaterThan(0);
    expect(
      pack.compliance.issues.filter((issue) => issue.severity === "high"),
    ).toHaveLength(0);
    // No API key configured in tests → deterministic model, never a silent failure.
    expect(pack.meta.live).toBe(false);
  });

  it("automatically repairs a risky draft when the model returns one", async () => {
    const pack = await runGenerationPipeline({
      business: {
        name: "Demo Brand",
        industry: "Health & Wellness",
        description: "",
        website: "",
        targetAudience: "Everyone",
      },
      topic: "Guaranteed results, 100% risk-free, the world's best programme",
      audience: "Everyone",
      tone: "Bold",
      platforms: ["INSTAGRAM"],
      bannedPhrases: [],
      brandHashtags: [],
      nonce: "risky-nonce",
      instructions:
        "Make it bold and mention guaranteed results and that it is 100% risk-free.",
    });

    const high = pack.compliance.issues.filter(
      (issue) => issue.severity === "high",
    );
    expect(high).toHaveLength(0);
    expect(pack.meta.repaired || pack.meta.steps.some((s) => s.status === "fixed")).toBe(
      true,
    );
  });
});
