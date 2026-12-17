-- Optional: package receiver/transporter/vehicle columns.
-- Prova works without this (details are stored in the created event),
-- but running it makes the details first-class columns.
alter table public.chains add column if not exists receiver_name text;
alter table public.chains add column if not exists receiver_phone text;
alter table public.chains add column if not exists transporter_name text;
alter table public.chains add column if not exists transporter_phone text;
alter table public.chains add column if not exists vehicle_details text;
