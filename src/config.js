// Central configuration for Quota Window: every API endpoint, credential
// location, and timing constant lives here so a change only touches one file.
const { homedir } = require("os");
const { join } = require("path");

// --- Timings ---
const REQUEST_TIMEOUT_MS = 15_000;
const QUOTA_CACHE_MS = 3 * 60 * 1000;
const AUTO_REFRESH_INTERVAL_MS = 3 * 60 * 1000;
const UPDATE_CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000;
const PING_TIMEOUT_MS = 90_000;
const PING_SETTLE_DELAY_MS = 1_500;
const PING_PROMPT = "Reply only with: pong";
const AUTO_PING_INTERVALS_MINUTES = [0, 30, 60, 120];

// --- App updates & local settings ---
const RELEASES_API_URL = "https://api.github.com/repos/jeurboy/llm-quota-window/releases/latest";
const RELEASES_PAGE_URL = "https://github.com/jeurboy/llm-quota-window/releases";
const DONATE_URL = "https://www.patreon.com/PornprasithMahasith";
const GITHUB_API_VERSION = "2022-11-28";
const SETTINGS_FILE_NAME = "quota-window-settings.json";

// --- CLI resolution ---
// Directories checked for provider CLIs beyond PATH (Electron apps launched
// from Finder do not inherit the shell PATH).
function cliKnownDirectories() {
  return [
    join(homedir(), ".local", "bin"),
    join(homedir(), ".kimi-code", "bin"),
    "/opt/homebrew/bin",
    "/usr/local/bin",
    process.env.APPDATA && join(process.env.APPDATA, "npm"),
  ].filter(Boolean);
}

// --- Claude ---
const CLAUDE_API_VERSION = "2023-06-01";
const CLAUDE_USAGE_URL = "https://api.anthropic.com/api/oauth/usage";
const CLAUDE_USAGE_PAGE_URL = "https://claude.ai/settings/usage";
const CLAUDE_PING_MODEL = "fable";
const CLAUDE_PROJECTS_ROOT = join(homedir(), ".claude", "projects");

// File fallbacks for older Claude Code versions; macOS prefers the Keychain.
function claudeCredentialPaths() {
  return [
    join(homedir(), ".claude", ".credentials.json"),
    join(homedir(), ".claude", "credentials.json"),
    process.env.APPDATA && join(process.env.APPDATA, "Claude", "credentials.json"),
  ].filter(Boolean);
}

// --- OpenCode (local SQLite usage + optional OpenCode Go quota API) ---
const OPENCODE_GO_API_KEY = process.env.OPENCODE_GO_API_KEY || process.env.OPENCODE_API_KEY || null;
const OPENCODE_GO_USAGE_URL = "https://opencode.ai/zen/go/v1/usage";
const OPENCODE_USAGE_PAGE_URL = "https://opencode.ai";
function opencodeDbPath() {
  const dataHome = process.env.XDG_DATA_HOME || join(homedir(), ".local", "share");
  return process.env.OPENCODE_DB || join(dataHome, "opencode", "opencode.db");
}
function opencodeAuthPaths() {
  const dataHome = process.env.XDG_DATA_HOME || join(homedir(), ".local", "share");
  const configHome = process.env.XDG_CONFIG_HOME || join(homedir(), ".config");
  return [
    join(dataHome, "opencode", "auth.json"),
    join(configHome, "opencode", "auth.json"),
  ];
}

// --- Codex ---
const CODEX_USAGE_PAGE_URL = "https://chatgpt.com/codex/settings/usage";

// --- API provider usage ---
// These optional keys are read only from the process environment. They are
// deliberately not written to Quota Window's local settings file.
const OPENROUTER_MANAGEMENT_KEY = process.env.OPENROUTER_MANAGEMENT_KEY || null;
const OPENROUTER_CREDITS_URL = "https://openrouter.ai/api/v1/credits";
const OPENROUTER_USAGE_PAGE_URL = "https://openrouter.ai/activity";
const OPENAI_ADMIN_KEY = process.env.OPENAI_ADMIN_KEY || null;
const OPENAI_COSTS_URL = "https://api.openai.com/v1/organization/costs";
const OPENAI_API_USAGE_PAGE_URL = "https://platform.openai.com/usage";
const ANTHROPIC_ADMIN_KEY = process.env.ANTHROPIC_ADMIN_KEY || null;
const ANTHROPIC_USAGE_REPORT_URL = "https://api.anthropic.com/v1/organizations/usage_report/messages";
const ANTHROPIC_API_USAGE_PAGE_URL = "https://console.anthropic.com/settings/usage";
const GROQ_API_KEY = process.env.GROQ_API_KEY || null;
const GROQ_MODELS_URL = "https://api.groq.com/openai/v1/models";
const GROQ_USAGE_PAGE_URL = "https://console.groq.com/settings/limits";
const MUSE_API_KEY = process.env.MUSE_API_KEY || null;
const MUSE_MODELS_URL = "https://api.meta.ai/v1/models";
const MUSE_USAGE_PAGE_URL = "https://dev.meta.ai";
const XAI_MANAGEMENT_KEY = process.env.XAI_MANAGEMENT_KEY || null;
const XAI_TEAM_ID = process.env.XAI_TEAM_ID || null;
const XAI_MANAGEMENT_API_URL = "https://management-api.x.ai";
const XAI_API_USAGE_PAGE_URL = "https://console.x.ai/usage";
const GROK_CLI_BILLING_URL = "https://cli-chat-proxy.grok.com/v1/billing?format=credits";
const GROK_USAGE_PAGE_URL = "https://grok.com/?_s=usage";
const ZAI_API_KEY = process.env.ZAI_API_KEY || process.env.GLM_API_KEY || null;
const ZAI_QUOTA_URL = "https://api.z.ai/api/monitor/usage/quota/limit";
const ZAI_SUBSCRIPTION_URL = "https://api.z.ai/api/biz/subscription/list";
const ZAI_USAGE_PAGE_URL = "https://z.ai/manage-apikey/subscription";
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY || null;
const DEEPSEEK_BALANCE_URL = "https://api.deepseek.com/user/balance";
const DEEPSEEK_USAGE_PAGE_URL = "https://platform.deepseek.com/usage";
const MINIMAX_API_KEY = process.env.MINIMAX_API_KEY || null;
const MINIMAX_BALANCE_URL = "https://api.minimax.chat/account/query_balance";
const MINIMAX_TOKEN_PLAN_URL = "https://www.minimax.io/v1/token_plan/remains";
const MINIMAX_USAGE_PAGE_URL = "https://platform.minimax.io/user-center/payment/balance";
const MIMO_API_KEY = process.env.MIMO_API_KEY || null;
const MIMO_TOKEN_PLAN_BASE = "https://token-plan-sgp.xiaomimimo.com";
const MIMO_OPENAI_BASE = "https://api.xiaomimimo.com";
const MIMO_MODELS_URL = `${MIMO_TOKEN_PLAN_BASE}/v1/models`;
const MIMO_USAGE_PAGE_URL = "https://platform.xiaomimimo.com/#/console/plan-manage";
const MIMO_CONSOLE_API_BASE = "https://platform.xiaomimimo.com/api/v1";

function zaiSettingsPaths() {
  return [
    join(homedir(), ".claude", "settings.json"),
    join(homedir(), ".claude", "settings.local.json"),
  ];
}

// The ZCode CLI's own credential store. Its Z.ai OAuth access token is
// accepted by the quota endpoints above, so logging in to ZCode is enough.
function zcodeCredentialsPath() {
  return join(homedir(), ".zcode", "v2", "credentials.json");
}

function grokCredentialsPath() {
  return join(process.env.GROK_HOME || join(homedir(), ".grok"), "auth.json");
}

// --- Kimi ---
// No OAuth client is embedded. Set KIMI_CLIENT_ID (the Kimi Code CLI's public
// client id) to let the app refresh expired tokens itself; otherwise it uses
// the CLI's stored token until the CLI refreshes it.
const KIMI_CLIENT_ID = process.env.KIMI_CLIENT_ID || null;
const KIMI_TOKEN_URL = "https://auth.kimi.com/api/oauth/token";
const KIMI_USAGE_URL = `${(process.env.KIMI_CODE_BASE_URL || "https://api.kimi.com/coding/v1").replace(/\/+$/, "")}/usages`;
const KIMI_USAGE_PAGE_URL = "https://www.kimi.com/code/console";
// Monthly membership quota is only served to kimi.com web sessions, which
// live behind these Connect RPC gateways (same ones www.kimi.com calls).
const KIMI_AUTH_RPC_BASE = "https://auth.kimi.com/api/account.gateway.v1.AuthService";
const KIMI_MEMBERSHIP_STATS_URL = "https://www.kimi.com/apiv2/kimi.gateway.membership.v2.MembershipService/GetSubscriptionStats";
const KIMI_QR_LOGIN_URL = "https://www.kimi.com/wechat/mp/auth";

function kimiCredentialsPath() {
  return join(process.env.KIMI_CODE_HOME || join(homedir(), ".kimi-code"), "credentials", "kimi-code.json");
}

// --- Google (Gemini CLI & Antigravity) ---
// No OAuth client is embedded in the repository. Set GEMINI_OAUTH_CLIENT_ID /
// GEMINI_OAUTH_CLIENT_SECRET (or ANTIGRAVITY_OAUTH_CLIENT_ID /
// ANTIGRAVITY_OAUTH_CLIENT_SECRET) to override, or let the app extract the
// public installed-app OAuth client from the local Antigravity / Gemini CLI
// installation at runtime.
const GEMINI_OAUTH_CLIENT_ID = process.env.GEMINI_OAUTH_CLIENT_ID || null;
const GEMINI_OAUTH_CLIENT_SECRET = process.env.GEMINI_OAUTH_CLIENT_SECRET || null;
const ANTIGRAVITY_OAUTH_CLIENT_ID = process.env.ANTIGRAVITY_OAUTH_CLIENT_ID || null;
const ANTIGRAVITY_OAUTH_CLIENT_SECRET = process.env.ANTIGRAVITY_OAUTH_CLIENT_SECRET || null;
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const CLOUD_CODE_LOAD_URL = "https://cloudcode-pa.googleapis.com/v1internal:loadCodeAssist";
const CLOUD_CODE_QUOTA_SUMMARY_URL = "https://daily-cloudcode-pa.googleapis.com/v1internal:retrieveUserQuotaSummary";
const CLOUD_CODE_QUOTA_URL = "https://cloudcode-pa.googleapis.com/v1internal:retrieveUserQuota";
const CLOUD_CODE_MODELS_URL = "https://cloudcode-pa.googleapis.com/v1internal:fetchAvailableModels";
const GEMINI_USAGE_PAGE_URL = "https://antigravity.google";
const ANTIGRAVITY_USAGE_PAGE_URL = "https://antigravity.google";

function geminiCredentialsPath() {
  return join(homedir(), ".gemini", "oauth_creds.json");
}

function geminiCredentialPaths() {
  return [
    join(homedir(), ".gemini", "oauth_creds.json"),
    join(homedir(), ".gemini", "antigravity-cli", "oauth_creds.json"),
    join(homedir(), ".gemini", "antigravity", "oauth_creds.json"),
    join(homedir(), ".gemini", "oauth_creds.json.bak"),
  ];
}

// --- GitHub Copilot ---
const COPILOT_USAGE_URL = "https://api.github.com/copilot_internal/user";
const COPILOT_USAGE_PAGE_URL = "https://github.com/settings/copilot";
// Editor identity headers the internal endpoint expects.
const COPILOT_API_VERSION = "2025-04-01";
const COPILOT_EDITOR_VERSION = "vscode/1.96.2";
const COPILOT_PLUGIN_VERSION = "copilot-chat/0.26.7";
const COPILOT_USER_AGENT = "GitHubCopilotChat/0.26.7";

function copilotConfigDirectories() {
  return [
    join(homedir(), ".config", "github-copilot"),
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "github-copilot"),
    process.env.APPDATA && join(process.env.APPDATA, "github-copilot"),
  ].filter(Boolean);
}

// --- Cursor ---
const CURSOR_USAGE_SUMMARY_URL = "https://cursor.com/api/usage-summary";
const CURSOR_USAGE_PAGE_URL = "https://cursor.com/dashboard?tab=usage";

// The Cursor editor's VS Code-style global state store, which holds its OAuth
// access token.
function cursorStateDbPath() {
  if (process.platform === "win32") {
    return process.env.APPDATA && join(process.env.APPDATA, "Cursor", "User", "globalStorage", "state.vscdb");
  }
  if (process.platform === "darwin") {
    return join(homedir(), "Library", "Application Support", "Cursor", "User", "globalStorage", "state.vscdb");
  }
  return join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "Cursor", "User", "globalStorage", "state.vscdb");
}

module.exports = {
  REQUEST_TIMEOUT_MS,
  QUOTA_CACHE_MS,
  AUTO_REFRESH_INTERVAL_MS,
  UPDATE_CHECK_INTERVAL_MS,
  PING_TIMEOUT_MS,
  PING_SETTLE_DELAY_MS,
  PING_PROMPT,
  AUTO_PING_INTERVALS_MINUTES,
  RELEASES_API_URL,
  RELEASES_PAGE_URL,
  DONATE_URL,
  GITHUB_API_VERSION,
  SETTINGS_FILE_NAME,
  cliKnownDirectories,
  CLAUDE_API_VERSION,
  CLAUDE_USAGE_URL,
  CLAUDE_USAGE_PAGE_URL,
  CLAUDE_PING_MODEL,
  CLAUDE_PROJECTS_ROOT,
  claudeCredentialPaths,
  CODEX_USAGE_PAGE_URL,
  OPENCODE_GO_API_KEY,
  OPENCODE_GO_USAGE_URL,
  OPENCODE_USAGE_PAGE_URL,
  opencodeDbPath,
  opencodeAuthPaths,
  OPENROUTER_MANAGEMENT_KEY,
  OPENROUTER_CREDITS_URL,
  OPENROUTER_USAGE_PAGE_URL,
  OPENAI_ADMIN_KEY,
  OPENAI_COSTS_URL,
  OPENAI_API_USAGE_PAGE_URL,
  ANTHROPIC_ADMIN_KEY,
  ANTHROPIC_USAGE_REPORT_URL,
  ANTHROPIC_API_USAGE_PAGE_URL,
  GROQ_API_KEY,
  GROQ_MODELS_URL,
  GROQ_USAGE_PAGE_URL,
  MUSE_API_KEY,
  MUSE_MODELS_URL,
  MUSE_USAGE_PAGE_URL,
  XAI_MANAGEMENT_KEY,
  XAI_TEAM_ID,
  XAI_MANAGEMENT_API_URL,
  XAI_API_USAGE_PAGE_URL,
  GROK_CLI_BILLING_URL,
  GROK_USAGE_PAGE_URL,
  grokCredentialsPath,
  ZAI_API_KEY,
  ZAI_QUOTA_URL,
  ZAI_SUBSCRIPTION_URL,
  ZAI_USAGE_PAGE_URL,
  DEEPSEEK_API_KEY,
  DEEPSEEK_BALANCE_URL,
  DEEPSEEK_USAGE_PAGE_URL,
  MINIMAX_API_KEY,
  MINIMAX_BALANCE_URL,
  MINIMAX_TOKEN_PLAN_URL,
  MINIMAX_USAGE_PAGE_URL,
  MIMO_API_KEY,
  MIMO_TOKEN_PLAN_BASE,
  MIMO_OPENAI_BASE,
  MIMO_MODELS_URL,
  MIMO_USAGE_PAGE_URL,
  MIMO_CONSOLE_API_BASE,
  zaiSettingsPaths,
  zcodeCredentialsPath,
  KIMI_CLIENT_ID,
  KIMI_TOKEN_URL,
  KIMI_USAGE_URL,
  KIMI_USAGE_PAGE_URL,
  KIMI_AUTH_RPC_BASE,
  KIMI_MEMBERSHIP_STATS_URL,
  KIMI_QR_LOGIN_URL,
  kimiCredentialsPath,
  CURSOR_USAGE_SUMMARY_URL,
  CURSOR_USAGE_PAGE_URL,
  cursorStateDbPath,
  GEMINI_OAUTH_CLIENT_ID,
  GEMINI_OAUTH_CLIENT_SECRET,
  ANTIGRAVITY_OAUTH_CLIENT_ID,
  ANTIGRAVITY_OAUTH_CLIENT_SECRET,
  GOOGLE_TOKEN_URL,
  CLOUD_CODE_LOAD_URL,
  CLOUD_CODE_QUOTA_SUMMARY_URL,
  CLOUD_CODE_QUOTA_URL,
  CLOUD_CODE_MODELS_URL,
  GEMINI_USAGE_PAGE_URL,
  ANTIGRAVITY_USAGE_PAGE_URL,
  geminiCredentialsPath,
  geminiCredentialPaths,
  COPILOT_USAGE_URL,
  COPILOT_USAGE_PAGE_URL,
  COPILOT_API_VERSION,
  COPILOT_EDITOR_VERSION,
  COPILOT_PLUGIN_VERSION,
  COPILOT_USER_AGENT,
  copilotConfigDirectories,
};
