import { beforeEach, describe, expect, it } from "vitest";
import {
  PublishingError,
  __resetMockProviderForTests,
  getPublishingProviderInfo,
  publishToPlatform,
} from "@/lib/publishing/provider";

const baseRequest = {
  jobId: "job_test_1",
  postId: "post_test_1",
  platform: "INSTAGRAM" as const,
  idempotencyKey: "sp-post_test_1-instagram",
  caption: "A quiet morning, a slow cup.",
  hashtags: ["#Coffee"],
  cta: "Tap the link in bio.",
};

describe("mock publishing provider", () => {
  beforeEach(() => {
    process.env.MOCK_FAILURE_RATE = "0";
    __resetMockProviderForTests();
  });

  it("publishes and returns a stable provider reference", async () => {
    const result = await publishToPlatform(baseRequest);
    expect(result.mocked).toBe(true);
    expect(result.deduplicated).toBe(false);
    expect(result.providerRef).toMatch(/^mock_instagram_/);
    expect(result.providerUrl).toContain(result.providerRef);
    expect(result.publishedAt).toBeTruthy();
  }, 15_000);

  it("is idempotent for the same key", async () => {
    const first = await publishToPlatform(baseRequest);
    const second = await publishToPlatform(baseRequest);

    expect(second.providerRef).toBe(first.providerRef);
    expect(second.deduplicated).toBe(true);
  }, 20_000);

  it("treats a different post as a different publish", async () => {
    const first = await publishToPlatform(baseRequest);
    const second = await publishToPlatform({
      ...baseRequest,
      jobId: "job_test_2",
      postId: "post_test_2",
      idempotencyKey: "sp-post_test_2-instagram",
    });
    expect(second.providerRef).not.toBe(first.providerRef);
    expect(second.deduplicated).toBe(false);
  }, 20_000);

  it("throws a retryable PublishingError when failure is simulated", async () => {
    process.env.MOCK_FAILURE_RATE = "1";
    await expect(
      publishToPlatform({
        ...baseRequest,
        jobId: "job_sim_fail",
        simulateFailure: true,
      }),
    ).rejects.toBeInstanceOf(PublishingError);

    try {
      await publishToPlatform({
        ...baseRequest,
        jobId: "job_sim_fail_2",
        simulateFailure: true,
      });
    } catch (error) {
      const publishingError = error as PublishingError;
      expect(publishingError.retryable).toBe(true);
      expect(publishingError.code).toBeTruthy();
    }
  }, 20_000);

  it("reports provider metadata for the UI", () => {
    const info = getPublishingProviderInfo();
    expect(info.mode).toBe("mock");
    expect(info.supports).toEqual(["FACEBOOK", "INSTAGRAM"]);
    expect(info.label).toContain("Mock");
  });
});
