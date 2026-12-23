import { test } from "node:test";
import assert from "node:assert/strict";
import { parseProfile } from "../src/lib/validation.js";

const valid = { name: "Sam", maxDrinkingDays: "50", drinkingDaysSoFar: "3" };

test("accepts a valid profile and converts numbers", () => {
  assert.deepEqual(parseProfile(valid), {
    value: { name: "Sam", maxDrinkingDays: 50, drinkingDaysSoFar: 3 },
  });
});

test("trims the name and accepts numeric values", () => {
  const { value } = parseProfile({ name: "  Sam  ", maxDrinkingDays: 50, drinkingDaysSoFar: 0 });
  assert.deepEqual(value, { name: "Sam", maxDrinkingDays: 50, drinkingDaysSoFar: 0 });
});

test("accepts the boundaries", () => {
  assert.ok(parseProfile({ ...valid, maxDrinkingDays: "1", drinkingDaysSoFar: "0" }).value);
  assert.ok(parseProfile({ ...valid, maxDrinkingDays: "365", drinkingDaysSoFar: "365" }).value);
});

const invalid = [
  [{ name: "" }, "name"],
  [{ name: "   " }, "name"],
  [{ name: "x".repeat(101) }, "name"],
  [{ name: ["a"] }, "name"],
  [{ name: undefined }, "name"],
  [{ maxDrinkingDays: "0" }, "max"],
  [{ maxDrinkingDays: "366" }, "max"],
  [{ maxDrinkingDays: "-5" }, "max"],
  [{ maxDrinkingDays: "1.5" }, "max"],
  [{ maxDrinkingDays: "1e2" }, "max"],
  [{ maxDrinkingDays: "abc" }, "max"],
  [{ maxDrinkingDays: "" }, "max"],
  [{ maxDrinkingDays: null }, "max"],
  [{ maxDrinkingDays: { $gt: "" } }, "max"],
  [{ drinkingDaysSoFar: "-1" }, "soFar"],
  [{ drinkingDaysSoFar: "x" }, "soFar"],
  [{ drinkingDaysSoFar: "" }, "soFar"],
  [{ drinkingDaysSoFar: "366" }, "soFar"],
  [{ maxDrinkingDays: "10", drinkingDaysSoFar: "11" }, "range"],
];

for (const [override, code] of invalid) {
  test(`rejects ${JSON.stringify(override)} with "${code}"`, () => {
    assert.deepEqual(parseProfile({ ...valid, ...override }), { error: code });
  });
}

test("rejects a missing body", () => {
  assert.deepEqual(parseProfile(undefined), { error: "name" });
});
