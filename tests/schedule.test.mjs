import { test } from "node:test";
import assert from "node:assert/strict";
import { nextDrinkingDate } from "../src/lib/schedule.js";

test("spreads the allowance evenly from 1 January", () => {
  // 365 / 50 = 7.3 -> the first drinking day is 8 days after 1 Jan
  assert.deepEqual(nextDrinkingDate(2026, 0, 50), new Date(2026, 0, 9));
  assert.deepEqual(nextDrinkingDate(2026, 0, 365), new Date(2026, 0, 2));
});

test("uses the year it is given, not a fixed one", () => {
  assert.deepEqual(nextDrinkingDate(2027, 0, 50), new Date(2027, 0, 9));
  assert.deepEqual(nextDrinkingDate(2031, 0, 50), new Date(2031, 0, 9));
});

test("moves later as days are used", () => {
  const dates = [0, 1, 2, 10, 49].map((n) => nextDrinkingDate(2026, n, 50).getTime());
  assert.deepEqual([...dates].sort((a, b) => a - b), dates);
});

test("using the last day pushes the next one to the start of next year", () => {
  assert.deepEqual(nextDrinkingDate(2026, 49, 50), new Date(2027, 0, 1));
});
