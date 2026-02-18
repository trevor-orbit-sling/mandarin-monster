/* eslint-disable @typescript-eslint/no-explicit-any */
import { ok, serverError, unauthorized } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import { adminDb } from "@/lib/db";
import {
  hasConversationWithThreeTurns,
  reviewsCountToday,
  syncBadges,
  syncQuestProgress,
} from "@/lib/gamification/service";

export async function GET() {
  try {
    const { user } = await requireUser();
    if (!user) {
      return unauthorized();
    }

    const [quests, earnedNow] = await Promise.all([
      syncQuestProgress(user.id),
      syncBadges(user.id),
    ]);

    const db = adminDb();
    const [profileRes, streakRes, reviewCount, hasConversation, earnedBadgesRes] =
      await Promise.all([
        db
          .from("profiles")
          .select("xp_total,level,daily_goal_reviews")
          .eq("user_id", user.id)
          .maybeSingle(),
        db
          .from("streaks")
          .select("current_streak,longest_streak,last_completed_date")
          .eq("user_id", user.id)
          .maybeSingle(),
        reviewsCountToday(user.id),
        hasConversationWithThreeTurns(user.id),
        db
          .from("user_badges")
          .select("badge_id,badges!inner(code,name)")
          .eq("user_id", user.id),
      ]);

    const earnedBadges = (earnedBadgesRes.data ?? []).map((row: any) => {
      const badge = Array.isArray(row.badges) ? row.badges[0] : row.badges;
      return {
        badgeId: row.badge_id,
        code: badge?.code,
        name: badge?.name,
      };
    });

    return ok({
      streak: {
        current: streakRes.data?.current_streak ?? 0,
        longest: streakRes.data?.longest_streak ?? 0,
        lastCompletedDate: streakRes.data?.last_completed_date ?? null,
      },
      xp: profileRes.data?.xp_total ?? 0,
      level: profileRes.data?.level ?? 1,
      dailyGoalReviews: profileRes.data?.daily_goal_reviews ?? 20,
      dailyProgress: {
        reviewsToday: reviewCount,
        hasConversationWithThreeTurns: hasConversation,
      },
      quests,
      badges: {
        earned: earnedBadges,
        earnedNow,
      },
    });
  } catch (error) {
    return serverError("Failed to fetch gamification status", {
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
