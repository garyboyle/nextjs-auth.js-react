// Database schema. Idempotent: safe to run on every startup (see migrate.js).
//
// The first four tables are what @auth/pg-adapter expects (note the quoted
// camelCase column names). The two extra columns on `users` hold the app's own
// profile data; the adapter ignores them.
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS verification_token (
  identifier TEXT NOT NULL,
  expires TIMESTAMPTZ NOT NULL,
  token TEXT NOT NULL,
  PRIMARY KEY (identifier, token)
);

CREATE TABLE IF NOT EXISTS accounts (
  id SERIAL PRIMARY KEY,
  "userId" INTEGER NOT NULL,
  type VARCHAR(255) NOT NULL,
  provider VARCHAR(255) NOT NULL,
  "providerAccountId" VARCHAR(255) NOT NULL,
  refresh_token TEXT,
  access_token TEXT,
  expires_at BIGINT,
  id_token TEXT,
  scope TEXT,
  session_state TEXT,
  token_type TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id SERIAL PRIMARY KEY,
  "userId" INTEGER NOT NULL,
  expires TIMESTAMPTZ NOT NULL,
  "sessionToken" VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255),
  email VARCHAR(255),
  "emailVerified" TIMESTAMPTZ,
  image TEXT
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS max_drinking_days INTEGER;
ALTER TABLE users ADD COLUMN IF NOT EXISTS drinking_days_so_far INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users (email);
CREATE UNIQUE INDEX IF NOT EXISTS sessions_token_key ON sessions ("sessionToken");
CREATE UNIQUE INDEX IF NOT EXISTS accounts_provider_key ON accounts (provider, "providerAccountId");
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions ("userId");
`;
