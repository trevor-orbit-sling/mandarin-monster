# Mandarin Monster

MVP scaffold for a daily Mandarin learning app with:
- HSK (traditional-first) card model
- FSRS-based review scheduling
- HanziHero CSV/JSON import
- Guided conversation practice (voice/text)
- Media generation/upload hooks
- Gamification (XP, streaks, quests, badges)

## Stack
- Next.js App Router + TypeScript
- Supabase (Auth, Postgres, Storage)
- OpenAI provider adapters (STT/TTS/dialogue/image)

## Quick Start
1. Install dependencies:
```bash
npm install
```

2. Copy env file and fill values:
```bash
cp .env.example .env.local
```

3. Apply Supabase schema + seed:
- Run SQL in `supabase/migrations/20260218221500_mandarin_monster_init.sql`
- Run SQL in `supabase/seed.sql`
- Create storage bucket `card-media` (or set `SUPABASE_STORAGE_MEDIA_BUCKET`)

4. Start app:
```bash
npm run dev
```

5. Open `http://localhost:3000`.

## Scripts
- `npm run dev` - start development server
- `npm run lint` - eslint checks
- `npm run build` - production build
- `npm run typecheck` - TypeScript check
- `npm run test` - run unit tests
- `npm run test:watch` - watch mode tests

## API Surface
Implemented route scaffolds:
- `POST /api/import/hanzihero/preview`
- `POST /api/import/hanzihero/commit`
- `GET /api/study/session`
- `POST /api/study/review`
- `POST /api/intake`
- `POST /api/conversation/sessions`
- `POST /api/conversation/turn`
- `POST /api/media/image/generate`
- `POST /api/media/image/upload`
- `POST /api/media/tts`
- `GET /api/gamification/status`
- `GET /api/conversation/templates` (supporting route for UI)

## Notes
- App currently requires Supabase config for auth and persistence.
- OpenAI-dependent endpoints return fallback or validation errors if `OPENAI_API_KEY` is missing.
- Next.js currently warns that `middleware` convention is deprecated in v16; migration to `proxy.ts` is a follow-up task.
