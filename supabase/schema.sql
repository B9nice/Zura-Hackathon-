-- CHAINTRACE base schema, provided by the project owner (Chinagorom).
-- This file is kept as the canonical base: chains / handoffs / pending_logs,
-- masked public views, and the public handoff-photos bucket.
-- This base schema has ALREADY been run in the owner's Supabase project:
-- do not re-run it there. Run only supabase/migration_chaintrace.sql next.
-- For a fresh project, run this file first, then the migration. Every
-- statement below is idempotent.

-- Run in the Supabase SQL editor.

create table if not exists chains (
  id uuid primary key default gen_random_uuid(),
  chain_code text unique not null,
  sender_phone text not null,
  item_description text not null,
  origin_location text not null,
  destination_location text not null,
  status text not null default 'active' check (status in ('active', 'completed')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists handoffs (
  id uuid primary key default gen_random_uuid(),
  chain_code text not null references chains (chain_code) on delete restrict,
  handler_phone text not null,
  location_lat double precision not null check (location_lat between -90 and 90),
  location_lng double precision not null check (location_lng between -180 and 180),
  photo_url text not null,
  created_at timestamptz not null default now()
);
create index if not exists handoffs_chain_idx on handoffs (chain_code, created_at);

-- Temporary state for the multi-message LOG flow
create table if not exists pending_logs (
  phone text primary key,
  chain_code text not null,
  photo_url text,
  location_lat double precision,
  location_lng double precision,
  expires_at timestamptz not null
);

-- Handoff records are append-only (tamper resistance)
create or replace function prevent_handoff_mutation() returns trigger
language plpgsql as $$
begin
  raise exception 'handoffs are append-only';
end $$;

drop trigger if exists handoffs_immutable on handoffs;
create trigger handoffs_immutable
  before update or delete on handoffs
  for each row execute function prevent_handoff_mutation();

-- Lock the tables down; the bot uses the service role key, which bypasses RLS.
alter table chains enable row level security;
alter table handoffs enable row level security;
alter table pending_logs enable row level security;

-- Public views for the verification website: same data, phone numbers masked.
create or replace view public_chains as
  select chain_code, item_description, origin_location, destination_location,
         status, created_at, completed_at,
         'xxxx' || right(sender_phone, 4) as sender_masked
  from chains;

create or replace view public_handoffs as
  select chain_code, location_lat, location_lng, photo_url, created_at,
         'xxxx' || right(handler_phone, 4) as handler_masked
  from handoffs;

grant select on public_chains, public_handoffs to anon, authenticated;

-- Public storage bucket for handoff photos
insert into storage.buckets (id, name, public)
values ('handoff-photos', 'handoff-photos', true)
on conflict (id) do nothing;
