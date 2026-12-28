import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkerClient } = require("../src/worker-client.js");

const directory = mkdtempSync(join(tmpdir(), "worker-client-"));
const workerPath = join(directory, "worker.js");
writeFileSync(workerPath, `
  const { parentPort } = require("worker_threads");
  const { serializeError } = require(${JSON.stringify(require.resolve("../src/worker-client.js"))});
  parentPort.on("message", ({ id, action }) => {
    if (action === "crash") process.exit(1);
    if (action === "block") { const end = Date.now() + 400; while (Date.now() < end); }
    if (action === "fail") {
      const error = Object.assign(new Error("missing"), { notDetected: true });
      return parentPort.postMessage({ id, error: serializeError(error) });
    }
    parentPort.postMessage({ id, value: action });
  });
`);
test.after(() => rmSync(directory, { recursive: true, force: true }));

test("synchronous work in the worker leaves the caller responsive", async () => {
  const client = createWorkerClient(workerPath);
  let ticks = 0;
  const timer = setInterval(() => { ticks += 1; }, 10);
  assert.equal(await client.call({ action: "block" }), "block");
  clearInterval(timer);
  assert.ok(ticks >= 5, `only ${ticks} ticks`);
  await client.close();
});

test("errors keep their custom properties", async () => {
  const client = createWorkerClient(workerPath);
  await assert.rejects(client.call({ action: "fail" }), { message: "missing", notDetected: true });
  await client.close();
});

test("a crash rejects pending calls and the next call restarts the worker", async () => {
  const client = createWorkerClient(workerPath);
  await assert.rejects(client.call({ action: "crash" }), /stopped unexpectedly/);
  assert.equal(await client.call({ action: "ok" }), "ok");
  await client.close();
});
