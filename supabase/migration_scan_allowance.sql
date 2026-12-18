-- Optional: organiser-chosen QR scan allowance.
-- Prova already stores max_scans in the created custody event metadata,
-- so this migration is not required for the feature to work.
alter table public.chains add column if not exists max_scans integer;
