import { describe, expect, it } from "vitest";
import { createEmptyCard } from "ts-fsrs";
import { applyFsrsReview, mapGradeToRating } from "@/lib/fsrs/scheduler";

describe("FSRS scheduler adapter", () => {
  it("maps grades to expected ratings", () => {
    expect(mapGradeToRating("again")).toBe(1);
    expect(mapGradeToRating("good")).toBe(3);
    expect(mapGradeToRating("easy")).toBe(4);
  });

  it("returns a next due card state", () => {
    const card = createEmptyCard(new Date("2026-01-01T00:00:00Z"));
    const now = new Date("2026-01-01T00:01:00Z");

    const result = applyFsrsReview(card, "good", now);

    expect(result.nextCard.due.getTime()).toBeGreaterThanOrEqual(now.getTime());
    expect(result.reviewLog.rating).toBe(3);
  });
});
