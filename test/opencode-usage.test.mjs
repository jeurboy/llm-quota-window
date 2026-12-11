import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { parseOpencodeGoUsage, parseStoredCredential } = require("../src/providers/opencode");

test("parseOpencodeGoUsage parses live OpenCode Go usage payload nested under usage", () => {
  const windows = parseOpencodeGoUsage({
    usage: {
      rolling: { status: "ok", percent: 12, resetsAt: "2026-12-11T21:32:29.000Z" },
      weekly: { status: "ok", percent: 47, resetsAt: "2026-12-14T00:00:00.000Z" },
      monthly: { status: "ok", percent: 23, resetsAt: "2027-01-11T06:01:28.000Z" },
    },
  });

  assert.equal(windows.length, 3);
  assert.deepEqual(windows[0], {
    name: "5-hour",
    usedPercent: 12,
    durationMinutes: 300,
    resetsAt: "2026-12-11T21:32:29.000Z",
  });
  assert.equal(windows[1].name, "Weekly");
  assert.equal(windows[1].usedPercent, 47);
  assert.equal(windows[1].durationMinutes, 10_080);
  assert.equal(windows[2].name, "Monthly");
  assert.equal(windows[2].usedPercent, 23);
  assert.equal(windows[2].durationMinutes, 43_200);
});

test("parseOpencodeGoUsage parses rolling, weekly, and monthly windows with resetInSec", () => {
  const now = Date.parse("2026-12-11T10:00:00.000Z");
  const windows = parseOpencodeGoUsage(
    {
      rolling: { usagePercent: 3, resetInSec: 16200 },
      weekly: { usagePercent: 1, resetInSec: 234000 },
      monthly: { usagePercent: 0, resetInSec: 2674800 },
    },
    now,
  );

  assert.equal(windows.length, 3);
  assert.equal(windows[0].resetsAt, "2026-12-11T14:30:00.000Z");
  assert.equal(windows[0].usedPercent, 3);
});

test("parseOpencodeGoUsage supports alternate field names and dollar ratio fallback", () => {
  const windows = parseOpencodeGoUsage({
    data: {
      rolling5h: { usageDollars: 3, limitDollars: 12, resetsAt: "2026-12-11T15:00:00.000Z" },
      weeklyUsage: { usedPercent: 120, resetInSec: 3600 },
      monthlyUsage: { percent: -5 },
    },
  });

  assert.equal(windows.length, 3);
  assert.equal(windows[0].usedPercent, 25);
  assert.equal(windows[1].usedPercent, 100);
  assert.equal(windows[2].usedPercent, 0);
  assert.equal(windows[2].resetsAt, null);
});

test("parseStoredCredential extracts active oauth and key credentials with orgID", () => {
  const now = 1_700_000_000_000;
  assert.deepEqual(
    parseStoredCredential(
      JSON.stringify({
        type: "oauth",
        access: "tok_123",
        expires: now + 60_000,
        metadata: { orgID: "org_abc" },
      }),
      now,
    ),
    { token: "tok_123", orgID: "org_abc" },
  );
  assert.equal(
    parseStoredCredential(JSON.stringify({ type: "oauth", access: "tok_old", expires: now - 1 }), now),
    null,
  );
  assert.deepEqual(
    parseStoredCredential(JSON.stringify({ type: "key", key: "sk_live" }), now),
    { token: "sk_live", orgID: null },
  );
});

test("parseOpencodeGoUsage returns empty array for invalid payloads", () => {
  assert.deepEqual(parseOpencodeGoUsage(null), []);
  assert.deepEqual(parseOpencodeGoUsage({}), []);
});
