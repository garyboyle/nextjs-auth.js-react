import pool from "./pg";
import { SCHEMA_SQL } from "./schema";

// Creates/updates the tables. Called once at server start (instrumentation.js).
// Throws if the database is unreachable so a bad deploy fails its health check
// instead of serving errors.
export async function migrate() {
  if (!process.env.DATABASE_URL) {
    throw new Error('Missing environment variable "DATABASE_URL"');
  }
  await pool.query(SCHEMA_SQL);
}
