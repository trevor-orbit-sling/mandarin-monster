"use client";

import { useEffect, useState } from "react";

type StatusResponse = {
  streak: {
    current: number;
    longest: number;
    lastCompletedDate: string | null;
  };
  xp: number;
  level: number;
  dailyGoalReviews: number;
  dailyProgress: {
    reviewsToday: number;
    hasConversationWithThreeTurns: boolean;
  };
  quests: Array<{
    questId: string;
    code: string;
    name: string;
    progress: number;
    target: number;
    completed: boolean;
    xpReward: number;
  }>;
  badges: {
    earned: Array<{ badgeId: string; code: string; name: string }>;
    earnedNow: Array<{ badgeId: string; code: string }>;
  };
};

export default function DashboardPage() {
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function loadStatus() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/gamification/status");
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to load status");
      }
      setStatus(data as StatusResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStatus();
  }, []);

  return (
    <div className="mm-grid cols-2">
      <section className="mm-card">
        <h2>Daily Loop</h2>
        <button className="mm-button" onClick={loadStatus} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh Status"}
        </button>
        {error ? <p className="mm-muted">{error}</p> : null}
        {status ? (
          <>
            <div className="mm-divider" />
            <p>
              XP: <strong>{status.xp}</strong> | Level: <strong>{status.level}</strong>
            </p>
            <p>
              Streak: <strong>{status.streak.current}</strong> (best {status.streak.longest})
            </p>
            <p>
              Reviews today: <strong>{status.dailyProgress.reviewsToday}</strong> /
              {status.dailyGoalReviews}
            </p>
            <p>
              Conversation goal: {status.dailyProgress.hasConversationWithThreeTurns ? "Done" : "Pending"}
            </p>
          </>
        ) : null}
      </section>

      <section className="mm-card">
        <h3>Quests</h3>
        {status?.quests?.length ? (
          <ul>
            {status.quests.map((quest) => (
              <li key={quest.questId}>
                {quest.name} - {quest.progress}/{quest.target} {quest.completed ? "(Complete)" : ""}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mm-muted">No quests yet.</p>
        )}

        <div className="mm-divider" />

        <h3>Badges</h3>
        {status?.badges.earned.length ? (
          <p>
            {status.badges.earned.map((badge) => (
              <span key={badge.badgeId} className="mm-chip">
                {badge.name}
              </span>
            ))}
          </p>
        ) : (
          <p className="mm-muted">No badges earned yet.</p>
        )}
      </section>
    </div>
  );
}
