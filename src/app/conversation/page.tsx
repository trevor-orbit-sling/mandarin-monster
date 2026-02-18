"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";

type Template = {
  id: string;
  name: string;
  situation: string;
  difficulty_band: string;
};

type Turn = {
  speaker: "user" | "assistant";
  text: string;
  feedback?: {
    intentMatch: boolean;
    correctedPhrase: string;
    explanationEn: string;
  };
  audioUrl?: string | null;
};

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      resolve(text.split(",")[1] ?? "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function ConversationPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [context, setContext] = useState("");
  const [targetWords, setTargetWords] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [textInput, setTextInput] = useState("");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/conversation/templates")
      .then((res) => res.json())
      .then((data) => setTemplates(data.templates || []))
      .catch(() => setTemplates([]));
  }, []);

  async function startSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const response = await fetch("/api/conversation/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: templateId || undefined,
          customContext: context || undefined,
          targetWords: targetWords
            .split(",")
            .map((w) => w.trim())
            .filter(Boolean),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to start conversation");
      }

      setSessionId(data.sessionId);
      setTurns([{ speaker: "assistant", text: data.openingLine }]);
      setMessage("Session started.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  async function sendTurn() {
    if (!sessionId) return;

    setLoading(true);
    setMessage(null);

    try {
      const payload: {
        sessionId: string;
        text?: string;
        audioBase64?: string;
        audioMimeType?: string;
      } = {
        sessionId,
      };

      if (textInput.trim()) {
        payload.text = textInput.trim();
      }

      if (!payload.text && audioFile) {
        payload.audioBase64 = await fileToBase64(audioFile);
        payload.audioMimeType = audioFile.type;
      }

      const response = await fetch("/api/conversation/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to send turn");
      }

      setTurns((currentTurns) => [
        ...currentTurns,
        { speaker: "user", text: data.transcript },
        {
          speaker: "assistant",
          text: data.aiReply,
          feedback: data.feedback,
          audioUrl: data.audioUrl,
        },
      ]);
      setTextInput("");
      setAudioFile(null);
      setMessage(
        `Turn complete. XP +${data.xpDelta}${data.bonusAwarded ? " (daily bonus)" : ""}`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mm-grid cols-2">
      <section className="mm-card">
        <h2>Guided Conversation</h2>
        <form className="mm-form" onSubmit={startSession}>
          <label>
            Template
            <select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              <option value="">Custom</option>
              {templates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name} ({template.difficulty_band})
                </option>
              ))}
            </select>
          </label>
          <label>
            Situation context
            <input
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Practice asking for a project deadline extension"
            />
          </label>
          <label>
            Target words (comma separated)
            <input
              value={targetWords}
              onChange={(e) => setTargetWords(e.target.value)}
              placeholder="準備, 效率, 會議"
            />
          </label>
          <button className="mm-button" type="submit" disabled={loading}>
            {loading ? "Starting..." : "Start Session"}
          </button>
        </form>

        <div className="mm-divider" />

        <div className="mm-form">
          <label>
            Text turn
            <textarea
              rows={3}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Type your Mandarin response"
            />
          </label>
          <label>
            Or upload an audio clip
            <input
              type="file"
              accept="audio/*"
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                setAudioFile(e.target.files?.[0] ?? null)
              }
            />
          </label>
          <button
            className="mm-button secondary"
            type="button"
            onClick={sendTurn}
            disabled={!sessionId || loading}
          >
            {loading ? "Sending..." : "Send Turn"}
          </button>
        </div>

        {message ? <p className="mm-muted">{message}</p> : null}
      </section>

      <section className="mm-card">
        <h3>Dialogue</h3>
        {turns.length === 0 ? (
          <p className="mm-muted">Start a session to begin.</p>
        ) : (
          <div className="mm-form">
            {turns.map((turn, idx) => (
              <div key={`${turn.speaker}-${idx}`}>
                <strong>{turn.speaker === "user" ? "You" : "Tutor"}:</strong> {turn.text}
                {turn.feedback ? (
                  <p className="mm-muted">
                    Intent: {turn.feedback.intentMatch ? "Match" : "Miss"} | Suggested:
                    {" "}
                    {turn.feedback.correctedPhrase}
                  </p>
                ) : null}
                {turn.audioUrl ? (
                  <audio controls src={turn.audioUrl} style={{ width: "100%" }} />
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
