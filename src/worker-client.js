// Request/response wrapper around a long-lived worker thread. The worker is
// kept alive between calls so providers retain their caches and rate-limit
// backoff; if it crashes, pending calls fail and the next call restarts it.
const { Worker } = require("worker_threads");

// Structured cloning drops custom Error properties such as notDetected.
function serializeError(error) {
  return { ...error, message: error?.message || String(error) };
}

function createWorkerClient(path, workerData = () => ({})) {
  let worker = null;
  let nextId = 0;
  const pending = new Map();

  function start() {
    const current = new Worker(path, { workerData: workerData() });
    const fail = (error) => {
      if (worker !== current) return;
      worker = null;
      for (const { reject } of pending.values()) reject(error);
      pending.clear();
    };
    current.on("message", ({ id, value, error }) => {
      const request = pending.get(id);
      if (!request) return;
      pending.delete(id);
      if (error) request.reject(Object.assign(new Error(error.message), error));
      else request.resolve(value);
    });
    current.on("error", fail);
    current.on("exit", () => fail(new Error("The background quota worker stopped unexpectedly.")));
    return current;
  }

  return {
    call(message) {
      return new Promise((resolve, reject) => {
        worker ||= start();
        const id = ++nextId;
        pending.set(id, { resolve, reject });
        worker.postMessage({ ...message, id });
      });
    },
    async close() {
      await worker?.terminate();
    },
  };
}

module.exports = { createWorkerClient, serializeError };
