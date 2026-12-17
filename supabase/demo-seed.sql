-- OPTIONAL, clearly-labelled DEMO SEED for CHAINTRACE.
-- This is sample data for rehearsing the Lagos -> Abuja laptop scenario.
-- It is NOT loaded automatically and must never be presented as real custody
-- data. Run supabase/schema.sql first, then run this file only if you want
-- the demo chain LG-4829-AB in your database.
-- The event hashes below are correctly computed with the application's
-- SHA-256 hash-linking, so public verification of LG-4829-AB passes.
-- The delivery-agent number +2348012345678 is illustrative.

insert into public.chains (
  id, chain_code, item_description, sender_phone, origin_location, destination_location,
  current_custodian_phone, status, is_flagged, created_at, updated_at
) values (
  '00000000-0000-4000-8000-000000000001',
  'LG-4829-AB',
  'Laptop (demo seed)',
  '+2349021656019',
  'Lagos',
  'Abuja',
  '+2348012345678',
  'active',
  false,
  '2026-12-17T09:00:00Z',
  '2026-12-17T09:20:00Z'
)
on conflict (chain_code) do nothing;

insert into public.pending_handovers (
  id, chain_id, from_phone, to_phone, status, is_final,
  expires_at, confirmed_at, created_at
) values (
  '00000000-0000-4000-8000-000000000101',
  '00000000-0000-4000-8000-000000000001',
  '+2349021656019',
  '+2348012345678',
  'confirmed',
  false,
  '2026-12-18T09:05:00Z',
  '2026-12-17T09:20:00Z',
  '2026-12-17T09:05:00Z'
)
on conflict (id) do nothing;

insert into public.custody_events (
  chain_id, sequence, event_type, actor_phone, from_phone, to_phone,
  confirmation_status, metadata, prev_hash, event_hash, created_at
) values
(
  '00000000-0000-4000-8000-000000000001', 1, 'created',
  '+2349021656019', '+2349021656019', '+2349021656019', 'confirmed',
  '{"item":"Laptop (demo seed)","origin":"Lagos","destination":"Abuja","source":"demo-seed"}'::jsonb,
  '0000000000000000000000000000000000000000000000000000000000000000',
  'ab84d56d18bd2ea52b19287dfa0867ebb674f0a0d152ab87222d432f51af9ccb',
  '2026-12-17T09:00:00Z'
),
(
  '00000000-0000-4000-8000-000000000001', 2, 'handover_initiated',
  '+2349021656019', '+2349021656019', '+2348012345678', 'pending',
  '{"pending_handover_id":"00000000-0000-4000-8000-000000000101","is_final":false,"expires_at":"2026-12-18T09:05:00.000Z"}'::jsonb,
  'ab84d56d18bd2ea52b19287dfa0867ebb674f0a0d152ab87222d432f51af9ccb',
  '054d0c0fa5077e7d209086c40521e7c826076cb333c799e7c260d52eed5ac461',
  '2026-12-17T09:05:00Z'
),
(
  '00000000-0000-4000-8000-000000000001', 3, 'handover_confirmed',
  '+2348012345678', '+2349021656019', '+2348012345678', 'confirmed',
  '{"pending_handover_id":"00000000-0000-4000-8000-000000000101","is_final":false}'::jsonb,
  '054d0c0fa5077e7d209086c40521e7c826076cb333c799e7c260d52eed5ac461',
  '1e99d0e44e00922962932ea442fb9e432fba26269bd951cd8e311bfeaada0f5c',
  '2026-12-17T09:20:00Z'
)
on conflict (chain_id, sequence) do nothing;

insert into public.audit_logs (chain_id, actor, action, source, details, created_at) values
(
  '00000000-0000-4000-8000-000000000001', '+2349021656019', 'chain_created', 'dashboard',
  '{"code":"LG-4829-AB","demo_seed":true}'::jsonb, '2026-12-17T09:00:00Z'
);
