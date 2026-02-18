import { DAILY_REVIEW_GOAL, XP } from "@/lib/constants";
import type { CardGrade } from "@/lib/types/domain";

export function xpForReview(grade: CardGrade): number {
  return XP.review[grade];
}

export function xpForConversationTurn(): number {
  return XP.conversationTurn;
}

export function shouldAwardDailyCompletionBonus(input: {
  reviewCountToday: number;
  hasConversationWithThreeTurns: boolean;
}): boolean {
  return (
    input.reviewCountToday >= DAILY_REVIEW_GOAL &&
    input.hasConversationWithThreeTurns
  );
}

export function levelFromXp(totalXp: number): number {
  return Math.max(1, Math.floor(totalXp / 250) + 1);
}

export function completionBonusXp(): number {
  return XP.dailyCompletionBonus;
}
