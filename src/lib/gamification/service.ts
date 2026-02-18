/* eslint-disable @typescript-eslint/no-explicit-any */
import { completionBonusXp, levelFromXp } from "@/lib/gamification/rules";
import { DAILY_REVIEW_GOAL } from "@/lib/constants";
import { adminDb, startOfTodayUtc, todayDateKey } from "@/lib/db";
import { logAppEvent } from "@/lib/api/events";

async function ensureProfile(userId: string) {
  const db = adminDb();
  const { data: profile } = await db
    .from("profiles")
    .select("user_id, xp_total, level")
    .eq("user_id", userId)
    .maybeSingle();

  if (profile) {
    return profile;
  }

  const { data: inserted, error } = await db
    .from("profiles")
    .insert({ user_id: userId, display_name: "Mandarin Learner" })
    .select("user_id, xp_total, level")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return inserted;
}

export async function addXp(input: {
  userId: string;
  xpDelta: number;
  reason: string;
  payload?: Record<string, unknown>;
}) {
  const db = adminDb();
  const profile = await ensureProfile(input.userId);
  const nextXp = (profile.xp_total ?? 0) + input.xpDelta;
  const nextLevel = levelFromXp(nextXp);

  const { error } = await db
    .from("profiles")
    .update({ xp_total: nextXp, level: nextLevel })
    .eq("user_id", input.userId);

  if (error) {
    throw new Error(error.message);
  }

  await logAppEvent({
    userId: input.userId,
    eventName: "xp_awarded",
    payload: {
      reason: input.reason,
      xpDelta: input.xpDelta,
      totalXp: nextXp,
      ...input.payload,
    },
  });

  return { xpTotal: nextXp, level: nextLevel };
}

export async function reviewsCountToday(userId: string): Promise<number> {
  const db = adminDb();
  const { count, error } = await db
    .from("app_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("event_name", "review_submitted")
    .gte("created_at", startOfTodayUtc().toISOString());

  if (error) {
    throw new Error(error.message);
  }

  return count ?? 0;
}

export async function hasConversationWithThreeTurns(userId: string): Promise<boolean> {
  const db = adminDb();
  const { data: sessions, error } = await db
    .from("conversation_sessions")
    .select("id")
    .eq("user_id", userId)
    .gte("started_at", startOfTodayUtc().toISOString())
    .order("started_at", { ascending: false })
    .limit(30);

  if (error) {
    throw new Error(error.message);
  }

  if (!sessions || sessions.length === 0) {
    return false;
  }

  for (const session of sessions) {
    const { count, error: turnError } = await db
      .from("conversation_turns")
      .select("id", { count: "exact", head: true })
      .eq("session_id", session.id);

    if (turnError) {
      throw new Error(turnError.message);
    }

    if ((count ?? 0) >= 3) {
      return true;
    }
  }

  return false;
}

export async function awardDailyCompletionIfEligible(userId: string) {
  const db = adminDb();
  const today = todayDateKey();

  const [reviewCount, hasConversation] = await Promise.all([
    reviewsCountToday(userId),
    hasConversationWithThreeTurns(userId),
  ]);

  if (reviewCount < DAILY_REVIEW_GOAL || !hasConversation) {
    return { awarded: false, bonusXp: 0 };
  }

  const { data: streak, error } = await db
    .from("streaks")
    .select("user_id, current_streak, longest_streak, last_completed_date")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  const existingDate = streak?.last_completed_date
    ? String(streak.last_completed_date)
    : null;

  if (existingDate === today) {
    return { awarded: false, bonusXp: 0 };
  }

  const yesterday = new Date(startOfTodayUtc().getTime() - 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const prevStreak = streak?.current_streak ?? 0;
  const continues = existingDate === yesterday;
  const nextCurrent = continues ? prevStreak + 1 : 1;
  const nextLongest = Math.max(streak?.longest_streak ?? 0, nextCurrent);

  await db.from("streaks").upsert(
    {
      user_id: userId,
      current_streak: nextCurrent,
      longest_streak: nextLongest,
      last_completed_date: today,
    },
    { onConflict: "user_id" },
  );

  const bonusXp = completionBonusXp();
  await addXp({
    userId,
    xpDelta: bonusXp,
    reason: "daily_completion_bonus",
    payload: {
      reviewsToday: reviewCount,
      hasConversation,
      streak: nextCurrent,
    },
  });

  return { awarded: true, bonusXp };
}

export async function syncQuestProgress(userId: string) {
  const db = adminDb();
  const today = todayDateKey();
  const start = startOfTodayUtc().toISOString();

  const [{ data: quests }, { count: reviewsToday }, { data: reviewEvents }] =
    await Promise.all([
      db.from("quests").select("id, code, rule_json, xp_reward, name"),
      db
        .from("app_events")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("event_name", "review_submitted")
        .gte("created_at", start),
      db
        .from("app_events")
        .select("event_payload")
        .eq("user_id", userId)
        .eq("event_name", "review_submitted")
        .gte("created_at", start),
    ]);

  if (!quests) {
    return [];
  }

  const conversationSessions = await db
    .from("conversation_sessions")
    .select("id")
    .eq("user_id", userId)
    .gte("started_at", start);

  const sessionIds = (conversationSessions.data ?? []).map((s: { id: string }) => s.id);
  let maxTurnsInSession = 0;
  if (sessionIds.length > 0) {
    for (const sessionId of sessionIds) {
      const turnCount = await db
        .from("conversation_turns")
        .select("id", { count: "exact", head: true })
        .eq("session_id", sessionId);

      maxTurnsInSession = Math.max(maxTurnsInSession, turnCount.count ?? 0);
    }
  }

  const nonAgainCount =
    reviewEvents?.reduce((sum: number, event: any) => {
      const grade = (event.event_payload as { grade?: string } | null)?.grade;
      return grade === "again" ? sum : sum + 1;
    }, 0) ?? 0;

  const result = [] as Array<{
    questId: string;
    code: string;
    name: string;
    progress: number;
    target: number;
    completed: boolean;
    xpReward: number;
  }>;

  for (const quest of quests) {
    const rule = (quest.rule_json ?? {}) as {
      type?: string;
      count?: number;
      hour?: number;
    };

    const target = Number(rule.count ?? 1);
    let progress = 0;

    if (rule.type === "reviews_before_hour") {
      const cutoff = new Date(startOfTodayUtc());
      cutoff.setUTCHours(rule.hour ?? 12, 0, 0, 0);
      const { count } = await db
        .from("app_events")
        .select("id", { head: true, count: "exact" })
        .eq("user_id", userId)
        .eq("event_name", "review_submitted")
        .gte("created_at", start)
        .lt("created_at", cutoff.toISOString());
      progress = count ?? 0;
    } else if (rule.type === "conversation_turns") {
      progress = maxTurnsInSession;
    } else if (rule.type === "review_streak_non_again") {
      progress = nonAgainCount;
    } else if (rule.type === "priority_words_in_dialogue") {
      const convoEvents = await db
        .from("app_events")
        .select("event_payload")
        .eq("user_id", userId)
        .eq("event_name", "conversation_turn")
        .gte("created_at", start);

      const set = new Set<string>();
      (convoEvents.data ?? []).forEach((row: any) => {
        const words =
          ((row.event_payload as { usedPriorityWords?: string[] } | null)
            ?.usedPriorityWords ?? []) || [];
        words.forEach((w) => set.add(String(w)));
      });
      progress = set.size;
    } else {
      progress = reviewsToday ?? 0;
    }

    const completed = progress >= target;

    await db.from("user_quest_progress").upsert(
      {
        user_id: userId,
        quest_id: quest.id,
        date_key: today,
        progress,
        completed_at: completed ? new Date().toISOString() : null,
      },
      { onConflict: "user_id,quest_id,date_key" },
    );

    result.push({
      questId: quest.id,
      code: quest.code,
      name: quest.name,
      progress,
      target,
      completed,
      xpReward: quest.xp_reward,
    });
  }

  return result;
}

export async function syncBadges(userId: string) {
  const db = adminDb();
  const [badgesRes, streakRes, reviewsRes, importsRes, sessionsRes, currentBadgesRes] =
    await Promise.all([
      db.from("badges").select("id, code, rule_json"),
      db
        .from("streaks")
        .select("current_streak, longest_streak")
        .eq("user_id", userId)
        .maybeSingle(),
      db
        .from("app_events")
        .select("id", { head: true, count: "exact" })
        .eq("user_id", userId)
        .eq("event_name", "review_submitted"),
      db
        .from("app_events")
        .select("id", { head: true, count: "exact" })
        .eq("user_id", userId)
        .eq("event_name", "import_completed"),
      db
        .from("conversation_sessions")
        .select("id", { head: true, count: "exact" })
        .eq("user_id", userId),
      db.from("user_badges").select("badge_id").eq("user_id", userId),
    ]);

  const badges = badgesRes.data ?? [];
  const existing = new Set((currentBadgesRes.data ?? []).map((x: any) => x.badge_id));

  const earned = [] as Array<{ badgeId: string; code: string }>;

  for (const badge of badges) {
    if (existing.has(badge.id)) {
      continue;
    }

    const rule = (badge.rule_json ?? {}) as { type?: string; count?: number };
    const target = Number(rule.count ?? 1);
    let qualifies = false;

    if (rule.type === "imports") {
      qualifies = (importsRes.count ?? 0) >= target;
    } else if (rule.type === "streak_days") {
      qualifies = (streakRes.data?.longest_streak ?? 0) >= target;
    } else if (rule.type === "reviews_total") {
      qualifies = (reviewsRes.count ?? 0) >= target;
    } else if (rule.type === "dialogues_total") {
      qualifies = (sessionsRes.count ?? 0) >= target;
    }

    if (qualifies) {
      await db.from("user_badges").insert({
        user_id: userId,
        badge_id: badge.id,
      });
      earned.push({ badgeId: badge.id, code: badge.code });
    }
  }

  return earned;
}
