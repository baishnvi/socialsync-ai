import { describe, expect, it } from "vitest";
import {
  approveSchema,
  createPostSchema,
  generateSchema,
  registerSchema,
  updatePostSchema,
} from "@/lib/validation";

describe("validation schemas", () => {
  it("requires a timezone offset on scheduled approvals", () => {
    const withoutOffset = approveSchema.safeParse({
      mode: "schedule",
      scheduledFor: "2026-12-20T10:00:00",
    });
    expect(withoutOffset.success).toBe(false);

    const withOffset = approveSchema.safeParse({
      mode: "schedule",
      scheduledFor: "2026-12-20T10:00:00+05:30",
    });
    expect(withOffset.success).toBe(true);

    const immediate = approveSchema.safeParse({ mode: "now" });
    expect(immediate.success).toBe(true);
  });

  it("enforces password and email rules on register", () => {
    expect(
      registerSchema.safeParse({
        name: "A",
        email: "not-an-email",
        password: "short",
        businessName: "X",
      }).success,
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        name: "Aarav Mehta",
        email: "Aarav@Example.com",
        password: "longenough",
        businessName: "Brew & Bloom",
        industry: "Food & Beverage",
      }).success,
    ).toBe(true);
  });

  it("normalises email casing", () => {
    const parsed = registerSchema.parse({
      name: "Aarav Mehta",
      email: "Aarav@Example.com",
      password: "longenough",
      businessName: "Brew & Bloom",
    });
    expect(parsed.email).toBe("aarav@example.com");
  });

  it("requires at least one platform for generation", () => {
    expect(
      generateSchema.safeParse({
        topic: "A new coffee release",
        audience: "Coffee lovers",
        tone: "Friendly",
        platforms: [],
      }).success,
    ).toBe(false);
  });

  it("enforces 30 hashtags and the 2200 character caption limit", () => {
    const tooLong = createPostSchema.safeParse({
      title: "A title",
      topic: "A topic",
      audience: "Everyone",
      tone: "Friendly",
      platforms: ["INSTAGRAM"],
      caption: "a".repeat(2201),
      hashtags: [],
      cta: "",
    });
    expect(tooLong.success).toBe(false);

    const capped = createPostSchema.safeParse({
      title: "A title",
      topic: "A topic",
      audience: "Everyone",
      tone: "Friendly",
      platforms: ["INSTAGRAM"],
      caption: "Valid caption",
      hashtags: Array.from({ length: 31 }, (_, i) => `#tag${i}`),
      cta: "Go",
    });
    expect(capped.success).toBe(false);
  });

  it("rejects an empty update payload", () => {
    expect(updatePostSchema.safeParse({}).success).toBe(false);
    expect(updatePostSchema.safeParse({ caption: "New caption" }).success).toBe(
      true,
    );
  });
});
