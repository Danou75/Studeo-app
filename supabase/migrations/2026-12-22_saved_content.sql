-- =====================================================================
-- Migration : Modif 3 — Contenus sauvegardés & synchro cloud complète
-- Date : 2026-12-22
-- À exécuter dans le SQL Editor du dashboard Supabase.
-- =====================================================================

-- 1. Sources importées (.md / transcript / json)
create table if not exists public.saved_source_contents (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('md', 'transcript', 'json')),
  content jsonb not null, -- { text, json?, jsonKind?, charCount, language?, origin, tutorId? }
  saved_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_saved_source_contents_user_id
  on public.saved_source_contents(user_id);

alter table public.saved_source_contents enable row level security;

drop policy if exists "own rows" on public.saved_source_contents;
create policy "own rows" on public.saved_source_contents
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. Sessions Shadowing sauvegardées
create table if not exists public.saved_shadowing_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  tutor_id text,
  theme text not null,
  target_language text not null,
  level text not null,
  phrases jsonb not null,
  phrase_count integer not null default 0,
  source_mode text,
  saved_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_saved_shadowing_sessions_user_id
  on public.saved_shadowing_sessions(user_id);

alter table public.saved_shadowing_sessions enable row level security;

drop policy if exists "own rows" on public.saved_shadowing_sessions;
create policy "own rows" on public.saved_shadowing_sessions
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Listes de vocabulaire sauvegardées (D-V6)
create table if not exists public.saved_vocab_lists (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  tutor_id text,
  theme text not null,
  target_language text not null,
  difficulty text not null,
  content jsonb not null, -- { words, expressions, exercises, relatedThemes?, chatHistory? }
  word_count integer not null default 0,
  saved_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_saved_vocab_lists_user_id
  on public.saved_vocab_lists(user_id);

alter table public.saved_vocab_lists enable row level security;

drop policy if exists "own rows" on public.saved_vocab_lists;
create policy "own rows" on public.saved_vocab_lists
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Sessions de conversation sauvegardées (D-V6)
create table if not exists public.saved_conv_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  tutor_id text not null,
  tutor_name text not null,
  language text not null,
  theme text not null,
  content jsonb not null, -- { messages, summary?, remedialMessages? }
  created_at timestamptz not null default now(),
  last_active_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_saved_conv_sessions_user_id
  on public.saved_conv_sessions(user_id);

alter table public.saved_conv_sessions enable row level security;

drop policy if exists "own rows" on public.saved_conv_sessions;
create policy "own rows" on public.saved_conv_sessions
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
