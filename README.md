# CHAINTRACE

**WhatsApp-powered chain of custody & physical asset verification.**

Register physical items, record receiver-confirmed handovers over WhatsApp,
and seal the history in a SHA-256 hash-linked, append-only record that anyone
can verify by QR code.

> **Honest scope note.** Hash verification proves the *digital record* has
> not been altered since it was written. It does not by itself prove the
> *physical item* is authentic. Pair CHAINTRACE with tamper-evident seals,
> serial numbers and evidence photos. This codebase is complete and builds
> cleanly, but live Supabase/Twilio behaviour can only be claimed once your
> real credentials are configured and the demo script below has been run
> against them — see [Incomplete / untested integrations](#incomplete--untested-integrations).

---

## What is built

### WhatsApp commands (Twilio)

| Command | Effect |
| --- | --- |
| `NEW CHAIN: Laptop FROM Lagos TO Abuja` | Parses item/origin/destination, identifies the sender number, generates a code like `ZR-4829-XK`, saves the chain, replies with the code. |
| `STATUS: ZR-4829-XK` | Item, route, current custodian, status, latest verified handover. |
| `HANDOVER: ZR-4829-XK TO +2348012345678` | Creates a **pending** handover (24h expiry). Only the current custodian may initiate; anyone else is flagged. Add `FINAL` for final delivery. The receiver is notified on WhatsApp when Twilio is configured. |
| `CONFIRM: ZR-4829-XK` | Only the intended receiver can confirm; custody changes only now. Wrong-number and duplicate confirmations are flagged. |
| `VERIFY: ZR-4829-XK` | Existence, status, unresolved handovers, integrity warnings. |
| `LOG: ZR-4829-XK` | Starts the base-schema evidence LOG flow (`pending_logs`): then send coordinates (`6.5244,3.3792`) and a photo (WhatsApp media via webhook, or a photo link). When both arrive, a legacy `handoffs` row + hash-linked custody event are recorded. One-shot form also works: `LOG: CODE lat,lng https://…/photo.jpg`. |
| `HELP` | Command list. |

Commands reach the engine two ways, both running identical logic:

1. **Webhook (preferred when accessible):** `POST /api/whatsapp/webhook`,
   with Twilio `X-Twilio-Signature` HMAC-SHA1 validation and TwiML replies.
2. **Polling fallback (no webhook settings needed):**
   `POST /api/whatsapp/poll` lists recent inbound messages to your WhatsApp
   sender via the Twilio REST API, processes CHAINTRACE commands once each
   (MessageSid dedupe in `processed_messages`), and replies via the Messages
   API. Trigger it from the dashboard **Sync WhatsApp inbox** button,
   optional 15-second auto-sync while the dashboard is open, or an external
   cron with `CRON_SECRET`. Running webhook + polling together is safe
   because polling dedupes.

### Web app

- **Landing page** — problem, solution, how it works, innovations, security,
  use cases, call to action.
- **Login** — Supabase Auth email/password or magic link; server-side
  `ADMIN_EMAILS` allowlist on every admin API route.
- **Dashboard** — total / active / completed chains, pending handovers,
  flagged chains, recent chains and audit activity, WhatsApp sync.
- **Register Item** — creates a chain and shows its code + downloadable QR.
- **All Chains** — search and status/flagged filters.
- **Chain Details** — hash-linked timeline, QR, record + integrity verdict,
  initiate handover, confirm receipt, mark completed, evidence upload/list.
- **Handover Management** — pending/confirmed/expired handovers with expiry.
- **Verification Centre** + public **`/verify/[code]`** — masked phone
  numbers, timeline, warnings, integrity result. This is what the QR opens.
- **WhatsApp Simulator** — authenticated rehearsal tool running the *same*
  command engine against the real database. Clearly labelled: simulated
  messages are **not** sent through Twilio.
- **Audit History** — append-only log of creations, transfers,
  confirmations, evidence, flags and verification attempts.
- **Settings & Setup** — live configuration checklist (booleans only, never
  secret values), WhatsApp sync, webhook URL, security notes.

If Supabase env vars or tables are missing, the app shows a clear setup
state. It never substitutes fake/sample data for a real database. An
optional, clearly-labelled demo seed lives in `supabase/demo-seed.sql` and
is never auto-loaded.

### Security model

- `custody_events` and `audit_logs` are **append-only**: Postgres triggers
  reject `UPDATE`/`DELETE` for every role, including the secret key.
- Every custody event is **SHA-256 hash-linked** (`prev_hash` + canonical
  event JSON). Verification recomputes the whole chain; tampering, gaps and
  broken links are reported.
- **Row Level Security** is enabled on all tables. The browser (publishable
  key) can only read/update its own profile row; chain data is served only
  by server API routes after the admin allowlist check, using the
  server-only secret key.
- Secrets (`SUPABASE_SECRET_KEY`, `TWILIO_AUTH_TOKEN`, `CRON_SECRET`) are
  read only in server code and never prefixed with `NEXT_PUBLIC_`.
- Suspicious activity is flagged and audited: unauthorized transfer
  attempts, wrong confirmer, duplicate confirmation, confirmation with no
  pending handover, expired pending handovers (>24h), handovers on
  completed chains.
- Evidence files upload to the base schema's **`handoff-photos`** bucket.
  ⚠️ **That bucket is public, and the `public_handoffs` view exposes exact
  location coordinates and photo URLs to anyone (anon/authenticated).**
  Anyone with a photo URL can view it. Do not upload sensitive evidence or
  precise locations you are not willing to make public; consider making
  the bucket private and dropping the public grant before production use.
  Uploads are type- and size-checked (images/PDF, 10 MB). When coordinates
  are supplied, a legacy `handoffs` row is written as well;
  `custody_events` remains the primary record.
- Polling claims each `MessageSid` by inserting into `processed_messages`
  **before** processing; the unique constraint makes concurrent pollers
  safe and prevents double-processing.

---

## Architecture

```
WhatsApp user ──► Twilio ──► POST /api/whatsapp/webhook ─┐
                    │                                     ├─► lib/custody.ts ─► Supabase Postgres
                    └──► Messages API ◄── POST /api/whatsapp/poll (dashboard/cron)
Browser ──► Next.js pages ──► /api/* (admin bearer token) ─┘        │
QR scan ──► /verify/[code] ──► GET /api/verify/[code] (limited fields)
Evidence ──► POST /api/evidence ──► Supabase Storage (private bucket)
```

- **Stack:** Next.js (App Router) + TypeScript, `@supabase/supabase-js`,
  `qrcode`. Hand-written CSS design system (deep navy/charcoal, electric
  blue/teal). No Tailwind, to keep dependencies lean.
- **Key modules:** `lib/parser.ts` (commands), `lib/phone.ts` (E.164
  normalisation incl. Nigerian local format), `lib/codes.ts`,
  `lib/hash.ts` (canonical JSON + SHA-256 chain), `lib/custody.ts`
  (custody engine), `lib/twilio.ts` (signature validation, send, list),
  `lib/polling.ts` (dedupe/claim), `lib/env.ts` (setup state).
- **Tables:** base schema (owner-provided, `supabase/schema.sql`):
  `chains` (`chain_code`, `origin_location`, `destination_location`,
  status `active`/`completed`), append-only `handoffs`, `pending_logs`,
  masked views `public_chains`/`public_handoffs`, public bucket
  `handoff-photos`. Additive migration (`supabase/migration_chaintrace.sql`):
  `chains.current_custodian_phone` (backfilled from `sender_phone`),
  `updated_at`, flag fields, plus `custody_events` (hash-linked,
  append-only), `pending_handovers`, `audit_logs`, `evidence_files`,
  `processed_messages`, `profiles`. The app uses the base column names and
  status values exactly.

### Environment variables

See `.env.example`. Summary:

| Variable | Where | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel + local | e.g. `https://vxosfrlrikvhisqokhjy.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Vercel + local | `sb_publishable_...` (legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` also accepted) |
| `SUPABASE_SECRET_KEY` | Vercel + local, **server-only** | `sb_secret_...` (legacy `SUPABASE_SERVICE_ROLE_KEY` also accepted). Bypasses RLS — never expose. |
| `TWILIO_ACCOUNT_SID` | server-only | `AC...` |
| `TWILIO_AUTH_TOKEN` | server-only | Used for REST calls and webhook signature validation. |
| `TWILIO_WHATSAPP_FROM` | server-only | Current sandbox sender: `whatsapp:+17372508034` |
| `ADMIN_EMAILS` | server | Comma-separated, e.g. `edealisapience05@gmail.com` |
| `NEXT_PUBLIC_APP_URL` | Vercel + local | Deployed base URL, no trailing slash. Used for QR links and Twilio signature validation — must match the real domain. |
| `CRON_SECRET` | server-only | Long random value authorising cron calls to the poll endpoint. |

Never commit real secret values. `.env*.local` is git-ignored.

---

## Setup (in order)

### 1. Supabase database

1. Open your Supabase project → **SQL Editor**.
2. **The base schema (`supabase/schema.sql`) has already been run in the
   project — do not re-run it.** Run **only**
   `supabase/migration_chaintrace.sql` next. It is purely additive and safe
   on top of the existing tables/views/bucket (no drops, no renames, base
   NOT NULLs untouched, existing views and the `handoff-photos` bucket left
   as they are). For a fresh clone of this repo against a new Supabase
   project, run `schema.sql` first, then the migration.
3. The migration adds the custodian/flag columns, hash-linked
   `custody_events`, `pending_handovers`, `audit_logs`, `evidence_files`,
   `processed_messages`, `profiles`, append-only triggers and RLS.
4. Create the admin user: **Authentication → Users → Add user** with the
   admin email (e.g. `edealisapience05@gmail.com`) and a password, or use
   the magic-link option on the login page. The same email must appear in
   `ADMIN_EMAILS`.
5. Collect from **Project Settings → API Keys**: project URL, publishable
   key, and secret key.

#### If you already ran SQL setup

The base schema is the owner's own file, kept verbatim in
`supabase/schema.sql`; `supabase/migration_chaintrace.sql` is defensive and
additive (`ADD COLUMN IF NOT EXISTS`, new tables/indexes, **never drops
anything**). What neither can fix is a pre-existing table with incompatible
column *types* or duplicate data blocking a unique index — those fail
loudly so you can reconcile manually instead of silently assuming the
schema is right.

Before running it, inspect what you already have:

```sql
select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'chains', 'custody_events', 'pending_handovers', 'profiles',
    'evidence_files', 'audit_logs', 'processed_messages'
  )
order by table_name, ordinal_position;
```

Compare against `supabase/schema.sql` + `supabase/migration_chaintrace.sql`.
In particular confirm: `chains.chain_code` is text, phone columns are text,
`chains.status` only contains `active`/`completed`,
`custody_events.metadata` / `audit_logs.details` are `jsonb`, timestamps
are `timestamptz`, and ids are `uuid`. If a statement fails, stop, fix that
table, and re-run — both files are safe to re-run.

### 2. Twilio WhatsApp

1. Sandbox sender: **+17372508034**. Each test phone joins by sending
   `join twilio-trial` to that number on WhatsApp (sandbox sessions expire
   after a few days; rejoin if replies stop).
2. From the Twilio Console home page, copy **Account SID** and
   **Auth Token**.
3. **Webhook (only if your account can access sandbox settings):**
   Messaging → Try it out → WhatsApp Sandbox → “When a message comes in” →
   `https://<your-domain>/api/whatsapp/webhook` (HTTP POST).
4. **If webhook settings are inaccessible (upgrade wall):** use polling —
   no Twilio-side configuration needed. See step 4.

### 3. Deploy to Vercel

1. Import this repository into Vercel (framework preset: Next.js; defaults
   are fine — `npm run build`).
2. Add every environment variable from the table above in
   **Project → Settings → Environment Variables** (Production, and Preview
   if you want previews to work). Set `NEXT_PUBLIC_APP_URL` to the final
   deployment URL, then redeploy if you changed it after the first deploy.
3. Open `/settings` on the deployed site and confirm the checklist is green,
   including “Database schema installed”.

Local development: copy `.env.example` to `.env.local`, fill it in, then
`npm install && npm run dev`.

### 4. Hands-free WhatsApp polling (cron)

Point any scheduler at the poll endpoint every minute or so:

```bash
curl -X POST https://<your-domain>/api/whatsapp/poll \
  -H "Authorization: Bearer <CRON_SECRET>"
```

Options: cron-job.org, GitHub Actions (`schedule` + `curl`), or Vercel Cron
calling a small wrapper that adds the header. Each run scans the 50 most
recent inbound messages to the sandbox sender, ignores join phrases and
non-commands, processes each command exactly once, and replies on WhatsApp.
During a live demo you can instead keep the dashboard open with
**Auto-sync every 15s** enabled, or click **Sync WhatsApp inbox** after
each WhatsApp message.

### 5. Demo script (Lagos laptop → Abuja)

1. On WhatsApp (test number `+2349021656019`, already joined to the
   sandbox), send to **+17372508034**:
   `NEW CHAIN: Laptop FROM Lagos TO Abuja`
   → sync the inbox (or wait for webhook/cron) → reply contains the chain
   code, e.g. `ZR-4829-XK`. Use your real returned code below.
2. Open the dashboard: the chain appears under Recent chains. Open its
   details to show the timeline, hash links and QR code.
3. Sender sends: `HANDOVER: ZR-4829-XK TO +2348012345678`
   (use the delivery agent's real joined number). Sync. Custody has **not**
   moved yet — status is *Pending handover*.
4. Agent sends: `CONFIRM: ZR-4829-XK`. Sync. Custody moves to the agent;
   status *In transit*.
5. Agent sends: `HANDOVER: ZR-4829-XK TO +2349099999999 FINAL`
   (receiving organisation's number). Sync.
6. Receiver sends: `CONFIRM: ZR-4829-XK`. Sync. Chain *Completed*.
7. A judge scans the QR code (or opens `/verify/ZR-4829-XK`): full
   timeline, masked numbers, “Hash-chain integrity: Valid”.
8. **Suspicious attempt:** from any other number, send
   `CONFIRM: ZR-4829-XK` again, or try `HANDOVER` from a non-custodian.
   Sync, then show the chain flagged in the dashboard and the
   `suspicious_activity_flagged` entry in Audit History.
9. Optionally attach a photo of the sealed laptop as evidence on the chain
   details page.

Rehearse the identical flow without Twilio in **WhatsApp Simulator** —
it writes to the same database, so use a throwaway item description.

---

## Development

```bash
npm install
npm run dev        # local development
npm test           # node:test via tsx — parser, phone/codes, hash chain, Twilio signature, polling dedupe
npm run typecheck  # tsc --noEmit
npm run build      # production build
npm start          # serve the production build
```

Tests cover: command parsing (including `FINAL` handovers and malformed
input), Nigerian/international phone normalisation, chain-code format,
hash-chain verification with tamper/gap/link-break detection, Twilio
signature validation, and polling classification + insert-first
claim/dedupe under concurrent pollers (fake claim store, no live Twilio).

## Incomplete / untested integrations

Be precise about what has and has not been proven:

- **Not yet tested live:** real Supabase reads/writes against your project,
  real Twilio sandbox message delivery/replies, and the Vercel deployment.
  No secret key or Auth Token was available during development, so these
  paths are implemented and unit-tested at the logic level but must be
  verified with the demo script after configuration. Do not claim they
  work until then.
- **Migration not yet run/verified live:** the owner confirmed the base
  schema has already been run in the project; the additive migration still
  needs to be run (only that file) and then verified with the demo script.
  The Settings page reports whether the `chains` table is reachable, which
  is a smoke check, not a full schema audit.
- **LOG flow via polling is partial for media:** text coordinates and
  photo links work through polling and the simulator; native WhatsApp
  photo/location messages are handled by the webhook (`MediaUrl0`,
  `Latitude`/`Longitude`). Twilio's message-list API does not return media
  URLs inline, so polled photo messages need a follow-up photo link.
- **Public evidence exposure:** `handoff-photos` is a public bucket and
  `public_handoffs` exposes exact coordinates/photo URLs (base-schema
  design, kept as-is). Review before production use.
- **Sandbox limits:** Twilio Sandbox requires each phone to join first and
  sessions expire; production use needs an approved WhatsApp sender and
  message templates for outbound messages outside the 24-hour window.
- **Polling latency:** without the webhook, replies arrive on the next
  sync/cron tick (15s with dashboard auto-sync, ~1 minute with typical
  cron), not instantly.
- **No demo video / deployment link is included** — none was generated;
  deploy first, then record against the real deployment.
- Custody-event appends retry on sequence conflicts rather than using a
  database transaction/RPC; adequate for hackathon scale, worth hardening
  (advisory lock or RPC) before high-volume production use.
