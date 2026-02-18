import Link from "next/link";

export default function HomePage() {
  return (
    <div className="mm-grid cols-2">
      <section className="mm-card">
        <h2>MVP Scaffold Ready</h2>
        <p>
          This build includes the full API surface and data model for import, FSRS
          review, guided conversation, media generation, and gamification.
        </p>
        <p className="mm-muted">
          Configure Supabase + OpenAI environment variables, run migrations, then
          use Auth to sign in.
        </p>
        <div className="mm-inline">
          <Link className="mm-button" href="/auth">
            Sign In / Sign Up
          </Link>
          <Link className="mm-button secondary" href="/dashboard">
            Open Dashboard
          </Link>
        </div>
      </section>
      <section className="mm-card">
        <h3>Primary Flows</h3>
        <ul>
          <li>Import HanziHero CSV/JSON using mapping wizard</li>
          <li>Run 30-card mixed FSRS session with priority intake boosts</li>
          <li>Start guided conversation scenario with full voice in/out APIs</li>
          <li>Track XP, streak, quests, and badges daily</li>
        </ul>
      </section>
    </div>
  );
}
