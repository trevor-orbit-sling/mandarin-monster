import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card,
  type CardInput,
  type Grade,
  type ReviewLog,
} from "ts-fsrs";
import type { CardGrade, FsrsStateRow } from "@/lib/types/domain";

const params = generatorParameters({
  enable_fuzz: false,
  enable_short_term: false,
});
const scheduler = fsrs(params);

export function mapGradeToRating(grade: CardGrade): Grade {
  switch (grade) {
    case "again":
      return Rating.Again as Grade;
    case "good":
      return Rating.Good as Grade;
    case "easy":
      return Rating.Easy as Grade;
    default:
      return Rating.Good as Grade;
  }
}

export function createFsrsCardFromRow(row: FsrsStateRow | null): CardInput | Card {
  if (!row) {
    return createEmptyCard();
  }

  return {
    due: row.due_at,
    stability: row.stability,
    difficulty: row.difficulty,
    elapsed_days: row.elapsed_days,
    scheduled_days: row.scheduled_days,
    learning_steps: row.learning_steps,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state,
    last_review: row.last_review,
  };
}

export function fsrsStateFromCard(cardId: string, card: Card) {
  return {
    card_id: cardId,
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    due_at: card.due.toISOString(),
    last_review: card.last_review ? card.last_review.toISOString() : null,
  };
}

export function applyFsrsReview(
  current: CardInput | Card,
  grade: CardGrade,
  now: Date,
): {
  nextCard: Card;
  reviewLog: ReviewLog;
} {
  const rating = mapGradeToRating(grade);
  const record = scheduler.next(current, now, rating);

  return {
    nextCard: record.card,
    reviewLog: record.log,
  };
}

export function stateToCardStatus(state: number): "learning" | "review" {
  if (state === State.Review) {
    return "review";
  }
  return "learning";
}
