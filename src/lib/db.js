import pool from "./pg";

// Users live in the `users` table, which is shared with the sign-in adapter.
// Rows are looked up by email, which comes from the session.

function toUser(row) {
  return {
    email: row.email,
    name: row.name,
    maxDrinkingDays: row.max_drinking_days,
    drinkingDaysSoFar: row.drinking_days_so_far,
  };
}

export async function findUserByEmail(email) {
  const { rows } = await pool.query(
    "SELECT email, name, max_drinking_days, drinking_days_so_far FROM users WHERE email = $1",
    [email]
  );
  return rows[0] ? toUser(rows[0]) : null;
}

export async function saveProfile(
  email,
  { name, maxDrinkingDays, drinkingDaysSoFar }
) {
  await pool.query(
    "UPDATE users SET name = $2, max_drinking_days = $3, drinking_days_so_far = $4 WHERE email = $1",
    [email, name, maxDrinkingDays, drinkingDaysSoFar]
  );
}

export async function saveCounters(
  email,
  { maxDrinkingDays, drinkingDaysSoFar }
) {
  await pool.query(
    "UPDATE users SET max_drinking_days = $2, drinking_days_so_far = $3 WHERE email = $1",
    [email, maxDrinkingDays, drinkingDaysSoFar]
  );
}
