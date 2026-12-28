// Worker thread that runs provider loads. Several of them do long synchronous
// work (scanning session logs, SQLite, keychain reads) that would otherwise
// freeze every window and the tray while a refresh is in progress.
const { parentPort } = require("worker_threads");
const { quotaProviders } = require("./providers");
const { serializeError } = require("./worker-client");

parentPort.on("message", async ({ id, provider }) => {
  try {
    const value = await quotaProviders.find((entry) => entry.provider === provider).load();
    parentPort.postMessage({ id, value });
  } catch (error) {
    parentPort.postMessage({ id, error: serializeError(error) });
  }
});
