"use client";

import { FormEvent, useState } from "react";

export default function IntakePage() {
  const [words, setWords] = useState("");
  const [context, setContext] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setResult(null);

    const parsedWords = words
      .split(/[\n,]/)
      .map((w) => w.trim())
      .filter(Boolean);

    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          words: parsedWords,
          context,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to add intake words");
      }

      setResult(`Queued ${data.items.length} words. Boost until ${data.boostUntil}`);
      setWords("");
      setContext("");
    } catch (error) {
      setResult(error instanceof Error ? error.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mm-grid cols-2">
      <section className="mm-card">
        <h2>Quick Intake</h2>
        <p className="mm-muted">
          Add words fast and push them to the front of the queue for 7 days.
        </p>
        <form className="mm-form" onSubmit={onSubmit}>
          <label>
            Words (comma or newline separated)
            <textarea
              rows={7}
              value={words}
              onChange={(e) => setWords(e.target.value)}
              placeholder="報告\n效率\n環境"
            />
          </label>
          <label>
            Context (optional)
            <input
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Preparing for a project update meeting"
            />
          </label>
          <button className="mm-button" type="submit" disabled={loading}>
            {loading ? "Adding..." : "Add to Priority Queue"}
          </button>
        </form>
        {result ? <p className="mm-muted">{result}</p> : null}
      </section>

      <section className="mm-card">
        <h3>Priority Behavior</h3>
        <ul>
          <li>Cards stay prioritized for up to 7 days</li>
          <li>Priority deactivates after 2 consecutive non-Again reviews</li>
          <li>New intake words should appear in your next session</li>
        </ul>
      </section>
    </div>
  );
}
