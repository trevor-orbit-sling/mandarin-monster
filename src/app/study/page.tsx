"use client";

import { useEffect, useMemo, useState } from "react";
import type { CardGrade } from "@/lib/types/domain";

type QueueCard = {
  id: string;
  front_trad: string;
  front_simp: string | null;
  pinyin: string | null;
  meaning_en: string;
  studyMode: "review" | "priority" | "new";
  isPriority: boolean;
  dueAt: string | null;
};

export default function StudyPage() {
  const [queue, setQueue] = useState<QueueCard[]>([]);
  const [index, setIndex] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [revealSimplified, setRevealSimplified] = useState(false);

  const current = useMemo(() => queue[index] ?? null, [queue, index]);

  async function loadSession() {
    setLoading(true);
    setMessage(null);
    try {
      const response = await fetch("/api/study/session?size=30");
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to load session");
      }
      setQueue(data.queue || []);
      setIndex(0);
      setRevealSimplified(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSession();
  }, []);

  async function submitGrade(grade: CardGrade) {
    if (!current) return;
    setLoading(true);
    setMessage(null);
    const startedAt = performance.now();

    try {
      const response = await fetch("/api/study/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardId: current.id,
          grade,
          responseMs: Math.round(performance.now() - startedAt),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to submit review");
      }

      setMessage(
        `Saved. XP +${data.xpDelta}${data.bonusAwarded ? " (daily bonus awarded)" : ""}`,
      );
      setIndex((prev) => prev + 1);
      setRevealSimplified(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mm-grid cols-2">
      <section className="mm-card">
        <h2>FSRS Session</h2>
        <button className="mm-button" onClick={loadSession} disabled={loading}>
          {loading ? "Loading..." : "Reload Session"}
        </button>
        <p className="mm-muted">
          Card {Math.min(index + 1, queue.length)} / {queue.length}
        </p>

        {current ? (
          <>
            <div className="mm-divider" />
            <p className="mm-muted">Mode: {current.studyMode}</p>
            <h3 style={{ fontSize: "2rem" }}>{current.front_trad}</h3>
            {revealSimplified ? <p>Simplified: {current.front_simp || "-"}</p> : null}
            <p>Pinyin: {current.pinyin || "-"}</p>
            <p>Meaning: {current.meaning_en}</p>
            {current.isPriority ? <span className="mm-chip">Priority</span> : null}

            <div className="mm-inline" style={{ marginTop: "0.8rem" }}>
              <button
                className="mm-button ghost"
                onClick={() => setRevealSimplified((v) => !v)}
              >
                {revealSimplified ? "Hide" : "Reveal"} Simplified
              </button>
              <button className="mm-button" onClick={() => submitGrade("again")}>
                Again
              </button>
              <button className="mm-button secondary" onClick={() => submitGrade("good")}>
                Good
              </button>
              <button className="mm-button" onClick={() => submitGrade("easy")}>
                Easy
              </button>
            </div>
          </>
        ) : (
          <p className="mm-muted">No cards in queue.</p>
        )}

        {message ? <p className="mm-muted">{message}</p> : null}
      </section>

      <section className="mm-card">
        <h3>Queue Rules</h3>
        <ul>
          <li>70% due reviews</li>
          <li>20% priority intake cards</li>
          <li>10% regular new cards</li>
        </ul>
        <p className="mm-muted">
          If a bucket is short, slots roll over to due, then priority, then new.
        </p>
      </section>
    </div>
  );
}
