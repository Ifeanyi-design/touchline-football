# Touchline — Live Football Streaming, Scores & Match Centre

Touchline is a full-stack football streaming, live scores, match centre, and editorial platform built with **Next.js (App Router + TypeScript)**, **Vanilla CSS** (Stadium Dark `#0B0F0E` / Pitch Lime `#C8F23C`), **PostgreSQL via Drizzle ORM**, and real-time football data powered by **SportScore** (`~10,000 free requests/day`) with optional **SportSRC v3** live stream embed support.

---

## Features

- **Home & Live Matchday**: Live score ticker, hero match card, Up Next schedule, Live Now grid, spoiler-free Catch Up rail, league standings, and editorial news.
- **Broadcast Player & Match Centre (`/watch/[id]`)**: Score-bug broadcast panel with automatic SportSRC `<iframe>` embed when a feed is attached, honest states for upcoming/replay/off-air matches, stats comparison, tactical XI pitch, standings, and persistent Match Chat.
- **Fixtures & Competitions (`/fixtures`, `/competitions`, `/competitions/[slug]`)**: Day-strip schedule that defaults to today, kick-off ordering, date-grouped matches, hide-scores toggle, full league tables, top scorers, and knockout brackets. Competitions are grouped by region with featured leagues first.
- **Clubs & Players (`/teams/[slug]`, `/players/[slug]`)**: Real club crests, squad rosters, fixtures, follow toggles, and player statistics.
- **Accounts (`/auth`, `/onboarding`, `/my-touchline`, `/library`, `/settings`, `/plans`, `/multiview`)**: scrypt-hashed passwords, HMAC-signed database sessions, token-based password reset (email via Resend when configured), current-password verification for credential changes, 2-game & 4-game Multiview, saved highlights, `.ics` kick-off reminders, and spoiler-free & data-saver preferences.
- **Staff Admin Console (`/admin`, `/admin/matches`, `/admin/users`)**: Sync pipeline monitor, match & stream rights setup, plan/role management, user moderation, and takedown/report queues.

---

## Security model

- Passwords are **scrypt-hashed**; sessions are random IDs stored in Postgres and **HMAC-signed with `SESSION_SECRET`** (required in production — the app refuses to sign in without it).
- **Password reset is token-based**: single-use, hashed-at-rest, 30-minute expiry, delivered by email when `RESEND_API_KEY` is set (development returns the link in the API response).
- **Users cannot change their own plan or role.** Premium is granted by staff from the admin console (or requested via `/plans`).
- **Credential changes require the current password** and revoke all other sessions.
- All mutation endpoints enforce **same-origin checks** and per-IP/per-account **rate limits** (login, register, reset, chat, polls, reports, sync).
- **Security headers** (CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy) are set in `next.config.ts`.

---

## Data integrity

- The sync pipeline (`src/lib/football-api/sync.ts`) only writes **real upstream data**: no fabricated live matches, viewer counts, stream health, form, or stats. Anything unknown is rendered as "—" rather than invented.
- Syncs are split into budgeted jobs (`scores`, `fixtures`, `standings`) with an **advisory lock**, per-job state in `sync_state`, and a daily upstream-call budget (`SPORTSCORE_DAILY_BUDGET`).
- `GET /api/sync` reports job freshness; the admin dashboard shows when each job last ran.

---

## Database Setup (Local PostgreSQL OR Neon Serverless)

Touchline supports **both** self-hosted/Docker PostgreSQL and **Neon Serverless Postgres** out of the box via `src/db/index.ts`.

### Option A: Local PostgreSQL (Docker Compose)

1. Copy `.env.example` to `.env` and set a `SESSION_SECRET`:
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL 16:
   ```bash
   docker compose up -d db
   ```
3. Install dependencies, push schema, run migrations, and seed live football data:
   ```bash
   npm install
   npm run db:push
   npm run db:migrate
   npm run db:seed
   ```
4. Start the app:
   ```bash
   npm run dev
   ```

### Option B: Neon Serverless PostgreSQL

1. Create a database at [neon.tech](https://neon.tech) and copy your connection string.
2. In `.env`, set:
   ```env
   DATABASE_DRIVER=neon
   DATABASE_URL=postgresql://<user>:<password>@<endpoint>.neon.tech/touchline?sslmode=require
   ```
   *(When `DATABASE_DRIVER` is omitted or set to `auto`, Touchline automatically picks `@neondatabase/serverless` for `neon.tech` URLs and `pg` pooling for standard PostgreSQL URLs.)*
3. Push schema, migrate & seed:
   ```bash
   npm run db:push && npm run db:migrate && npm run db:seed
   ```

---

## Deployment (Vercel + Neon)

1. Push the repo to GitHub and import it in Vercel.
2. Set environment variables: `DATABASE_URL` (your Neon string), `DATABASE_DRIVER=neon`, `SESSION_SECRET` (64-char random), `CRON_SECRET` (random), and optionally `RESEND_API_KEY` / `SPORTSRC_API_KEY`.
3. Run once locally against the production database to create tables and seed:
   ```bash
   DATABASE_URL="<neon-url>" DATABASE_DRIVER=neon npm run db:push
   DATABASE_URL="<neon-url>" DATABASE_DRIVER=neon npm run db:migrate
   DATABASE_URL="<neon-url>" DATABASE_DRIVER=neon npm run db:seed
   ```
4. `vercel.json` registers a cron that hits `/api/cron/sync` every minute; the endpoint authorizes with `CRON_SECRET` and self-throttles: scores every minute while matches are live, fixtures hourly, standings every 6 hours — staying inside the free SportScore quota.

---

## Football Data APIs

- **Primary — SportScore (`https://sportscore.com/api/widget/`)**: Free tier with ~10,000 requests/24h/IP and no API key required (attribution link in the footer and standings tables). Powers live/recent matches, match incidents & lineups, standings, top scorers, knockout brackets, club squads, and player profiles.
- **Optional — SportSRC v3 (`https://api.sportsrc.org/v3/`)**: Set `SPORTSRC_API_KEY` in `.env` to automatically attach third-party stream `embedUrl` sources to matching fixtures.

---

## Demo Accounts

- **Member**: `ifeanyi@touchline.tv` / `touchline123`
- **Staff Admin**: `admin@touchline.tv` / `admin123`

---

## Scripts

- `npm run dev` — Start development server
- `npm run build` — Production build
- `npm run start` — Start production server
- `npm run lint` — ESLint checks
- `npm run typecheck` — TypeScript check
- `npm run db:push` — Sync Drizzle schema to PostgreSQL/Neon
- `npm run db:migrate` — Apply idempotent SQL migrations in `drizzle/`
- `npm run db:seed` — Seed demo users, editorial content, and live SportScore fixtures/standings

---

## CI

`.github/workflows/ci.yml` runs `tsc --noEmit`, `eslint`, and `next build` on every push and pull request.
