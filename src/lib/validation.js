const WHOLE_NUMBER = /^\d{1,3}$/;

// Validates the two counters. Returns { value } with real numbers, or { error }
// with a code the form can show ("max", "soFar" or "range").
export function parseCounters(body) {
  const { maxDrinkingDays, drinkingDaysSoFar } = body ?? {};

  const max = parseWholeNumber(maxDrinkingDays);
  if (max === null || max < 1 || max > 365) return { error: "max" };

  const soFar = parseWholeNumber(drinkingDaysSoFar);
  if (soFar === null || soFar > 365) return { error: "soFar" };

  if (soFar > max) return { error: "range" };

  return { value: { maxDrinkingDays: max, drinkingDaysSoFar: soFar } };
}

// Validates the account form: the counters plus a name. Returns { value } with
// the cleaned fields or { error } with a code ("name" or one from parseCounters).
export function parseProfile(body) {
  const name = body?.name;
  const cleanName = typeof name === "string" ? name.trim() : "";
  if (cleanName.length < 1 || cleanName.length > 100) return { error: "name" };

  const counters = parseCounters(body);
  if (counters.error) return counters;

  return { value: { name: cleanName, ...counters.value } };
}

function parseWholeNumber(input) {
  if (typeof input !== "string" && typeof input !== "number") return null;
  const text = String(input).trim();
  return WHOLE_NUMBER.test(text) ? Number(text) : null;
}
