const WHOLE_NUMBER = /^\d{1,3}$/;

// Validates the account form. Returns { value } with the cleaned fields
// (numbers as real numbers) or { error } with a code the form can show.
export function parseProfile(body) {
  const { name, maxDrinkingDays, drinkingDaysSoFar } = body ?? {};

  const cleanName = typeof name === "string" ? name.trim() : "";
  if (cleanName.length < 1 || cleanName.length > 100) return { error: "name" };

  const max = parseWholeNumber(maxDrinkingDays);
  if (max === null || max < 1 || max > 365) return { error: "max" };

  const soFar = parseWholeNumber(drinkingDaysSoFar);
  if (soFar === null || soFar > 365) return { error: "soFar" };

  if (soFar > max) return { error: "range" };

  return {
    value: { name: cleanName, maxDrinkingDays: max, drinkingDaysSoFar: soFar },
  };
}

function parseWholeNumber(input) {
  if (typeof input !== "string" && typeof input !== "number") return null;
  const text = String(input).trim();
  return WHOLE_NUMBER.test(text) ? Number(text) : null;
}
