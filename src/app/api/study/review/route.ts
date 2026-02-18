import { NextRequest } from "next/server";
import { z } from "zod";
import { badRequest, ok, serverError, unauthorized } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import { adminDb, assertCardOwnership, todayDateKey } from "@/lib/db";
import {
  applyFsrsReview,
  createFsrsCardFromRow,
  fsrsStateFromCard,
  stateToCardStatus,
} from "@/lib/fsrs/scheduler";
import type { CardGrade, FsrsStateRow } from "@/lib/types/domain";
import { addXp, awardDailyCompletionIfEligible } from "@/lib/gamification/service";
import { xpForReview } from "@/lib/gamification/rules";
import { logAppEvent } from "@/lib/api/events";

const reviewSchema = z.object({
  cardId: z.string().uuid(),
  grade: z.enum(["again", "good", "easy"]),
  responseMs: z.number().int().positive().max(600000).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireUser();
    if (!user) {
      return unauthorized();
    }

    const body = await request.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Invalid review payload", parsed.error.flatten());
    }

    const { cardId, grade, responseMs } = parsed.data;
    await assertCardOwnership(user.id, cardId);

    const db = adminDb();

    const { data: fsrsRow, error: fsrsError } = await db
      .from("fsrs_states")
      .select(
        "card_id,stability,difficulty,elapsed_days,scheduled_days,learning_steps,reps,lapses,state,due_at,last_review,updated_at",
      )
      .eq("card_id", cardId)
      .maybeSingle();

    if (fsrsError) {
      throw new Error(fsrsError.message);
    }

    const currentCardState = createFsrsCardFromRow((fsrsRow as FsrsStateRow | null) ?? null);
    const stateBefore = fsrsRow ?? null;
    const now = new Date();
    const { nextCard, reviewLog } = applyFsrsReview(currentCardState, grade as CardGrade, now);

    const nextFsrsState = fsrsStateFromCard(cardId, nextCard);
    const nextStatus = stateToCardStatus(nextCard.state);

    const { error: upsertStateError } = await db
      .from("fsrs_states")
      .upsert(nextFsrsState, { onConflict: "card_id" });

    if (upsertStateError) {
      throw new Error(upsertStateError.message);
    }

    const { error: updateCardError } = await db
      .from("cards")
      .update({ status: nextStatus })
      .eq("id", cardId)
      .eq("user_id", user.id);

    if (updateCardError) {
      throw new Error(updateCardError.message);
    }

    const { error: logError } = await db.from("review_logs").insert({
      card_id: cardId,
      grade,
      reviewed_at: now.toISOString(),
      response_ms: responseMs ?? null,
      state_before: stateBefore,
      state_after: {
        ...nextFsrsState,
        review_log: reviewLog,
      },
    });

    if (logError) {
      throw new Error(logError.message);
    }

    const { data: priorityRow } = await db
      .from("priority_intake")
      .select("card_id,non_again_streak,boost_until")
      .eq("card_id", cardId)
      .maybeSingle();

    if (priorityRow) {
      const nextStreak = grade === "again" ? 0 : (priorityRow.non_again_streak ?? 0) + 1;
      const stillWithinWindow = new Date(priorityRow.boost_until) > now;
      const shouldStayActive = stillWithinWindow && nextStreak < 2;

      await db
        .from("priority_intake")
        .update({
          non_again_streak: nextStreak,
          boost_active: shouldStayActive,
          last_reviewed_on: todayDateKey(now),
        })
        .eq("card_id", cardId);
    }

    await logAppEvent({
      userId: user.id,
      eventName: "review_submitted",
      payload: {
        cardId,
        grade,
      },
    });

    const xpDelta = xpForReview(grade as CardGrade);
    const profileAfterReview = await addXp({
      userId: user.id,
      xpDelta,
      reason: "review",
      payload: { cardId, grade },
    });

    const bonus = await awardDailyCompletionIfEligible(user.id);

    return ok({
      cardId,
      nextDue: nextCard.due.toISOString(),
      fsrsState: nextFsrsState,
      xpDelta: xpDelta + bonus.bonusXp,
      bonusAwarded: bonus.awarded,
      profile: profileAfterReview,
    });
  } catch (error) {
    return serverError("Failed to submit review", {
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
