# Mandarin Monster - User Stories

## Epic 1: Authentication and Profile
1. As a learner, I want to sign up with email/password so my progress persists across sessions.
Acceptance criteria:
- `Auth` page supports sign-up and sign-in using Supabase Auth.
- Session state can be viewed and user can sign out.

2. As a learner, I want a profile seeded on account creation so defaults are ready without manual setup.
Acceptance criteria:
- New auth user auto-creates `profiles` and `streaks` rows.
- Default script mode is `traditional`, daily review goal defaults to `20`.

## Epic 2: HanziHero Import and Baseline Migration
3. As a learner, I want to preview HanziHero CSV/JSON imports before commit so I can map columns safely.
Acceptance criteria:
- `/api/import/hanzihero/preview` returns columns, sample rows, and suggested mapping.
- Required field status indicates script and meaning availability.

4. As a learner, I want a guided mapping wizard so non-standard export columns still import correctly.
Acceptance criteria:
- UI allows mapping `trad/simp`, `meaning`, optional `pinyin/mastery`.
- Commit is blocked until required mapping exists.

5. As a learner, I want imported mastery converted to due dates so prior knowledge is respected.
Acceptance criteria:
- Mastery bands map to due windows: `>=90 -> 30d`, `70-89 -> 14d`, `40-69 -> 3d`, `<40 -> now`.
- Missing mastery defaults to due now.

## Epic 3: Daily FSRS Study Loop
6. As a learner, I want a mixed daily queue so I see due cards, urgent intake cards, and new cards.
Acceptance criteria:
- `/api/study/session` composes queue at `70/20/10` with overflow reallocation.
- Queue includes `studyMode`, priority flag, and due metadata.

7. As a learner, I want 3-button grading (`Again/Good/Easy`) so reviews stay fast.
Acceptance criteria:
- `/api/study/review` accepts only these 3 grades.
- Grade maps to FSRS ratings `1/3/4`.
- `fsrs_states` and `review_logs` persist before/after state snapshots.

8. As a learner, I want traditional-first card presentation with optional simplified reveal.
Acceptance criteria:
- Study page displays traditional front by default.
- One-click toggle reveals simplified.

## Epic 4: Priority Intake
9. As a learner, I want quick intake of urgent words so I can prepare for immediate scenarios.
Acceptance criteria:
- `/api/intake` accepts a word list and optional context.
- Intake card receives 7-day priority boost.

10. As a learner, I want priority to retire after demonstrated recall so queue pressure fades naturally.
Acceptance criteria:
- Priority deactivates after 2 consecutive non-Again reviews or boost expiration.
- Priority cards are skipped for same-day repeat if already reviewed.

## Epic 5: Guided Conversation Practice
11. As a learner, I want scenario-driven conversation sessions so speaking practice is contextual.
Acceptance criteria:
- `/api/conversation/sessions` creates session from template + custom context.
- Opening assistant line and scenario goals are returned.

12. As a learner, I want voice/text turns so I can practice speaking naturally.
Acceptance criteria:
- `/api/conversation/turn` supports text input or audio transcription.
- Pipeline runs `STT -> dialogue -> TTS` and stores turns.

13. As a learner, I want sentence-level feedback so I know how to sound native.
Acceptance criteria:
- Each assistant turn returns `intentMatch`, corrected native phrase, and short English explanation.

## Epic 6: Media and Mnemonics
14. As a learner, I want to attach my own images to cards so memory palaces use personal context.
Acceptance criteria:
- `/api/media/image/upload` issues signed upload URL and stores media metadata.

15. As a learner, I want AI image generation for mnemonics so I can create visual hooks fast.
Acceptance criteria:
- `/api/media/image/generate` generates image bytes and stores card media row.
- Metadata includes prompt and style tags.

16. As a learner, I want native Chinese TTS for cards/conversation so listening practice is always available.
Acceptance criteria:
- `/api/media/tts` returns signed playable audio URL.
- Audio can optionally be attached to a card.

17. As a learner, I want structured Hanzi Movie fields so each character has reusable mnemonic components.
Acceptance criteria:
- `card_mnemonics` stores `keyword/scene/actor/action/object/story_note`.
- Import/intake creates baseline mnemonic rows.

## Epic 7: Gamification Loop
18. As a learner, I want XP for reviews and conversations so consistent effort feels rewarding.
Acceptance criteria:
- XP rules apply: `again=2`, `good=8`, `easy=10`, conversation turn `+5`.
- Profile level updates from total XP.

19. As a learner, I want streak logic tied to real daily completion so habit formation is meaningful.
Acceptance criteria:
- Daily completion requires `>=20` reviews and one conversation with `>=3` turns.
- Completion awards bonus XP `+30` once per day and updates streak.

20. As a learner, I want quests/badges so I can track milestones and short-term goals.
Acceptance criteria:
- `/api/gamification/status` returns quest progress and earned badges.
- Curated quest definitions and badge rules are seeded.

## Epic 8: Platform and Reliability
21. As a learner, I want PWA installability so the app is easy to open daily on mobile/desktop.
Acceptance criteria:
- App includes web manifest and standalone display mode.

22. As a maintainer, I want provider adapters so Nano Banana Pro can be integrated without rewriting app logic.
Acceptance criteria:
- Provider interfaces exist for STT/TTS/image/dialogue.
- OpenAI is default implementation behind adapter registry.

23. As a maintainer, I want audit events so I can inspect progression and failures.
Acceptance criteria:
- Significant actions log to `app_events` (reviews, imports, conversation turns, xp awards).

## Implementation Status (Current Scaffold)
- Endpoints scaffolded: all MVP contract routes plus template fetch route.
- Pages scaffolded: `auth`, `dashboard`, `study`, `intake`, `conversation`, `import`.
- Database scaffolding: migration and seed SQL files included.
- Tests scaffolded: unit coverage for queue composition, FSRS mapping, mastery scheduling, and gamification rules.
