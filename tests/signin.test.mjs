// End-to-end test of the magic-link sign-in flow (NextAuth + MongoDB adapter + SMTP)
// and of per-user data access: pages and API routes only serve and change the
// signed-in user's own record.
//
// Prerequisites: `docker compose up -d` (MongoDB on 27017, MailHog on 1025/8025).
// It builds the app, starts it on a free port against a separate `goals_test`
// database, and removes only its own data and its own MailHog message afterwards.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import net from "node:net";
import { MongoClient } from "mongodb";

const EMAIL = "e2e-signin@example.test";
const OTHER = "e2e-other@example.test"; // a second user whose data must never change
const MAILHOG = process.env.MAILHOG_URL ?? "http://localhost:8025";
const MONGODB_URI = process.env.TEST_MONGODB_URI ?? "mongodb://localhost:27017/goals_test";
const NEXT_BIN = "node_modules/next/dist/bin/next";

let base;
let server;
let serverLog = "";
let mongo;
const jar = {};

const cookieHeader = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
const absorbCookies = (res) => {
  for (const c of res.headers.getSetCookie()) {
    const [pair] = c.split(";");
    const i = pair.indexOf("=");
    const name = pair.slice(0, i);
    const value = pair.slice(i + 1);
    if (value === "" || /expires=Thu, 01 Jan 1970/i.test(c)) delete jar[name];
    else jar[name] = value;
  }
};
const request = async (path, opts = {}) => {
  const res = await fetch(base + path, {
    redirect: "manual",
    ...opts,
    headers: { cookie: cookieHeader(), ...(opts.headers ?? {}) },
  });
  absorbCookies(res);
  return res;
};
const form = (fields) => ({
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams(fields),
});

const freePort = () =>
  new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
    s.on("error", reject);
  });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const users = () => mongo.db().collection("users");
const profile = async (email) => {
  const { name, maxDrinkingDays, drinkingDaysSoFar } = await users().findOne({ email });
  return { name, maxDrinkingDays, drinkingDaysSoFar };
};
const OTHER_PROFILE = { name: "Other", maxDrinkingDays: 99, drinkingDaysSoFar: 9 };
const validForm = { name: "Renamed", maxDrinkingDays: "20", drinkingDaysSoFar: "5" };

const mailhogMessagesFor = async (email) => {
  const { items } = await (await fetch(`${MAILHOG}/api/v2/messages`)).json();
  return items.filter((m) => m.To.some((t) => `${t.Mailbox}@${t.Domain}` === email));
};

let magicLink;

before(async () => {
  // Fail fast, with a useful message, if the services are not up.
  try {
    await fetch(`${MAILHOG}/api/v2/messages`);
  } catch {
    throw new Error(`MailHog is not reachable at ${MAILHOG}. Run: docker compose up -d`);
  }
  mongo = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
  try {
    await mongo.connect();
  } catch {
    throw new Error(`MongoDB is not reachable at ${MONGODB_URI}. Run: docker compose up -d`);
  }
  const db = mongo.db();
  await db.dropDatabase();
  await db.collection("users").insertMany([
    { email: EMAIL, name: "E2E", maxDrinkingDays: 10, drinkingDaysSoFar: 0 },
    { email: OTHER, name: "Other", maxDrinkingDays: 99, drinkingDaysSoFar: 9 },
  ]);

  const port = await freePort();
  base = `http://localhost:${port}`;
  const env = {
    ...process.env,
    NODE_ENV: "production",
    NEXTAUTH_URL: base,
    NEXTAUTH_SECRET: "e2e-test-secret",
    MONGODB_URI,
    EMAIL_SERVER_HOST: "localhost",
    EMAIL_SERVER_PORT: "1025",
    EMAIL_SERVER_USER: "",
    EMAIL_SERVER_PASSWORD: "",
    EMAIL_FROM: "goals@localhost",
  };

  const build = spawnSync("node", [NEXT_BIN, "build"], { env, encoding: "utf8" });
  assert.equal(build.status, 0, `next build failed:\n${build.stdout}\n${build.stderr}`);

  server = spawn("node", [NEXT_BIN, "start", "-p", String(port)], { env });
  server.stdout.on("data", (d) => (serverLog += d));
  server.stderr.on("data", (d) => (serverLog += d));

  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${base}/api/auth/csrf`)).ok) return;
    } catch {
      // not up yet
    }
    await sleep(500);
  }
  throw new Error(`Server did not start:\n${serverLog}`);
}, { timeout: 120_000 });

after(async () => {
  if (server) {
    server.kill("SIGTERM");
    await new Promise((resolve) => (server.exitCode !== null ? resolve() : server.once("exit", resolve)));
  }
  // Delete only this test's emails from MailHog, never the whole inbox.
  try {
    for (const m of await mailhogMessagesFor(EMAIL)) {
      await fetch(`${MAILHOG}/api/v1/messages/${encodeURIComponent(m.ID)}`, { method: "DELETE" });
    }
  } catch {
    // MailHog unavailable; nothing to clean up
  }
  if (mongo) {
    await mongo.db().dropDatabase();
    await mongo.close();
  }
});

test("requesting a magic link sends an email", async () => {
  const { csrfToken } = await (await request("/api/auth/csrf")).json();
  assert.ok(csrfToken, "csrf token issued");

  const res = await request(
    "/api/auth/signin/email",
    form({ csrfToken, email: EMAIL, callbackUrl: `${base}/` })
  );
  assert.equal(res.status, 302);
  assert.match(res.headers.get("location"), /verify-request/);

  let messages = [];
  for (let i = 0; i < 20 && messages.length === 0; i++) {
    await sleep(250);
    messages = await mailhogMessagesFor(EMAIL);
  }
  assert.equal(messages.length, 1, "exactly one email delivered to MailHog");

  // Undo quoted-printable encoding and HTML escaping before extracting the link.
  const body = messages[0].Content.Body.replace(/=\r?\n/g, "").replace(/=3D/g, "=").replace(/&amp;/g, "&");
  magicLink = body.match(new RegExp(`${base}/api/auth/callback/email\\?[^\\s"<>]+`))?.[0];
  assert.ok(magicLink, "magic link present in the email and built from NEXTAUTH_URL");
});

test("following the link signs the user in", async () => {
  const res = await request(magicLink.replace(base, ""));
  assert.equal(res.status, 302);
  assert.doesNotMatch(res.headers.get("location"), /error/);
  assert.ok(Object.keys(jar).some((k) => /session-token/.test(k)), "session cookie set");

  const session = await (await request("/api/auth/session")).json();
  assert.equal(session?.user?.email, EMAIL);
});

test("the link is single-use", async () => {
  const res = await request(magicLink.replace(base, ""));
  assert.equal(res.status, 302);
  assert.match(res.headers.get("location"), /error=Verification/);
});

test("the home page shows the signed-in user's own data", async () => {
  const res = await request("/");
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /Hi (<!-- -->)?E2E/);
  assert.doesNotMatch(html, /Other/);
});

test("GET /api/user/read returns only the signed-in user's profile", async () => {
  const res = await request("/api/user/read");
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {
    email: EMAIL,
    name: "E2E",
    maxDrinkingDays: 10,
    drinkingDaysSoFar: 0,
  });
});

test("API routes reject the wrong HTTP method", async () => {
  assert.equal((await request("/api/user/save")).status, 405);
  assert.equal((await request("/api/user/read", { method: "POST" })).status, 405);
});

test("saving updates only the signed-in user, even if the body names another email", async () => {
  const res = await request("/api/user/save", form({ ...validForm, name: "  Renamed  ", email: OTHER }));
  assert.equal(res.status, 303);
  assert.match(res.headers.get("location"), /^(https?:\/\/[^/]+)?\/$/);

  const mine = await profile(EMAIL);
  assert.deepEqual(mine, { name: "Renamed", maxDrinkingDays: 20, drinkingDaysSoFar: 5 });
  assert.equal(typeof mine.maxDrinkingDays, "number", "numbers are stored as numbers");
  assert.deepEqual(await profile(OTHER), OTHER_PROFILE);
});

test("invalid input is rejected and nothing is saved", async () => {
  const cases = [
    [{ maxDrinkingDays: "abc" }, "max"],
    [{ maxDrinkingDays: "0" }, "max"],
    [{ maxDrinkingDays: "1e3" }, "max"],
    [{ drinkingDaysSoFar: "-1" }, "soFar"],
    [{ name: "   " }, "name"],
    [{ drinkingDaysSoFar: "30" }, "range"],
  ];
  for (const [override, code] of cases) {
    const res = await request("/api/user/save", form({ ...validForm, name: "Bad", ...override }));
    assert.equal(res.status, 303, JSON.stringify(override));
    assert.match(res.headers.get("location"), new RegExp(`/editUser\\?error=${code}$`), JSON.stringify(override));
  }
  assert.deepEqual(await profile(EMAIL), { name: "Renamed", maxDrinkingDays: 20, drinkingDaysSoFar: 5 });
  assert.deepEqual(await profile(OTHER), OTHER_PROFILE);
});

test("the edit form shows the user's values and any error", async () => {
  const res = await request("/editUser?error=max");
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /value="Renamed"/);
  assert.match(html, /whole number from 1 to 365/);
});

test("a user without a profile is sent to the edit form", async () => {
  await users().updateOne({ email: EMAIL }, { $unset: { name: "" } });
  try {
    const res = await request("/");
    assert.ok([302, 307].includes(res.status), `status ${res.status}`);
    assert.match(res.headers.get("location"), /\/editUser$/);
  } finally {
    await users().updateOne({ email: EMAIL }, { $set: { name: "Renamed" } });
  }
});

const putCounters = (body) =>
  request("/api/user/counters", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
const AFTER_COUNTERS = { name: "Renamed", maxDrinkingDays: 30, drinkingDaysSoFar: 7 };

test("PUT /api/user/counters saves the counters for the signed-in user only", async () => {
  const res = await putCounters({
    maxDrinkingDays: 30,
    drinkingDaysSoFar: 7,
    name: "Hacked",
    email: OTHER,
  });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { maxDrinkingDays: 30, drinkingDaysSoFar: 7 });

  const mine = await profile(EMAIL);
  assert.deepEqual(mine, AFTER_COUNTERS, "counters changed, name untouched");
  assert.equal(typeof mine.drinkingDaysSoFar, "number");
  assert.deepEqual(await profile(OTHER), OTHER_PROFILE);
});

test("PUT /api/user/counters rejects invalid values and changes nothing", async () => {
  const bad = [
    [{ maxDrinkingDays: 0, drinkingDaysSoFar: 0 }, "max"],
    [{ maxDrinkingDays: "abc", drinkingDaysSoFar: 0 }, "max"],
    [{ maxDrinkingDays: 400, drinkingDaysSoFar: 0 }, "max"],
    [{ maxDrinkingDays: 30, drinkingDaysSoFar: -1 }, "soFar"],
    [{ maxDrinkingDays: 30, drinkingDaysSoFar: 31 }, "range"],
    [{}, "max"],
  ];
  for (const [body, code] of bad) {
    const res = await putCounters(body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.deepEqual(await res.json(), { error: code }, JSON.stringify(body));
  }
  assert.deepEqual(await profile(EMAIL), AFTER_COUNTERS);
  assert.deepEqual(await profile(OTHER), OTHER_PROFILE);
});

test("the counters endpoint only accepts PUT", async () => {
  for (const method of ["GET", "POST", "DELETE"]) {
    const res = await request("/api/user/counters", { method });
    assert.equal(res.status, 405, method);
  }
});

test("the home page reflects saved counters and uses the current year", async () => {
  const html = await (await request("/")).text();
  // React's server rendering puts a <!-- --> marker between adjacent text nodes
  assert.match(html, /30(<!-- -->)? max drinking days/);
  assert.match(html, /7(<!-- -->)? days drinking so far/);
  const year = new Date().getFullYear();
  assert.match(html, new RegExp(`\\d{1,2}(st|nd|rd|th) [A-Z][a-z]{2} (<!-- -->)?${year}`));
});

test("signing out clears the session", async () => {
  const { csrfToken } = await (await request("/api/auth/csrf")).json();
  await request("/api/auth/signout", form({ csrfToken, callbackUrl: `${base}/` }));
  const session = await (await request("/api/auth/session")).json();
  assert.ok(!session?.user, "no user in session after sign out");
});

test("signed out: API routes return 401 and change nothing", async () => {
  assert.equal((await request("/api/user/read")).status, 401);

  const attempts = [validForm, { ...validForm, email: EMAIL }, { ...validForm, email: OTHER }];
  for (const body of attempts) {
    assert.equal((await request("/api/user/save", form(body))).status, 401);
  }
  assert.equal((await putCounters({ maxDrinkingDays: 1, drinkingDaysSoFar: 0 })).status, 401);
  assert.equal((await putCounters({ maxDrinkingDays: 1, drinkingDaysSoFar: 0, email: OTHER })).status, 401);
  assert.deepEqual(await profile(EMAIL), AFTER_COUNTERS);
  assert.deepEqual(await profile(OTHER), OTHER_PROFILE);
});

test("signed out: the home page asks you to sign in, the edit form redirects", async () => {
  const home = await request("/");
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Not signed in/);

  const edit = await request("/editUser");
  assert.ok([302, 307].includes(edit.status), `status ${edit.status}`);
  assert.match(edit.headers.get("location"), /^(https?:\/\/[^/]+)?\/$/);
});
