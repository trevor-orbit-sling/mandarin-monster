import { NextRequest } from "next/server";
import { badRequest, ok, serverError, unauthorized } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import { adminDb, todayDateKey } from "@/lib/db";
import { STUDY_SESSION_DEFAULT_SIZE } from "@/lib/constants";
import { composeStudyQueue, toQueueCard } from "@/lib/study/queue";
import type { StudyQueueCard } from "@/lib/types/domain";

function parseSize(request: NextRequest): number {
  const sizeParam = request.nextUrl.searchParams.get("size");
  if (!sizeParam) {
    return STUDY_SESSION_DEFAULT_SIZE;
  }

  const parsed = Number(sizeParam);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 200) {
    throw new Error("size must be a number between 1 and 200");
  }

  return Math.floor(parsed);
}

export async function GET(request: NextRequest) {
  try {
    const { user } = await requireUser();
    if (!user) {
      return unauthorized();
    }

    let size = STUDY_SESSION_DEFAULT_SIZE;
    try {
      size = parseSize(request);
    } catch (error) {
      return badRequest(error instanceof Error ? error.message : "Invalid size");
    }

    const db = adminDb();
    const now = new Date();
    const today = todayDateKey();

    const { data: cardRows, error: cardError } = await db
      .from("cards")
      .select(
        "id,user_id,hsk_term_id,front_trad,front_simp,pinyin,meaning_en,status,created_at,updated_at,fsrs_states(card_id,due_at,state),priority_intake(card_id,boost_until,boost_active,last_reviewed_on)",
      )
      .eq("user_id", user.id)
      .neq("status", "suspended")
      .limit(1000);

    if (cardError) {
      throw new Error(cardError.message);
    }

    const dueCards: StudyQueueCard[] = [];
    const priorityCards: StudyQueueCard[] = [];
    const newCards: StudyQueueCard[] = [];

    for (const card of cardRows ?? []) {
      const fsrs = Array.isArray(card.fsrs_states)
        ? card.fsrs_states[0]
        : card.fsrs_states;
      const priority = Array.isArray(card.priority_intake)
        ? card.priority_intake[0]
        : card.priority_intake;

      const base = {
        id: card.id,
        user_id: card.user_id,
        hsk_term_id: card.hsk_term_id,
        front_trad: card.front_trad,
        front_simp: card.front_simp,
        pinyin: card.pinyin,
        meaning_en: card.meaning_en,
        status: card.status,
        created_at: card.created_at,
        updated_at: card.updated_at,
      };

      const isPriorityActive =
        Boolean(priority?.boost_active) &&
        Boolean(priority?.boost_until) &&
        new Date(priority.boost_until) > now &&
        String(priority?.last_reviewed_on ?? "") !== today;

      const isDue = Boolean(fsrs?.due_at) && new Date(fsrs.due_at) <= now;

      if (isDue) {
        dueCards.push(toQueueCard(base, "review", fsrs?.due_at ?? null, isPriorityActive));
      }

      if (isPriorityActive) {
        priorityCards.push(
          toQueueCard(base, isDue ? "review" : "priority", fsrs?.due_at ?? null, true),
        );
      }

      if (card.status === "new" && !isPriorityActive && !isDue) {
        newCards.push(toQueueCard(base, "new", fsrs?.due_at ?? null, false));
      }
    }

    const queue = composeStudyQueue(dueCards, priorityCards, newCards, size);

    return ok({
      size,
      queue,
      counts: {
        due: dueCards.length,
        priority: priorityCards.length,
        new: newCards.length,
        selected: queue.length,
      },
    });
  } catch (error) {
    return serverError("Failed to load study session", {
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
