"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export default function AuthPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [session, setSession] = useState<Session | null>(null);

  const supabase = useMemo(() => {
    try {
      return createBrowserSupabaseClient();
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        setSession(data.session);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setMessage("Supabase env is not configured.");
      return;
    }

    setMessage("Working...");

    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setMessage(error ? error.message : "Signed in.");
      return;
    }

    const { error } = await supabase.auth.signUp({ email, password });
    setMessage(
      error
        ? error.message
        : "Sign-up complete. Check your email if confirmation is enabled.",
    );
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setMessage("Signed out.");
  }

  return (
    <div className="mm-grid cols-2">
      <section className="mm-card">
        <h2>Email Auth</h2>
        <form className="mm-form" onSubmit={onSubmit}>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          <div className="mm-inline">
            <button className="mm-button" type="submit">
              {mode === "signin" ? "Sign In" : "Sign Up"}
            </button>
            <button
              type="button"
              className="mm-button ghost"
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
            >
              Switch to {mode === "signin" ? "Sign Up" : "Sign In"}
            </button>
          </div>
        </form>
        {message ? <p className="mm-muted">{message}</p> : null}
      </section>

      <section className="mm-card">
        <h3>Session</h3>
        {session ? (
          <>
            <p>
              Signed in as <strong>{session.user.email}</strong>
            </p>
            <button className="mm-button secondary" onClick={signOut}>
              Sign Out
            </button>
          </>
        ) : (
          <p className="mm-muted">No active session.</p>
        )}
      </section>
    </div>
  );
}
