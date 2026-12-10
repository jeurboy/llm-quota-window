// OpenCode: local usage read from its SQLite database (no remote quota API).
// Tokens count input + output + reasoning; cache reads/writes are reported separately.
const { existsSync } = require("fs");
const { OPENCODE_USAGE_PAGE_URL, opencodeDbPath } = require("../config");
const { notDetectedError } = require("../cli");
const { dollars, localDateKey } = require("../format");

const TOKENS = `
  coalesce(json_extract(data, '$.tokens.input'), 0)
  + coalesce(json_extract(data, '$.tokens.output'), 0)
  + coalesce(json_extract(data, '$.tokens.reasoning'), 0)`;
const CACHE = `
  coalesce(json_extract(data, '$.tokens.cache.read'), 0)
  + coalesce(json_extract(data, '$.tokens.cache.write'), 0)`;

function readUsage(path) {
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    // Bucket by local calendar day; time_created is epoch milliseconds.
    return db.prepare(`
      SELECT strftime('%Y-%m-%d', time_created / 1000, 'unixepoch', 'localtime') AS day,
             sum(${TOKENS}) AS tokens, sum(${CACHE}) AS cache,
             sum(coalesce(json_extract(data, '$.cost'), 0)) AS cost
      FROM session_message WHERE type = 'assistant' GROUP BY day
    `).all();
  } finally {
    db.close();
  }
}

async function load() {
  const path = opencodeDbPath();
  if (!existsSync(path)) throw notDetectedError("OpenCode was not detected. Run opencode once to create its local database.");
  let rows;
  try {
    rows = readUsage(path);
  } catch (error) {
    if (error.code === "ERR_UNKNOWN_BUILTIN_MODULE") throw new Error("This build cannot read OpenCode's database (node:sqlite unavailable).");
    throw new Error(`Could not read OpenCode usage: ${error.message}`);
  }
  const today = localDateKey();
  const weekAgo = localDateKey(new Date(Date.now() - 6 * 86_400_000));
  const sum = (filter, key) => rows.filter(filter).reduce((total, row) => total + Number(row[key] || 0), 0);
  const weekTokens = sum((row) => row.day >= weekAgo, "tokens");
  const weekCost = sum((row) => row.day >= weekAgo, "cost");
  return {
    provider: "opencode",
    label: "OpenCode",
    connected: true,
    plan: "Local usage",
    windows: [],
    tokenUsage: {
      source: "local OpenCode sessions",
      day: today,
      dayTokens: sum((row) => row.day === today, "tokens"),
      lifetimeTokens: sum(() => true, "tokens"),
      peakDailyTokens: rows.reduce((peak, row) => Math.max(peak, Number(row.tokens || 0)), 0),
    },
    creditSummary: `Last 7 days: ${weekTokens.toLocaleString()} tokens${weekCost > 0 ? ` · ${dollars(weekCost)}` : ""} (cache excluded)`,
    updatedAt: new Date().toISOString(),
  };
}

module.exports = { provider: "opencode", label: "OpenCode", usagePageUrl: OPENCODE_USAGE_PAGE_URL, load };
