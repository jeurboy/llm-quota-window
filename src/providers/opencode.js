// OpenCode: local usage from SQLite + OpenCode Go quota windows
// (5-hour, Weekly, Monthly) via https://opencode.ai/zen/go/v1/usage.
// Tokens count input + output + reasoning; cache reads/writes are reported separately.
const { existsSync, readFileSync } = require("fs");
const {
  REQUEST_TIMEOUT_MS,
  OPENCODE_GO_API_KEY,
  OPENCODE_GO_USAGE_URL,
  OPENCODE_USAGE_PAGE_URL,
  opencodeDbPath,
  opencodeAuthPaths,
} = require("../config");
const { notDetectedError } = require("../cli");
const { dollars, localDateKey } = require("../format");

const TOKENS = `
  coalesce(json_extract(data, '$.tokens.input'), 0)
  + coalesce(json_extract(data, '$.tokens.output'), 0)
  + coalesce(json_extract(data, '$.tokens.reasoning'), 0)`;
const CACHE = `
  coalesce(json_extract(data, '$.tokens.cache.read'), 0)
  + coalesce(json_extract(data, '$.tokens.cache.write'), 0)`;

const GO_WINDOW_DEFS = [
  { keys: ["rolling", "rolling5h", "rollingUsage", "fiveHour", "5h"], name: "5-hour", durationMinutes: 300 },
  { keys: ["weekly", "weeklyUsage"], name: "Weekly", durationMinutes: 10_080 },
  { keys: ["monthly", "monthlyUsage"], name: "Monthly", durationMinutes: 43_200 },
];

function readLocalDbData(path) {
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    db.exec("PRAGMA busy_timeout = 100");
    // Bucket by local calendar day; time_created is epoch milliseconds.
    const rows = db.prepare(`
      SELECT strftime('%Y-%m-%d', time_created / 1000, 'unixepoch', 'localtime') AS day,
             sum(${TOKENS}) AS tokens, sum(${CACHE}) AS cache,
             sum(coalesce(json_extract(data, '$.cost'), 0)) AS cost
      FROM session_message WHERE type = 'assistant' GROUP BY day
    `).all();

    const credentials = [];
    try {
      const credRows = db.prepare(`
        SELECT integration_id, value FROM credential
        WHERE integration_id IN ('opencode', 'opencode-go') AND active IS NOT 0
        ORDER BY time_updated DESC
      `).all();
      for (const row of credRows) {
        const parsed = parseStoredCredential(row.value);
        if (parsed) credentials.push(parsed);
      }
    } catch {
      // Older OpenCode DBs may not have a credential table.
    }

    return { rows, credentials };
  } finally {
    db.close();
  }
}

function parseStoredCredential(rawValue, now = Date.now()) {
  if (typeof rawValue !== "string" || !rawValue) return null;
  let parsed;
  try {
    parsed = JSON.parse(rawValue);
  } catch {
    return null;
  }
  const orgID = typeof parsed?.metadata?.orgID === "string" && parsed.metadata.orgID.trim()
    ? parsed.metadata.orgID.trim()
    : null;
  if (parsed?.type === "oauth" && typeof parsed.access === "string" && parsed.access.trim()) {
    const expires = Number(parsed.expires);
    if (Number.isFinite(expires) && expires > 0 && expires <= now) return null;
    return { token: parsed.access.trim(), orgID };
  }
  if (parsed?.type === "key" && typeof parsed.key === "string" && parsed.key.trim()) {
    return { token: parsed.key.trim(), orgID };
  }
  return null;
}

function readAuthFileCredentials() {
  const credentials = [];
  for (const authPath of opencodeAuthPaths()) {
    try {
      const auth = JSON.parse(readFileSync(authPath, "utf8"));
      for (const entry of [auth?.["opencode-go"], auth?.opencode]) {
        const token = entry?.key || entry?.access;
        if (typeof token === "string" && token.trim()) {
          credentials.push({ token: token.trim(), orgID: null });
        }
      }
      if (typeof auth?.apiKey === "string" && auth.apiKey.trim()) {
        credentials.push({ token: auth.apiKey.trim(), orgID: null });
      }
    } catch {
      // Optional local auth file; continue checking remaining paths.
    }
  }
  return credentials;
}

function collectCredentials(dbCredentials = []) {
  const candidates = [...dbCredentials];
  const envKey = process.env.OPENCODE_GO_API_KEY || process.env.OPENCODE_API_KEY || OPENCODE_GO_API_KEY;
  if (typeof envKey === "string" && envKey.trim()) {
    candidates.push({ token: envKey.trim(), orgID: null });
  }
  candidates.push(...readAuthFileCredentials());

  const seen = new Set();
  return candidates.filter((cred) => {
    if (!cred?.token) return false;
    const key = `${cred.token}|${cred.orgID || ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function parseUsedPercent(entry) {
  for (const field of ["percent", "usagePercent", "usedPercent"]) {
    const value = Number(entry?.[field]);
    if (Number.isFinite(value)) return Math.max(0, Math.min(100, value));
  }
  const used = Number(entry?.usageDollars ?? entry?.used);
  const limit = Number(entry?.limitDollars ?? entry?.limit);
  if (Number.isFinite(used) && Number.isFinite(limit) && limit > 0) {
    return Math.max(0, Math.min(100, (100 * used) / limit));
  }
  return null;
}

function parseResetsAt(entry, now) {
  const resetInSec = Number(entry?.resetInSec ?? entry?.reset_in_sec);
  if (Number.isFinite(resetInSec) && resetInSec >= 0) {
    return new Date(now + resetInSec * 1000).toISOString();
  }
  const raw = entry?.resetsAt ?? entry?.resetAt ?? entry?.resets_at;
  if (typeof raw === "string" && raw) {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) return new Date(parsed).toISOString();
  }
  const epoch = Number(raw);
  if (Number.isFinite(epoch) && epoch > 0) {
    const ms = epoch > 1e12 ? epoch : epoch * 1000;
    return new Date(ms).toISOString();
  }
  return null;
}

function parseOpencodeGoUsage(payload, now = Date.now()) {
  if (!payload || typeof payload !== "object") return [];
  const root =
    (payload.usage && typeof payload.usage === "object" && payload.usage) ||
    (payload.data && typeof payload.data === "object" && payload.data) ||
    payload;
  const windows = [];
  for (const def of GO_WINDOW_DEFS) {
    const entry = def.keys.map((key) => root[key]).find((value) => value && typeof value === "object");
    if (!entry) continue;
    const usedPercent = parseUsedPercent(entry);
    if (usedPercent === null) continue;
    windows.push({
      name: def.name,
      usedPercent,
      durationMinutes: def.durationMinutes,
      resetsAt: parseResetsAt(entry, now),
    });
  }
  return windows;
}

async function fetchOpencodeGoWindows(credentials) {
  let lastError = null;
  for (const cred of credentials) {
    const headers = {
      Authorization: `Bearer ${cred.token}`,
      Accept: "application/json",
      ...(cred.orgID ? { "x-opencode-org-id": cred.orgID } : {}),
    };
    const response = await fetch(OPENCODE_GO_USAGE_URL, {
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (response.status === 401 || response.status === 403) {
      lastError = new Error("OpenCode Go credential was rejected. Sign in again or update OPENCODE_GO_API_KEY.");
      continue;
    }
    if (!response.ok) throw new Error(`OpenCode Go usage request failed (${response.status}).`);
    const contentType = response.headers.get("content-type") || "";
    if (contentType && !contentType.includes("json")) {
      throw new Error("OpenCode Go usage endpoint did not return JSON.");
    }
    return parseOpencodeGoUsage(await response.json());
  }
  if (lastError) throw lastError;
  return [];
}

async function load() {
  const path = opencodeDbPath();
  const hasDb = existsSync(path);

  let rows = null;
  let dbCredentials = [];
  if (hasDb) {
    try {
      const dbData = readLocalDbData(path);
      rows = dbData.rows;
      dbCredentials = dbData.credentials;
    } catch (error) {
      const fallbackCreds = collectCredentials();
      if (fallbackCreds.length === 0) {
        if (error.code === "ERR_UNKNOWN_BUILTIN_MODULE") throw new Error("This build cannot read OpenCode's database (node:sqlite unavailable).");
        throw new Error(`Could not read OpenCode usage: ${error.message}`);
      }
    }
  }

  const credentials = collectCredentials(dbCredentials);
  if (!hasDb && credentials.length === 0) {
    throw notDetectedError("OpenCode was not detected. Run opencode once or set OPENCODE_GO_API_KEY.");
  }

  let windows = [];
  let goError = null;
  if (credentials.length > 0) {
    try {
      windows = await fetchOpencodeGoWindows(credentials);
    } catch (error) {
      goError = error;
      if (!rows) throw error;
    }
  }

  let tokenUsage = null;
  let creditSummary = null;
  if (rows) {
    const today = localDateKey();
    const weekAgo = localDateKey(new Date(Date.now() - 6 * 86_400_000));
    const sum = (filter, key) => rows.filter(filter).reduce((total, row) => total + Number(row[key] || 0), 0);
    const weekTokens = sum((row) => row.day >= weekAgo, "tokens");
    const weekCost = sum((row) => row.day >= weekAgo, "cost");
    tokenUsage = {
      source: "local OpenCode sessions",
      day: today,
      dayTokens: sum((row) => row.day === today, "tokens"),
      lifetimeTokens: sum(() => true, "tokens"),
      peakDailyTokens: rows.reduce((peak, row) => Math.max(peak, Number(row.tokens || 0)), 0),
    };
    creditSummary = `Last 7 days: ${weekTokens.toLocaleString()} tokens${weekCost > 0 ? ` · ${dollars(weekCost)}` : ""} (cache excluded)`;
  }

  return {
    provider: "opencode",
    label: "OpenCode",
    connected: true,
    plan: windows.length > 0 ? "OpenCode Go" : "Local usage",
    windows,
    ...(tokenUsage ? { tokenUsage } : {}),
    ...(creditSummary ? { creditSummary } : {}),
    ...(goError && windows.length === 0 ? { note: goError.message } : {}),
    updatedAt: new Date().toISOString(),
  };
}

module.exports = {
  provider: "opencode",
  label: "OpenCode",
  usagePageUrl: OPENCODE_USAGE_PAGE_URL,
  load,
  parseOpencodeGoUsage,
  parseStoredCredential,
};
