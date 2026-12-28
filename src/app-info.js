// App facts providers need (data directory, version). Electron's `app` only
// exists in the main process, so the quota worker receives them as workerData.
const { isMainThread, workerData } = require("worker_threads");

function appInfo() {
  if (!isMainThread && workerData?.appInfo) return workerData.appInfo;
  const { app } = require("electron");
  return { userDataPath: app.getPath("userData"), version: app.getVersion() };
}

module.exports = { appInfo };
