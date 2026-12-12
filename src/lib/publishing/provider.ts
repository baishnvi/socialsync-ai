/**
 * Mock social publishing provider.
 *
 * Clearly labelled as a mock in the UI and API responses. It faithfully
 * simulates the parts that matter for the assessment:
 *   • network latency (so jobs visibly move through Processing)
 *   • transient failures with retryable error codes
 *   • idempotency (the same key never publishes twice)
 *
 * Swapping in a real Meta Graph API client only requires implementing
 * `publishToPlatform` below.
 */

import { env } from "@/lib/env";
import { hashString, sleep } from "@/lib/utils";

export type PublishPlatform = "FACEBOOK" | "INSTAGRAM";

export type PublishRequest = {
  jobId: string;
  postId: string;
  platform: PublishPlatform;
  idempotencyKey: string;
  caption: string;
  hashtags: string[];
  cta: string;
  simulateFailure?: boolean;
};

export type PublishResult = {
  provider: string;
  providerRef: string;
  providerUrl: string;
  publishedAt: string;
  deduplicated: boolean;
  mocked: true;
};

export class PublishingError extends Error {
  code: string;
  retryable: boolean;
  constructor(message: string, code: string, retryable = true) {
    super(message);
    this.name = "PublishingError";
    this.code = code;
    this.retryable = retryable;
  }
}

const FAILURES = [
  {
    message: "Meta rate limit reached while creating the post (429).",
    code: "RATE_LIMITED",
  },
  {
    message: "Upstream media container timed out (504).",
    code: "PROVIDER_TIMEOUT",
  },
  {
    message: "Temporary provider outage — media service unavailable (503).",
    code: "PROVIDER_UNAVAILABLE",
  },
  {
    message: "Transient network error while uploading the post (ECONNRESET).",
    code: "NETWORK_ERROR",
  },
];

/**
 * Process-local idempotency cache. The database job status is the primary
 * duplicate-publishing guard; this mirrors what a real provider-side
 * idempotency key does.
 */
const publishedKeys = new Map<string, PublishResult>();

export function __resetMockProviderForTests() {
  publishedKeys.clear();
}

export function providerDisplayName(): string {
  return "Mock Social Provider (Meta Graph API compatible shape)";
}

export async function publishToPlatform(
  request: PublishRequest,
): Promise<PublishResult> {
  const existing = publishedKeys.get(request.idempotencyKey);
  if (existing) {
    return { ...existing, deduplicated: true };
  }

  // Simulated provider latency (1.1s – 2.9s) so the dashboard shows the
  // Processing state and reviewers can watch the lifecycle live.
  const latency = 1_100 + Math.round(Math.random() * 1_800);
  await sleep(latency);

  const shouldFail =
    request.simulateFailure === true ||
    Math.random() < env.mockFailureRate;

  if (shouldFail) {
    const failure = FAILURES[hashString(request.jobId) % FAILURES.length];
    throw new PublishingError(failure.message, failure.code, true);
  }

  const ref = `mock_${request.platform.toLowerCase()}_${hashString(
    `${request.idempotencyKey}:${request.postId}`,
  ).toString(36)}`;
  const result: PublishResult = {
    provider: "mock-meta",
    providerRef: ref,
    providerUrl: `https://mock.socialpilot.dev/${request.platform.toLowerCase()}/${ref}`,
    publishedAt: new Date().toISOString(),
    deduplicated: false,
    mocked: true,
  };

  publishedKeys.set(request.idempotencyKey, result);
  return result;
}

/** Used by the health/dashboard UI. */
export function getPublishingProviderInfo() {
  return {
    provider: "mock-meta",
    label: providerDisplayName(),
    mode: "mock" as const,
    failureRate: env.mockFailureRate,
    supports: ["FACEBOOK", "INSTAGRAM"] as PublishPlatform[],
  };
}
