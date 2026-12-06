-- Tabs tables. Run once in the Supabase SQL editor of your own project.
-- The app talks to Supabase from the server with the secret key, so RLS is on with no
-- policies: the public (anon) key can't read or write anything.
--
-- entries / writer_profile are the default tables.
-- For a second set in the same project (e.g. a public demo next to your own writing), run this again with the names prefixed (e.g. private_entries,
-- private_writer_profile) and set SUPABASE_TABLE_PREFIX=private_ in .env.local.

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.writer_profile (
  id smallint primary key default 1,
  markdown text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.entries enable row level security;
alter table public.writer_profile enable row level security;

create or replace function public.entries_set_updated_at()
returns trigger language plpgsql set search_path to '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger entries_set_updated_at before update on public.entries
  for each row execute function public.entries_set_updated_at();
