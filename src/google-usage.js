// Parsers for Google's Cloud Code private API, which backs both the Gemini CLI
// and Antigravity. Values arrive as proto3 JSON, so zero-valued fields (for
// example an exhausted remainingFraction) are omitted entirely.

function clampPercent(value) {
  return Math.max(0, Math.min(100, value));
}

function bucketTier(modelId) {
  const id = String(modelId).toLowerCase();
  if (id.startsWith("chat_") || id.startsWith("tab_") || id.startsWith("claude") || id.startsWith("gpt-")) return null;
  if (id.includes("flash-lite")) return "flashLite";
  if (id.includes("flash")) return "flash";
  if (id.includes("pro")) return "pro";
  return "other";
}

const TIER_ORDER = ["pro", "flash", "flashLite", "other"];
const TIER_LABELS = {
  pro: "Pro models",
  flash: "Flash models",
  flashLite: "Flash-Lite models",
  other: "Other models",
};

// Groups per-model quota buckets into Pro/Flash tiers, keeping the most-used
// model of each tier. Buckets reset every 24 hours.
function parseGoogleQuotaBuckets(payload) {
  const buckets = Array.isArray(payload?.buckets) ? payload.buckets : [];
  const tiers = new Map();
  for (const bucket of buckets) {
    if (!bucket || typeof bucket.modelId !== "string" || !bucket.modelId) continue;
    const tier = bucketTier(bucket.modelId);
    if (!tier) continue;
    const fraction = Number(bucket.remainingFraction);
    const remainingFraction = Number.isFinite(fraction) ? Math.max(0, Math.min(1, fraction)) : 0;
    const existing = tiers.get(tier);
    if (!existing || remainingFraction < existing.remainingFraction) {
      tiers.set(tier, {
        remainingFraction,
        resetsAt: typeof bucket.resetTime === "string" ? bucket.resetTime : null,
      });
    }
  }
  const windows = [];
  for (const tier of TIER_ORDER) {
    const entry = tiers.get(tier);
    if (!entry) continue;
    if (tier === "other" && windows.length) continue;
    windows.push({
      name: TIER_LABELS[tier],
      usedPercent: clampPercent((1 - entry.remainingFraction) * 100),
      durationMinutes: 1_440,
      resetsAt: entry.resetsAt,
    });
  }
  return windows;
}

function summaryWindowDurationMinutes(windowCode) {
  const code = String(windowCode || "").toLowerCase();
  if (code === "5h") return 300;
  if (code === "daily" || code === "24h" || code === "1d") return 1_440;
  if (code === "weekly" || code === "7d") return 10_080;
  return null;
}

function summaryWindowSuffix(bucket) {
  const code = String(bucket?.window || "").toLowerCase();
  if (code === "5h") return "5h";
  if (code === "daily" || code === "24h" || code === "1d") return "Daily";
  if (code === "weekly" || code === "7d") return "Weekly";
  return typeof bucket?.displayName === "string" && bucket.displayName ? bucket.displayName : "Limit";
}

function compactSummaryGroupName(groupName) {
  const trimmed = String(groupName || "").trim();
  if (!trimmed) return "";
  if (/^claude\s+and\s+gpt\s+models$/i.test(trimmed)) return "Claude/GPT";
  if (/^gemini\s+models$/i.test(trimmed)) return "Gemini";
  return trimmed.replace(/\s+models$/i, "");
}

// Parses Antigravity's retrieveUserQuotaSummary response (groups + buckets).
function parseGoogleQuotaSummary(payload) {
  const windows = [];
  const groups = Array.isArray(payload?.groups) ? payload.groups : [];
  for (const group of groups) {
    const groupName = compactSummaryGroupName(group?.displayName);
    const buckets = Array.isArray(group?.buckets) ? group.buckets : [];
    for (const bucket of buckets) {
      if (!bucket || bucket.disabled) continue;
      const fraction = Number(bucket.remainingFraction);
      const remainingFraction = Number.isFinite(fraction) ? Math.max(0, Math.min(1, fraction)) : 0;
      const suffix = summaryWindowSuffix(bucket);
      const name = groupName ? `${groupName} · ${suffix}` : suffix;
      windows.push({
        name,
        usedPercent: clampPercent((1 - remainingFraction) * 100),
        durationMinutes: summaryWindowDurationMinutes(bucket.window),
        resetsAt: typeof bucket.resetTime === "string" ? bucket.resetTime : null,
      });
    }
  }
  const topBuckets = Array.isArray(payload?.buckets) ? payload.buckets : [];
  for (const bucket of topBuckets) {
    if (!bucket || bucket.disabled) continue;
    const fraction = Number(bucket.remainingFraction);
    const remainingFraction = Number.isFinite(fraction) ? Math.max(0, Math.min(1, fraction)) : 0;
    windows.push({
      name: summaryWindowSuffix(bucket),
      usedPercent: clampPercent((1 - remainingFraction) * 100),
      durationMinutes: summaryWindowDurationMinutes(bucket.window),
      resetsAt: typeof bucket.resetTime === "string" ? bucket.resetTime : null,
    });
  }
  return windows;
}

// Antigravity's fetchAvailableModels returns a map of models with their own
// quotaInfo. Reset cadence is not reported, so durationMinutes stays null.
function parseAntigravityModels(payload) {
  const models = payload?.models && typeof payload.models === "object" ? payload.models : {};
  const windows = [];
  for (const [modelId, model] of Object.entries(models)) {
    const info = model?.quotaInfo;
    if (!info || typeof info !== "object") continue;
    const fraction = Number(info.remainingFraction);
    const remainingFraction = Number.isFinite(fraction) ? Math.max(0, Math.min(1, fraction)) : 0;
    windows.push({
      name: model.displayName || model.label || modelId,
      usedPercent: clampPercent((1 - remainingFraction) * 100),
      durationMinutes: null,
      resetsAt: typeof info.resetTime === "string" ? info.resetTime : null,
    });
  }
  return windows.sort((a, b) => a.name.localeCompare(b.name));
}

const TIER_ID_LABELS = {
  "free-tier": "Free",
  "legacy-tier": "Legacy",
  "standard-tier": "Standard",
};

function googlePlanLabel(loadCodeAssistResponse) {
  const planType = loadCodeAssistResponse?.planInfo?.planType;
  if (typeof planType === "string" && planType.trim()) {
    const cleaned = planType.replace(/[_-]+/g, " ").trim().toLowerCase();
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }
  const paidName = loadCodeAssistResponse?.paidTier?.name;
  if (typeof paidName === "string" && paidName.trim()) return paidName.trim();
  const tierId = loadCodeAssistResponse?.currentTier?.id;
  if (TIER_ID_LABELS[tierId]) return TIER_ID_LABELS[tierId];
  const tierName = loadCodeAssistResponse?.currentTier?.name;
  return typeof tierName === "string" && tierName ? tierName : null;
}

function googleProjectId(loadCodeAssistResponse) {
  const project = loadCodeAssistResponse?.cloudaicompanionProject;
  if (typeof project === "string" && project.trim()) return project.trim();
  const nested = project?.id ?? project?.projectId;
  return typeof nested === "string" && nested.trim() ? nested.trim() : null;
}

// Extracts public installed-app OAuth client pairs (clientId + clientSecret)
// embedded in the local Antigravity (`agy`) or Gemini CLI executable at runtime,
// keeping OAuth client strings out of this repository (same pattern as Kimi).
// Go binaries concatenate strings without null terminators, so GOCSPX secrets
// must be bounded to their standard 28-character body (35 chars total) to avoid
// swallowing adjacent bytes from the string table.
function extractGoogleOAuthClients(buffer) {
  if (!buffer) return [];
  const text = buffer.toString("latin1");
  const ids = [...new Set(text.match(/[0-9]{10,15}-[a-z0-9]{20,40}\.apps\.googleusercontent\.com/g) || [])];
  const secrets = [...new Set(text.match(/GOCSPX-[A-Za-z0-9_-]{28}/g) || [])];
  const pairs = [];
  const seen = new Set();
  const addPair = (clientId, clientSecret) => {
    const key = `${clientId}\0${clientSecret}`;
    if (seen.has(key)) return;
    seen.add(key);
    pairs.push({ clientId, clientSecret });
  };
  const count = Math.min(ids.length, secrets.length);
  for (let index = 0; index < count; index += 1) {
    addPair(ids[index], secrets[index]);
  }
  for (const clientId of ids) {
    for (const clientSecret of secrets) {
      addPair(clientId, clientSecret);
    }
  }
  return pairs;
}

module.exports = {
  parseGoogleQuotaBuckets,
  parseGoogleQuotaSummary,
  parseAntigravityModels,
  googlePlanLabel,
  googleProjectId,
  extractGoogleOAuthClients,
};
