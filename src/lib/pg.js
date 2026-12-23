import { Pool } from "pg";

// One small shared pool. It does not connect until the first query, so importing
// this module (e.g. during `next build`) never needs a database. Keep the pool
// small: the free database tier is tiny. Cached on globalThis so dev hot reloads
// reuse it.
const pool =
  globalThis._pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 3,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

if (process.env.NODE_ENV !== "production") globalThis._pgPool = pool;

export default pool;
