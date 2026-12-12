import { describe, expect, it } from "vitest";
import {
  POST_STATUSES,
  canCancelStatus,
  canRejectStatus,
  canTransition,
  derivePostStatus,
  editRequiresReapproval,
  isEditableStatus,
  isPublishingUnlocked,
  nextRetryDelay,
} from "@/lib/domain/post-machine";

describe("post state machine", () => {
  it("allows the happy path from draft to published", () => {
    const path = [
      ["DRAFT", "PENDING_APPROVAL"],
      ["PENDING_APPROVAL", "APPROVED"],
      ["APPROVED", "QUEUED"],
      ["QUEUED", "PROCESSING"],
      ["PROCESSING", "PUBLISHED"],
    ] as const;
    for (const [from, to] of path) {
      expect(canTransition(from, to)).toBe(true);
    }
  });

  it("never allows publishing straight from a draft", () => {
    expect(canTransition("DRAFT", "PUBLISHED")).toBe(false);
    expect(canTransition("PENDING_APPROVAL", "PUBLISHED")).toBe(false);
  });

  it("treats published as terminal", () => {
    expect(canTransition("PUBLISHED", "QUEUED")).toBe(false);
    expect(canTransition("PUBLISHED", "CANCELLED")).toBe(false);
  });

  it("requires a recorded approval before publishing", () => {
    expect(isPublishingUnlocked({ approvedAt: null })).toBe(false);
    expect(isPublishingUnlocked({ approvedAt: new Date() })).toBe(true);
    expect(isPublishingUnlocked({ approvedAt: new Date().toISOString() })).toBe(
      true,
    );
  });

  it("derives aggregate status from platform jobs", () => {
    expect(
      derivePostStatus([{ status: "PUBLISHED" }, { status: "PUBLISHED" }]),
    ).toBe("PUBLISHED");
    expect(
      derivePostStatus([{ status: "PUBLISHED" }, { status: "FAILED" }]),
    ).toBe("PARTIALLY_PUBLISHED");
    expect(
      derivePostStatus([{ status: "PROCESSING" }, { status: "QUEUED" }]),
    ).toBe("PROCESSING");
    expect(
      derivePostStatus([{ status: "SCHEDULED" }, { status: "SCHEDULED" }]),
    ).toBe("SCHEDULED");
    expect(derivePostStatus([{ status: "FAILED" }])).toBe("FAILED");
    expect(derivePostStatus([])).toBeNull();
    expect(
      derivePostStatus([{ status: "CANCELLED" }, { status: "CANCELLED" }]),
    ).toBe("CANCELLED");
    expect(
      derivePostStatus([
        { status: "PUBLISHED" },
        { status: "CANCELLED" },
      ]),
    ).toBe("PUBLISHED");
  });

  it("backs off exponentially with a cap", () => {
    const fixed = () => 0.5;
    expect(nextRetryDelay(1, 5_000, 120_000, 0.2, fixed)).toBe(5_000);
    expect(nextRetryDelay(2, 5_000, 120_000, 0.2, fixed)).toBe(15_000);
    expect(nextRetryDelay(3, 5_000, 120_000, 0.2, fixed)).toBe(45_000);
    expect(nextRetryDelay(4, 5_000, 120_000, 0.2, fixed)).toBe(120_000);
    expect(nextRetryDelay(9, 5_000, 120_000, 0.2, fixed)).toBe(120_000);
  });

  it("stays within the jitter band", () => {
    for (const attempt of [1, 2, 3, 4]) {
      const low = nextRetryDelay(attempt, 5_000, 120_000, 0.2, () => 0);
      const high = nextRetryDelay(attempt, 5_000, 120_000, 0.2, () => 1);
      expect(low).toBeLessThan(high);
      expect(low).toBeGreaterThanOrEqual(1_000);
    }
  });

  it("classifies editable, rejectable and cancellable statuses", () => {
    expect(isEditableStatus("DRAFT")).toBe(true);
    expect(isEditableStatus("SCHEDULED")).toBe(true);
    expect(isEditableStatus("PUBLISHED")).toBe(false);
    expect(isEditableStatus("PROCESSING")).toBe(false);

    expect(canRejectStatus("PENDING_APPROVAL")).toBe(true);
    expect(canRejectStatus("FAILED")).toBe(true);
    expect(canRejectStatus("PUBLISHED")).toBe(false);
    expect(canRejectStatus("CANCELLED")).toBe(false);

    expect(canCancelStatus("SCHEDULED")).toBe(true);
    expect(canCancelStatus("PUBLISHED")).toBe(false);

    expect(editRequiresReapproval("SCHEDULED")).toBe(true);
    expect(editRequiresReapproval("QUEUED")).toBe(true);
    expect(editRequiresReapproval("DRAFT")).toBe(false);
  });

  it("exposes every status once", () => {
    expect(new Set(POST_STATUSES).size).toBe(POST_STATUSES.length);
    expect(POST_STATUSES).toContain("PARTIALLY_PUBLISHED");
  });
});
