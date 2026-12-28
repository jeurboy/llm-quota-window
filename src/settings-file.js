const { readFileSync, renameSync, writeFileSync } = require("fs");

function readSettingsFile(path) {
  try {
    const value = JSON.parse(readFileSync(path, "utf8"));
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function updateSettingsFile(path, changes) {
  const settings = { ...readSettingsFile(path), ...changes };
  // Rename into place so the quota worker never reads a half-written file.
  const temporaryPath = `${path}.tmp`;
  writeFileSync(temporaryPath, JSON.stringify(settings, null, 2), { mode: 0o600 });
  renameSync(temporaryPath, path);
  return settings;
}

module.exports = { readSettingsFile, updateSettingsFile };
