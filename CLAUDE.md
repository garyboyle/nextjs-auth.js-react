# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A small Next.js (pages router, plain JS/JSX) app that tracks "drinking days" against a goal. Sign-in is passwordless (magic link by email) via NextAuth. The app began as Create React App and had Next.js retrofitted, so some CRA leftovers remain (`public/index.html`, `src/serviceWorker.js`, `src/setupTests.js`, `eslintConfig: react-app`) and are not used by Next.

## Commands

- `npm run dev` — dev server (`next`, port 3000)
- `npm run build` / `npm start` — production build / serve (`next start -p $PORT`, so `PORT` must be set)
- Node 26.x, set in `.nvmrc` and `engines` in `package.json` (Heroku reads `engines`)
- There is no lint or test script, and no test files, despite the testing-library dependencies.

## Local setup

- Copy `.env.example` to `.env.local`. It lists `NEXTAUTH_URL`, `NEXTAUTH_SECRET` (production only), `MONGODB_URI`, and the `EMAIL_*` SMTP settings.
- `docker compose up -d` starts MongoDB (port 27017, data in the `db_data` volume) and MailHog (SMTP on 1025, web UI on 8025) for catching magic-link emails locally. Locally, set `MONGODB_URI=mongodb://localhost:27017/goals`, `EMAIL_SERVER_HOST=localhost` and `EMAIL_SERVER_PORT=1025`.
- On first start with an empty volume, Mongo runs `docker/mongo-init/seed.js`, which creates the `gary@shayoo.ie` user in the `goals` database. Init scripts do not re-run on an existing volume; to reseed, run `docker compose down -v` and then `docker compose up -d`.
- Production is deployed to Heroku via the Next.js buildpack.

## Architecture

There is a single MongoDB connection: the native driver's `MongoClient` promise in `src/lib/mongodb.js`, configured by `MONGODB_URI` (the database name is taken from the URI path). It is shared by:

- **NextAuth** (`pages/api/auth/[...nextauth].js`) via `@next-auth/mongodb-adapter`.
- **App data**, through `getUsers()` in `src/lib/db.js`, which returns the `users` collection. NextAuth's adapter also stores its users in that collection, so the two share it.

Data flow:
- `pages/index.js` gets the user in `getServerSideProps` via `getUsers()`. It passes `name`, `maxDrinkingDays` and `drinkingDaysSoFar` to `src/components/nextDrinkingDay.jsx`, and shows the UI only when `useSession()` has a session.
- `pages/editUser.js` posts a form to `pages/api/user/save.js`, which `$set`s those fields and redirects to `/`. `pages/api/user/read.js` returns the user as JSON.
- Anything under `pages/` becomes a route, so shared helpers belong in `src/lib/`, not `pages/api/`.

Known quirks to be aware of:
- The user email `gary@shayoo.ie` is **hardcoded** in `index.js`, `editUser.js`, `save.js` and `read.js`. The API routes do not check the session, so data is not per-user yet.
- `[...nextauth].js` has a large commented-out legacy config below the active code. It is dead code.
- `@components/*` is a path alias to `src/components/*`, defined in `jsconfig.json`.
- Styling is Bootstrap 5, imported globally in `pages/_app.js`.
