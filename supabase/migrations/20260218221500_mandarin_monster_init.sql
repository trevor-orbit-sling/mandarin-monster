-- Mandarin Monster MVP schema
create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, coalesce(new.email, 'new user'))
  on conflict (user_id) do nothing;

  insert into public.streaks (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Mandarin Learner',
  script_mode_default text not null default 'traditional' check (script_mode_default in ('traditional', 'simplified')),
  daily_goal_reviews integer not null default 20,
  xp_total integer not null default 0,
  level integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.hsk_terms (
  id uuid primary key default gen_random_uuid(),
  hsk_level integer not null check (hsk_level between 1 and 9),
  trad text not null,
  simp text not null,
  pinyin text,
  meaning_en text not null,
  term_type text not null default 'word' check (term_type in ('word', 'character')),
  created_at timestamptz not null default now(),
  unique (hsk_level, trad, simp)
);

create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  hsk_term_id uuid references public.hsk_terms(id) on delete set null,
  front_trad text not null,
  front_simp text,
  pinyin text,
  meaning_en text not null,
  status text not null default 'new' check (status in ('new', 'learning', 'review', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, front_trad, meaning_en)
);

create table if not exists public.card_mnemonics (
  card_id uuid primary key references public.cards(id) on delete cascade,
  keyword text,
  scene text,
  actor text,
  action text,
  object text,
  story_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.card_media (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards(id) on delete cascade,
  media_type text not null check (media_type in ('image', 'audio')),
  source_type text not null check (source_type in ('user_upload', 'ai_generated')),
  storage_path text not null,
  provider text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.fsrs_states (
  card_id uuid primary key references public.cards(id) on delete cascade,
  stability double precision not null default 0,
  difficulty double precision not null default 0,
  elapsed_days integer not null default 0,
  scheduled_days integer not null default 0,
  learning_steps integer not null default 0,
  reps integer not null default 0,
  lapses integer not null default 0,
  state integer not null default 0,
  due_at timestamptz not null default now(),
  last_review timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.review_logs (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards(id) on delete cascade,
  grade text not null check (grade in ('again', 'good', 'easy')),
  reviewed_at timestamptz not null default now(),
  response_ms integer,
  state_before jsonb not null,
  state_after jsonb not null
);

create table if not exists public.priority_intake (
  card_id uuid primary key references public.cards(id) on delete cascade,
  boost_until timestamptz not null,
  boost_reason text,
  boost_active boolean not null default true,
  non_again_streak integer not null default 0,
  last_reviewed_on date,
  updated_at timestamptz not null default now()
);

create table if not exists public.conversation_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  situation text not null,
  target_functions jsonb not null default '[]'::jsonb,
  difficulty_band text not null default 'hsk1-2',
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  template_id uuid references public.conversation_templates(id) on delete set null,
  custom_context text,
  target_words jsonb not null default '[]'::jsonb,
  started_at timestamptz not null default now()
);

create table if not exists public.conversation_turns (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.conversation_sessions(id) on delete cascade,
  speaker text not null check (speaker in ('user', 'assistant')),
  text text not null,
  audio_path text,
  feedback_json jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.quests (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  rule_json jsonb not null,
  xp_reward integer not null default 10,
  created_at timestamptz not null default now()
);

create table if not exists public.user_quest_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  quest_id uuid not null references public.quests(id) on delete cascade,
  date_key date not null,
  progress integer not null default 0,
  completed_at timestamptz,
  primary key (user_id, quest_id, date_key)
);

create table if not exists public.badges (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  rule_json jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.user_badges (
  user_id uuid not null references auth.users(id) on delete cascade,
  badge_id uuid not null references public.badges(id) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, badge_id)
);

create table if not exists public.streaks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  current_streak integer not null default 0,
  longest_streak integer not null default 0,
  last_completed_date date,
  updated_at timestamptz not null default now()
);

create table if not exists public.app_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  event_name text not null,
  event_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_cards_user_status on public.cards(user_id, status);
create index if not exists idx_fsrs_due_at on public.fsrs_states(due_at);
create index if not exists idx_review_logs_card_reviewed on public.review_logs(card_id, reviewed_at desc);
create index if not exists idx_conversation_sessions_user_started on public.conversation_sessions(user_id, started_at desc);
create index if not exists idx_conversation_turns_session_created on public.conversation_turns(session_id, created_at);
create index if not exists idx_priority_boost_active on public.priority_intake(boost_active, boost_until);

create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger trg_cards_updated_at
before update on public.cards
for each row execute function public.set_updated_at();

create trigger trg_card_mnemonics_updated_at
before update on public.card_mnemonics
for each row execute function public.set_updated_at();

create trigger trg_fsrs_states_updated_at
before update on public.fsrs_states
for each row execute function public.set_updated_at();

create trigger trg_priority_intake_updated_at
before update on public.priority_intake
for each row execute function public.set_updated_at();

create trigger trg_streaks_updated_at
before update on public.streaks
for each row execute function public.set_updated_at();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.hsk_terms enable row level security;
alter table public.cards enable row level security;
alter table public.card_mnemonics enable row level security;
alter table public.card_media enable row level security;
alter table public.fsrs_states enable row level security;
alter table public.review_logs enable row level security;
alter table public.priority_intake enable row level security;
alter table public.conversation_templates enable row level security;
alter table public.conversation_sessions enable row level security;
alter table public.conversation_turns enable row level security;
alter table public.quests enable row level security;
alter table public.user_quest_progress enable row level security;
alter table public.badges enable row level security;
alter table public.user_badges enable row level security;
alter table public.streaks enable row level security;
alter table public.app_events enable row level security;

create policy "profiles owner read/write"
on public.profiles
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "hsk terms readable"
on public.hsk_terms
for select
using (true);

create policy "cards owner read/write"
on public.cards
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "card mnemonics owner read/write"
on public.card_mnemonics
for all
using (
  exists (
    select 1 from public.cards c
    where c.id = card_id and c.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.cards c
    where c.id = card_id and c.user_id = auth.uid()
  )
);

create policy "card media owner read/write"
on public.card_media
for all
using (
  exists (
    select 1 from public.cards c
    where c.id = card_id and c.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.cards c
    where c.id = card_id and c.user_id = auth.uid()
  )
);

create policy "fsrs owner read/write"
on public.fsrs_states
for all
using (
  exists (
    select 1 from public.cards c
    where c.id = card_id and c.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.cards c
    where c.id = card_id and c.user_id = auth.uid()
  )
);

create policy "review logs owner read/write"
on public.review_logs
for all
using (
  exists (
    select 1 from public.cards c
    where c.id = card_id and c.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.cards c
    where c.id = card_id and c.user_id = auth.uid()
  )
);

create policy "priority intake owner read/write"
on public.priority_intake
for all
using (
  exists (
    select 1 from public.cards c
    where c.id = card_id and c.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.cards c
    where c.id = card_id and c.user_id = auth.uid()
  )
);

create policy "conversation templates readable"
on public.conversation_templates
for select
using (true);

create policy "conversation sessions owner read/write"
on public.conversation_sessions
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "conversation turns owner read/write"
on public.conversation_turns
for all
using (
  exists (
    select 1 from public.conversation_sessions s
    where s.id = session_id and s.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.conversation_sessions s
    where s.id = session_id and s.user_id = auth.uid()
  )
);

create policy "quests readable"
on public.quests
for select
using (true);

create policy "user quest progress owner read/write"
on public.user_quest_progress
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "badges readable"
on public.badges
for select
using (true);

create policy "user badges owner read/write"
on public.user_badges
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "streaks owner read/write"
on public.streaks
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "app events owner insert/read"
on public.app_events
for select
using (auth.uid() = user_id);

create policy "app events owner insert"
on public.app_events
for insert
with check (auth.uid() = user_id);

-- Storage bucket must exist in Supabase Storage named card-media (or SUPABASE_STORAGE_MEDIA_BUCKET).
