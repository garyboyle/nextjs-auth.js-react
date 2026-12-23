import { test } from "node:test";
import assert from "node:assert/strict";
import { createSaveQueue } from "../src/lib/saveQueue.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("sends saves one at a time, in the order they were made", async () => {
  const log = [];
  // Earlier saves are slower; without queueing they would finish last.
  const delays = { 1: 30, 2: 20, 3: 10 };
  const queue = createSaveQueue(
    async (v) => {
      log.push(`start ${v}`);
      await sleep(delays[v]);
      log.push(`end ${v}`);
    },
    0,
    { onFailure: () => assert.fail("no failure expected") }
  );

  queue.enqueue(1);
  queue.enqueue(2);
  await queue.enqueue(3);

  assert.deepEqual(log, ["start 1", "end 1", "start 2", "end 2", "start 3", "end 3"]);
});

test("a failed save reports the last confirmed value and drops later queued saves", async () => {
  const sent = [];
  const failures = [];
  const queue = createSaveQueue(
    async (v) => {
      sent.push(v);
      if (v === "bad") throw new Error("boom");
    },
    "initial",
    { onFailure: (confirmed) => failures.push(confirmed) }
  );

  queue.enqueue("a");
  queue.enqueue("bad");
  queue.enqueue("c"); // queued behind the failure, built on a value that was rolled back
  await queue.enqueue("d");

  assert.deepEqual(sent, ["a", "bad"], "saves queued behind a failure are never sent");
  assert.deepEqual(failures, ["a"], "rolls back to the last value the server confirmed");
});

test("works again after a failure", async () => {
  const sent = [];
  let fail = true;
  const failures = [];
  const queue = createSaveQueue(
    async (v) => {
      sent.push(v);
      if (fail) throw new Error("boom");
    },
    "initial",
    { onFailure: (confirmed) => failures.push(confirmed) }
  );

  await queue.enqueue("x");
  assert.deepEqual(failures, ["initial"]);

  fail = false;
  await queue.enqueue("y");
  assert.deepEqual(sent, ["x", "y"]);
  assert.equal(failures.length, 1);
});
