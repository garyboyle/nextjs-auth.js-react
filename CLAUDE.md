# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A small Next.js (pages router, plain JS/JSX) app that tracks "drinking days" against a goal. Sign-in is passwordless (magic link by email) via NextAuth. The app began as Create React App and had Next.js retrofitted; the CRA leftovers have since been removed.

## Commands

- `npm run dev` — dev server (`next`, port 3000)
- `npm run build` / `npm start` — production build / serve (`next start`; port 3000 unless `PORT` is set)
- Node 26.x, set in `.nvmrc` and `engines` in `package.json`
- `npm run lint` — ESLint 9 with `eslint-config-next` (flat config in `eslint.config.mjs`). Stay on ESLint 9: the Next config's plugins don't support 10 yet.
- `npm test` — Node's built-in test runner (`tests/*.test.mjs`). `tests/validation.test.mjs`, `tests/schedule.test.mjs` and `tests/saveQueue.test.mjs` are pure unit tests (no services needed). `tests/signin.test.mjs` is the end-to-end suite (magic-link sign-in, per-user data isolation using a second seeded user, input validation, signed-out access): it needs `docker compose up -d` running, builds the app, starts it on a free port against a separate `goals_test` database, and cleans up after itself (including only its own MailHog message). Run it after changing next-auth, the adapter, `mongodb` or `nodemailer`.

## Local setup

- Copy `.env.example` to `.env.local`. It lists `NEXTAUTH_URL`, `NEXTAUTH_SECRET` (production only), `MONGODB_URI`, and the `EMAIL_*` SMTP settings.
- `docker compose up -d` starts MongoDB (port 27017, data in the `db_data` volume) and MailHog (SMTP on 1025, web UI on 8025) for catching magic-link emails locally. Locally, set `MONGODB_URI=mongodb://localhost:27017/goals`, `EMAIL_SERVER_HOST=localhost` and `EMAIL_SERVER_PORT=1025`.
- On first start with an empty volume, Mongo runs `docker/mongo-init/seed.js`, which creates the `gary@shayoo.ie` user in the `goals` database. Init scripts do not re-run on an existing volume; to reseed, run `docker compose down -v` and then `docker compose up -d`.

## Architecture

There is a single MongoDB connection: the native driver's `MongoClient` promise in `src/lib/mongodb.js`, configured by `MONGODB_URI` (the database name is taken from the URI path). It is shared by:

- **NextAuth** via `@auth/mongodb-adapter`. The options live in `src/lib/auth.js` (`authOptions`); `pages/api/auth/[...nextauth].js` just wraps them.
- **App data**, through `getUsers()` / `findUserByEmail()` in `src/lib/db.js`, which use the `users` collection. NextAuth's adapter also stores its users in that collection, so the two share it.

Dependency pinning that is easy to break: the app runs stable `next-auth` v4 with `mongodb` 8 and `nodemailer` 11, which are **outside next-auth's declared peer ranges**. `package.json` `overrides` force them to resolve (that is what clears the `npm audit` findings), and the adapter is `@auth/mongodb-adapter` because the older `@next-auth/mongodb-adapter` breaks on driver 6+ (it reads `.value` from `findOneAndDelete`, which kills the magic-link token step). After changing any of next-auth, the adapter, `mongodb` or `nodemailer`, re-test a real sign-in end to end (request link in MailHog, follow it, check the session). Auth.js v5 is still beta and would not remove the need for the overrides.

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
