-- ---------------------------------------------------------------------------
-- CORPORATE LIFE — Supabase schema
-- Run this in the Supabase SQL editor. Anonymous auth must be enabled in
-- Authentication → Providers → Anonymous sign-ins.
-- ---------------------------------------------------------------------------

create extension if not exists "pgcrypto";

-- Cloud save slots (slot 0 = autosave)
create table if not exists public.game_saves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  slot integer not null default 0,
  save_data jsonb not null,
  updated_at timestamptz not null default now(),
  unique (user_id, slot)
);

create index if not exists game_saves_user_idx on public.game_saves (user_id);

-- Persisted character identity / customization
create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null,
  background text not null,
  appearance jsonb not null,
  level integer not null default 1,
  chapter integer not null default 1,
  updated_at timestamptz not null default now()
);

create index if not exists characters_user_idx on public.characters (user_id);

alter table public.game_saves enable row level security;
alter table public.characters enable row level security;

drop policy if exists "saves are owned by user" on public.game_saves;
create policy "saves are owned by user"
  on public.game_saves for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "characters are owned by user" on public.characters;
create policy "characters are owned by user"
  on public.characters for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
