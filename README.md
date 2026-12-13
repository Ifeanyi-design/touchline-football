# Touchline — Live Football Streaming, Scores & Match Centre

Touchline is a full-stack football streaming, live scores, match centre, and editorial platform built with **Next.js (App Router + TypeScript)**, **Vanilla CSS** (Stadium Dark `#0B0F0E` / Pitch Lime `#C8F23C`), **PostgreSQL via Drizzle ORM**, and real-time football data powered by **SportScore** (`~10,000 free requests/day`) with optional **SportSRC v3** live stream embed support.

---

## Features

- **Home & Live Matchday**: Live score ticker, hero live match card with broadcast actions, Up Next Today schedule, Live Now stream grid, spoiler-free Catch Up rail, live league standings, and editorial news.
- **Broadcast Player & Match Centre (`/watch/[id]`)**: Interactive HTML5 broadcast stadium player (plus automatic SportSRC `<iframe>` embed switching when configured), live timeline markers, stats comparison bars, tactical XI pitch formations, live standings, and persistent Match Chat.
- **Fixtures & Competitions (`/fixtures`, `/competitions`, `/competitions/[slug]`)**: 7-day schedule + custom date picker, WAT timezone formatting, hide-scores toggle, full league tables, top scorers, and knockout tournament brackets (Champions League, Europa League, CAF Champions League).
- **Clubs & Players (`/teams/[slug]`, `/players/[slug]`)**: Real club crests, live squad rosters, upcoming/recent fixtures, follow toggles, and player statistics.
- **Personalised Account Flows (`/auth`, `/onboarding`, `/my-touchline`, `/library`, `/settings`, `/plans`, `/multiview`)**: scrypt-hashed auth with PostgreSQL sessions, 3-step onboarding, 2-game & 4-game Multiview with audio switching, saved highlights/clips, `.ics` kick-off reminders, spoiler-free & data-saver preferences, and demo Premium checkout.
- **Staff Admin Console (`/admin`, `/admin/matches`, `/admin/users`)**: Live stream health monitor, one-click SportScore API sync, match & stream rights setup, user moderation, and takedown/report queues.

---

## Database Setup (Local PostgreSQL OR Neon Serverless)

Touchline supports **both** self-hosted/Docker PostgreSQL and **Neon Serverless Postgres** out of the box via `src/db/index.ts`.

### Option A: Local PostgreSQL (Docker Compose)

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL 16:
   ```bash
   docker compose up -d db
   ```
3. Install dependencies, push schema, and seed live football data:
   ```bash
   npm install
   npm run db:push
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
   *(When `DATABASE_DRIVER` is omitted or set to `auto`, Touchline automatically picks `@neondatabase/serverless` for `neon.tech` URLs and `pg` connection pooling for standard PostgreSQL URLs.)*
3. Push schema & seed:
   ```bash
   npm run db:push
   npm run db:seed
   ```

---

## Football Data APIs

- **Primary — SportScore (`https://sportscore.com/api/widget/`)**: Free tier with ~10,000 requests/24h/IP and no API key required (includes attribution link in the footer and standings tables). Powers live/recent matches, match incidents & lineups, standings, top scorers, knockout brackets, club squads, and player profiles.
- **Optional — SportSRC v3 (`https://api.sportsrc.org/v3/`)**: Set `SPORTSRC_API_KEY` in `.env` (free 1,000 req/day or Starter 10,000 req/day) to automatically attach third-party stream `embedUrl` sources to matching fixtures.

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
- `npm run db:push` — Sync Drizzle schema to PostgreSQL/Neon
- `npm run db:seed` — Seed demo users, editorial content, and live SportScore fixtures/standings
