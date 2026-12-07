-- NexusForge Sovereign Studio: Supabase PostgreSQL Schema + Strict RLS
create extension if not exists "uuid-ossp";

create table if not exists public.sovereign_projects (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  prompt text not null,
  vibe_id text not null default 'obsidian',
  files jsonb not null default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.sovereign_projects enable row level security;

create policy "Strict owner-only access to sovereign_projects"
  on public.sovereign_projects
  for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);
