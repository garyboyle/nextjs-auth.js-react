# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A small Next.js (pages router, plain JS/JSX) app that tracks "drinking days" against a goal. Sign-in is passwordless (magic link by email) via NextAuth. The app began as Create React App and had Next.js retrofitted; the CRA leftovers have since been removed.

## Commands

- `npm run dev` — dev server (`next`, port 3000)
- `npm run build` / `npm start` — production build / serve (`next start`; port 3000 unless `PORT` is set)
- Node 26.x, set in `.nvmrc` and `engines` in `package.json`
- `npm run lint` — ESLint 9 with `eslint-config-next` (flat config in `eslint.config.mjs`). Stay on ESLint 9: the Next config's plugins don't support 10 yet.
- `npm test` — Node's built-in test runner (`tests/*.test.mjs`). `tests/validation.test.mjs`, `tests/schedule.test.mjs` and `tests/saveQueue.test.mjs` are pure unit tests (no services needed). `tests/signin.test.mjs` is the end-to-end suite (magic-link sign-in, per-user data isolation using a second seeded user, input validation, signed-out access): it needs `docker compose up -d` running, creates and drops a separate `goals_test` Postgres database, builds the app, starts it on a free port (the app creates its own tables at startup), and cleans up after itself (including only its own MailHog message). It also checks the schema can be re-applied safely. Run it after changing next-auth, the adapter, `pg` or `nodemailer`.

## Local setup

- Copy `.env.example` to `.env.local` (the defaults match docker compose). It lists `NEXTAUTH_URL`, `NEXTAUTH_SECRET` (production only), `DATABASE_URL`, and the `EMAIL_*` SMTP settings.
- `docker compose up -d` starts Postgres 17 (port 5432, user/password/db all `goals`, data in the `pg_data` volume) and MailHog (SMTP on 1025, web UI on 8025) for catching magic-link emails locally.
- There is no seed data: sign in with any email, then fill in the profile on `/editUser`. The tables are created automatically when the server starts.
- Deploying: see `DEPLOY.md` (target is HostStack with Mailjet for email).

## Architecture

The database is Postgres, configured by `DATABASE_URL`. `src/lib/pg.js` exports one small shared `pg` Pool (max 3 connections, because the hosted free tier is tiny). It connects lazily on first query, so `next build` never needs a database. It is shared by:

- **NextAuth** via `@auth/pg-adapter` (tables `users`, `accounts`, `sessions`, `verification_token`). The options live in `src/lib/auth.js` (`authOptions`); `pages/api/auth/[...nextauth].js` just wraps them. Sessions are stored in the database.
- **App data**: `findUserByEmail()`, `saveProfile()` and `saveCounters()` in `src/lib/db.js`. The profile lives in two extra columns on the same `users` table (`max_drinking_days`, `drinking_days_so_far`; `name` is the adapter's own column), so one row per user.

Schema and migrations: the whole schema is one idempotent SQL string in `src/lib/schema.js` (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`). `instrumentation.js` runs it through `migrate()` once when the server starts (not during build), so there is no separate migration step. If `DATABASE_URL` is missing or the database is unreachable the server refuses to start, which is what a platform health check should see. To change the schema, append idempotent statements to `schema.js`; do not edit existing ones.

Dependency pinning that is easy to break: the app runs stable `next-auth` v4 with `nodemailer` 11, which is **outside next-auth's declared peer range** (`^7`). A `package.json` `overrides` entry forces it (that clears the `npm audit` findings). `@auth/pg-adapter` is an Auth.js v5-era package; it works with next-auth v4 (the e2e suite proves it, the docs do not say so). After changing any of next-auth, the adapter, `pg` or `nodemailer`, run `npm test`. Auth.js v5 is still beta.

Health check: `GET /api/health` returns 200 without touching the database. Memory: a production server measured about 125 MB idle and 170 MB under 300 concurrent requests (the hosted free tier has a hard 256 MB limit, no swap).

Data flow and access control: every user's data is keyed by the **email in their session**, never by anything the client sends.
- `getSession(req, res)` in `src/lib/auth.js` returns the signed-in session as plain JSON, or `null`. Use it in `getServerSideProps` and API routes.
- `pages/index.js` loads the signed-in user's profile and redirects to `/editUser` if it is incomplete (no name or max). It passes `name`, `maxDrinkingDays`, `drinkingDaysSoFar` and the current `year` (computed on the server so SSR and hydration agree) to `src/components/nextDrinkingDay.jsx`. Signed out, it shows a sign-in button.
- The +/- buttons in `nextDrinkingDay.jsx` update the UI immediately and persist via `PUT /api/user/counters` (JSON, absolute values, validated by `parseCounters()`, 401 without a session). Saves go through `createSaveQueue()` in `src/lib/saveQueue.js`: sent one at a time in order, and if one fails the UI rolls back to the last server-confirmed values and queued-behind saves are dropped. The date maths is `nextDrinkingDate()` in `src/lib/schedule.js`.
- `pages/editUser.js` requires a session (redirects to `/` otherwise) and posts a form to `pages/api/user/save.js`.
- `pages/api/user/save.js` (POST) returns 401 without a session, validates the form with `parseProfile()` in `src/lib/validation.js` (name 1-100 chars, max 1-365, so far 0-365 and not above max; stored as numbers), updates only the session user's record, and redirects with 303. Invalid input redirects to `/editUser?error=<code>`. `pages/api/user/read.js` (GET) returns only the session user's profile, or 401.
- Anything under `pages/` becomes a route, so shared helpers belong in `src/lib/`, not `pages/api/`.

Known quirks to be aware of:
- `nextDrinkingDate()` divides by `maxDrinkingDays`, so a profile must never have a max of 0 (the validation, the button limits and the redirect in `index.js` all guard this).
- `drinkingDaysSoFar` never resets: the app treats it as a running total, but the date maths assumes a single calendar year. A new-year reset is not implemented.
- `@components/*` is a path alias to `src/components/*`, defined in `jsconfig.json`.
- Styling is Bootstrap 5, imported globally in `pages/_app.js`.
