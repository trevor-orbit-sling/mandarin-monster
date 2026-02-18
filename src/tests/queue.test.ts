import { describe, expect, it } from "vitest";
import { composeStudyQueue } from "@/lib/study/queue";
import type { StudyQueueCard } from "@/lib/types/domain";

function card(id: string, mode: StudyQueueCard["studyMode"]): StudyQueueCard {
  return {
    id,
    user_id: "u1",
    hsk_term_id: null,
    front_trad: id,
    front_simp: id,
    pinyin: null,
    meaning_en: id,
    status: mode === "new" ? "new" : "review",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    studyMode: mode,
    dueAt: null,
    isPriority: mode === "priority",
  };
}

describe("composeStudyQueue", () => {
  it("fills queue with 70/20/10 targets when enough cards exist", () => {
    const due = Array.from({ length: 21 }, (_, i) => card(`d${i}`, "review"));
    const priority = Array.from({ length: 6 }, (_, i) => card(`p${i}`, "priority"));
    const fresh = Array.from({ length: 3 }, (_, i) => card(`n${i}`, "new"));

    const queue = composeStudyQueue(due, priority, fresh, 30);

    expect(queue).toHaveLength(30);
    expect(queue.filter((x) => x.studyMode === "review")).toHaveLength(21);
    expect(queue.filter((x) => x.studyMode === "priority")).toHaveLength(6);
    expect(queue.filter((x) => x.studyMode === "new")).toHaveLength(3);
  });

  it("reallocates missing buckets to due first", () => {
    const due = Array.from({ length: 30 }, (_, i) => card(`d${i}`, "review"));
    const priority = Array.from({ length: 2 }, (_, i) => card(`p${i}`, "priority"));
    const fresh = Array.from({ length: 1 }, (_, i) => card(`n${i}`, "new"));

    const queue = composeStudyQueue(due, priority, fresh, 30);

    expect(queue).toHaveLength(30);
    expect(queue.filter((x) => x.id.startsWith("d"))).toHaveLength(27);
  });
});
