// Spreads `maxDrinkingDays` evenly across a 365-day year and returns the date of
// the next drinking day, given how many have been used so far.
export function nextDrinkingDate(year, drinkingDaysSoFar, maxDrinkingDays) {
  const dayOffset = Math.ceil(
    (365 * (drinkingDaysSoFar + 1)) / maxDrinkingDays
  );
  return new Date(year, 0, 1 + dayOffset);
}
