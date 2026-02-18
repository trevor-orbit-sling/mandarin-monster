import { STUDY_QUEUE_RATIOS, STUDY_SESSION_DEFAULT_SIZE } from "@/lib/constants";
import type { StudyQueueCard, UserCard } from "@/lib/types/domain";

function allocateBuckets(size: number) {
  const reviewTarget = Math.floor(size * STUDY_QUEUE_RATIOS.review);
  const priorityTarget = Math.floor(size * STUDY_QUEUE_RATIOS.priority);
  const newTarget = size - reviewTarget - priorityTarget;

  return {
    review: reviewTarget,
    priority: priorityTarget,
    new: newTarget,
  };
}

function take<T>(items: T[], count: number): T[] {
  if (count <= 0) {
    return [];
  }
  return items.slice(0, count);
}

export function composeStudyQueue(
  dueCards: StudyQueueCard[],
  priorityCards: StudyQueueCard[],
  newCards: StudyQueueCard[],
  size = STUDY_SESSION_DEFAULT_SIZE,
): StudyQueueCard[] {
  const targets = allocateBuckets(size);

  const pickedReview = take(dueCards, targets.review);
  const pickedPriority = take(priorityCards, targets.priority);
  const pickedNew = take(newCards, targets.new);

  const pickedIds = new Set([
    ...pickedReview.map((x) => x.id),
    ...pickedPriority.map((x) => x.id),
    ...pickedNew.map((x) => x.id),
  ]);

  let remaining =
    size - (pickedReview.length + pickedPriority.length + pickedNew.length);

  const dueSpill = dueCards.filter((c) => !pickedIds.has(c.id));
  const prioritySpill = priorityCards.filter((c) => !pickedIds.has(c.id));
  const newSpill = newCards.filter((c) => !pickedIds.has(c.id));

  const extraReview = take(dueSpill, remaining);
  extraReview.forEach((x) => pickedIds.add(x.id));
  remaining -= extraReview.length;

  const extraPriority = take(
    prioritySpill.filter((c) => !pickedIds.has(c.id)),
    remaining,
  );
  extraPriority.forEach((x) => pickedIds.add(x.id));
  remaining -= extraPriority.length;

  const extraNew = take(
    newSpill.filter((c) => !pickedIds.has(c.id)),
    remaining,
  );

  return [
    ...pickedReview,
    ...pickedPriority,
    ...pickedNew,
    ...extraReview,
    ...extraPriority,
    ...extraNew,
  ];
}

export function toQueueCard(
  card: UserCard,
  mode: StudyQueueCard["studyMode"],
  dueAt: string | null,
  isPriority: boolean,
): StudyQueueCard {
  return {
    ...card,
    studyMode: mode,
    dueAt,
    isPriority,
  };
}
