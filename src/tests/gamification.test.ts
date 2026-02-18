import { describe, expect, it } from "vitest";
import {
  completionBonusXp,
  levelFromXp,
  shouldAwardDailyCompletionBonus,
  xpForConversationTurn,
  xpForReview,
} from "@/lib/gamification/rules";

describe("gamification rules", () => {
  it("awards review XP by grade", () => {
    expect(xpForReview("again")).toBe(2);
    expect(xpForReview("good")).toBe(8);
    expect(xpForReview("easy")).toBe(10);
  });

  it("applies conversation and completion rules", () => {
    expect(xpForConversationTurn()).toBe(5);
    expect(completionBonusXp()).toBe(30);
    expect(
      shouldAwardDailyCompletionBonus({
        reviewCountToday: 20,
        hasConversationWithThreeTurns: true,
      }),
    ).toBe(true);
  });

  it("computes level from XP", () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(249)).toBe(1);
    expect(levelFromXp(250)).toBe(2);
    expect(levelFromXp(500)).toBe(3);
  });
});
