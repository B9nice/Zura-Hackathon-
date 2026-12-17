-- CHAINTRACE additive migration.
--
-- The base schema (supabase/schema.sql: chains, handoffs, pending_logs,
-- masked public views, public handoff-photos bucket) has ALREADY been run
-- in the owner's Supabase project. Run ONLY this migration next; do not
-- re-run the base schema. It is safe on top of the existing
-- tables/views/bucket and idempotent if re-run.
--
-- This migration is purely additive: ADD COLUMN IF NOT EXISTS, new tables,
-- indexes, triggers and RLS. It drops nothing, renames nothing, and does
-- not relax the base schema's NOT NULL constraints (see the optional,
-- commented-out section at the end).
--
-- custody_events is the primary, hash-linked handover record. The legacy
-- handoffs table is written only when photo + location evidence exists
-- (LOG flow or dashboard evidence upload with coordinates).

create extension if not exists pgcrypto;

-- ------------------------------------------------- chains: additive columns
alter table public.chains add column if not exists current_custodian_phone text;
alter table public.chains add column if not exists updated_at timestamptz not null default now();
alter table public.chains add column if not exists is_flagged boolean not null default false;
alter table public.chains add column if not exists flag_reason text;

-- Backfill custodian from the sender for chains created before this column.
update public.chains
set current_custodian_phone = sender_phone
where current_custodian_phone is null;

create index if not exists chains_status_idx on public.chains (status);
create index if not exists chains_flagged_idx on public.chains (is_flagged) where is_flagged;
create index if not exists chains_custodian_idx on public.chains (current_custodian_phone);
create index if not exists chains_created_idx on public.chains (created_at desc);

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id uuid primary key,
  email text not null unique,
  phone text,
  role text not null default 'admin' check (role in ('admin', 'viewer')),
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists role text not null default 'admin';
alter table public.profiles add column if not exists created_at timestamptz not null default now();

-- ----------------------------------------------------------- custody events
-- Primary custody record: append-only and SHA-256 hash-linked
-- (prev_hash + canonical event JSON, computed by the application).
create table if not exists public.custody_events (
  id uuid primary key default gen_random_uuid(),
  chain_id uuid not null references public.chains (id) on delete restrict,
  chain_code text,
  sequence integer not null check (sequence > 0),
  event_type text not null check (event_type in (
    'created', 'handover_initiated', 'handover_confirmed',
    'delivery_completed', 'flagged', 'evidence_attached'
  )),
  actor_phone text,
  from_phone text,
  to_phone text,
  confirmation_status text not null default 'confirmed'
    check (confirmation_status in ('confirmed', 'pending', 'flagged')),
  evidence_url text,
  metadata jsonb not null default '{}'::jsonb,
  prev_hash text not null check (prev_hash ~ '^[0-9a-f]{64}$'),
  event_hash text not null check (event_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  unique (chain_id, sequence)
);
alter table public.custody_events add column if not exists chain_code text;
create index if not exists custody_events_chain_idx
  on public.custody_events (chain_id, sequence);
create index if not exists custody_events_type_idx
  on public.custody_events (event_type, created_at desc);
create unique index if not exists custody_events_chain_sequence_unique_idx
  on public.custody_events (chain_id, sequence);

-- --------------------------------------------------------- pending handovers
create table if not exists public.pending_handovers (
  id uuid primary key default gen_random_uuid(),
  chain_id uuid not null references public.chains (id) on delete restrict,
  from_phone text not null check (from_phone ~ '^\+[1-9][0-9]{7,14}$'),
  to_phone text not null check (to_phone ~ '^\+[1-9][0-9]{7,14}$'),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'expired', 'cancelled', 'rejected')),
  is_final boolean not null default false,
  note text,
  expires_at timestamptz not null,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  check (from_phone <> to_phone)
);
create unique index if not exists pending_handovers_one_pending_idx
  on public.pending_handovers (chain_id) where status = 'pending';
create index if not exists pending_handovers_status_idx
  on public.pending_handovers (status, expires_at);
create index if not exists pending_handovers_to_idx
  on public.pending_handovers (to_phone, status);

-- ------------------------------------------------------------ evidence files
create table if not exists public.evidence_files (
  id uuid primary key default gen_random_uuid(),
  chain_id uuid not null references public.chains (id) on delete restrict,
  chain_code text,
  custody_event_id uuid references public.custody_events (id) on delete restrict,
  file_name text not null,
  storage_path text not null unique,
  public_url text,
  mime_type text,
  size_bytes bigint check (size_bytes is null or size_bytes >= 0),
  uploaded_by text,
  location_lat double precision check (location_lat is null or location_lat between -90 and 90),
  location_lng double precision check (location_lng is null or location_lng between -180 and 180),
  created_at timestamptz not null default now()
);
alter table public.evidence_files add column if not exists chain_code text;
alter table public.evidence_files add column if not exists public_url text;
alter table public.evidence_files add column if not exists location_lat double precision;
alter table public.evidence_files add column if not exists location_lng double precision;
create index if not exists evidence_files_chain_idx
  on public.evidence_files (chain_id, created_at desc);
create unique index if not exists evidence_files_storage_path_unique_idx
  on public.evidence_files (storage_path);

-- ---------------------------------------------------------------- audit logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  chain_id uuid references public.chains (id) on delete restrict,
  actor text,
  action text not null,
  source text not null default 'dashboard'
    check (source in ('whatsapp', 'simulator', 'dashboard', 'public')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_action_idx on public.audit_logs (action, created_at desc);
create index if not exists audit_logs_chain_idx on public.audit_logs (chain_id, created_at desc);

-- ------------------------------------------------------ processed messages
-- Dedupe ledger for the no-webhook Twilio polling fallback. A MessageSid is
-- claimed by inserting a row BEFORE processing; the unique constraint makes
-- concurrent pollers safe (only one claim succeeds).
create table if not exists public.processed_messages (
  id uuid primary key default gen_random_uuid(),
  message_sid text not null unique,
  sender_phone text,
  body_preview text,
  body_hash text,
  status text not null default 'claimed'
    check (status in ('claimed', 'processed', 'ignored', 'failed')),
  result text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create index if not exists processed_messages_created_idx
  on public.processed_messages (created_at desc);
create index if not exists processed_messages_status_idx
  on public.processed_messages (status, created_at desc);
create unique index if not exists processed_messages_sid_unique_idx
  on public.processed_messages (message_sid);

-- ------------------------------------------------------------- append-only
create or replace function public.prevent_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Table % is append-only: % is not permitted', tg_table_name, tg_op;
end;
$$;

drop trigger if exists custody_events_append_only on public.custody_events;
create trigger custody_events_append_only
  before update or delete on public.custody_events
  for each row execute function public.prevent_mutation();

drop trigger if exists audit_logs_append_only on public.audit_logs;
create trigger audit_logs_append_only
  before update or delete on public.audit_logs
  for each row execute function public.prevent_mutation();

-- --------------------------------------------------------------- updated_at
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists chains_touch_updated_at on public.chains;
create trigger chains_touch_updated_at
  before update on public.chains
  for each row execute function public.touch_updated_at();

-- ------------------------------------------------------- profile on sign-up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------- RLS
-- Same model as the base schema: RLS on, no anon/authenticated policies on
-- data tables (the server secret key bypasses RLS after the app's admin
-- allowlist check). Profiles are the exception: own-row access only.
alter table public.profiles enable row level security;
alter table public.custody_events enable row level security;
alter table public.pending_handovers enable row level security;
alter table public.evidence_files enable row level security;
alter table public.audit_logs enable row level security;
alter table public.processed_messages enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ------------------------------------------------------------------ storage
-- Evidence uploads use the base schema's public `handoff-photos` bucket.
-- WARNING: that bucket is PUBLIC and public_handoffs exposes exact
-- coordinates and photo URLs to anon/authenticated. Anyone with a photo
-- URL can view it. See README before uploading sensitive evidence.
-- (No bucket changes are made here.)

-- ------------------------------------------------- OPTIONAL (not applied)
-- The base schema requires photo + location for every legacy handoffs row.
-- This migration deliberately does NOT relax that. If you later want
-- handoffs rows without evidence, you may run these manually:
--   alter table public.handoffs alter column location_lat drop not null;
--   alter table public.handoffs alter column location_lng drop not null;
--   alter table public.handoffs alter column photo_url drop not null;
