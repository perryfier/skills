import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { collectAccounts } from "./check-accounts.mjs";
import { collectUsage, formatTable } from "./check-usage.mjs";

test("live Codex usage and account audit resolve distinct implicit profile homes", async () => {
  const f = fixture();
  try {
    const t3Home = path.join(f.home, "custom-t3");
    f.put("custom-t3/userdata/settings.json", { providerInstances: {
      codex: { driver: "codex" },
      "codex-sls": { driver: "codex", config: { homePath: "~/shared", shadowHomePath: "  " } },
      explicit: { driver: "codex", config: { shadowHomePath: "~/explicit" } },
      env: { driver: "codex", environment: [{ name: "CODEX_HOME", value: "~/env" }], config: { shadowHomePath: "~/explicit" } },
      missing: { driver: "codex" },
    } });
    for (const [dir, id] of [[".codex", "main"], ["custom-t3/userdata/providers/codex/codex-sls/shadow", "sls"], ["explicit", "explicit"], ["env", "env"]]) {
      f.put(`${dir}/auth.json`, { tokens: { access_token: id, account_id: id } });
    }
    const calls = [];
    const rows = await collectUsage({ home: f.home, t3Home, live: true, fetchImpl: async (_url, opts) => {
      calls.push(opts.headers.Authorization);
      return { ok: true, json: async () => ({ rate_limit: { primary_window: { used_percent: 12, limit_window_seconds: 18000 }, secondary_window: { used_percent: 34, limit_window_seconds: 604800 } } }) };
    } });
    assert.deepEqual(calls, ["Bearer main", "Bearer sls", "Bearer explicit", "Bearer env"]);
    assert.deepEqual(rows.find((row) => row.id === "codex-sls").windows.map((w) => w.usedPercent), [12, 34]);
    assert.match(rows.find((row) => row.id === "missing").unavailable, /no access token/);
    const accounts = await collectAccounts({ home: f.home, t3Home });
    assert.equal(new Set(accounts.accounts.filter((a) => a.accountHash).map((a) => a.accountHash)).size, 4);
    assert.equal(accounts.accounts.find((a) => a.profile === "missing").accountHash, null);
    assert.deepEqual(accounts.duplicates, []);
  } finally { f.cleanup(); }
});

function fixture() {
  const home = mkdtempSync(path.join(os.tmpdir(), "usage-fixture-"));
  const put = (relative, value) => { const file = path.join(home, relative); mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(value)); };
  return { home, put, cleanup: () => rmSync(home, { recursive: true, force: true }) };
}

test("reads cache, Claude fallback, and Copilot usage", async () => {
  const f = fixture();
  try {
    f.put(".t3/userdata/settings.json", { providerInstances: {
      claude: { driver: "claudeAgent", displayName: "Claude fixture", environment: [{ name: "CLAUDE_CONFIG_DIR", value: path.join(f.home, "claude") }] },
      antigravity: { driver: "antigravity" }, copilot: { driver: "acpRegistry", config: { agentId: "github-copilot" } }, opencode: { driver: "opencode" },
    } });
    f.put("claude/.claude.json", { cachedUsageUtilization: { utilization: { five_hour: { utilization: 27.5, utilization_precise: 27.55 } } } });
    f.put(".t3/caches/antigravity.json", { usageLimits: { windows: [{ id: "weekly", usedPercent: 70 }] } });
    f.put(".t3/caches/opencode.json", { usageLimits: { windows: [], unavailable: { reason: "no quota" } } });
    const rows = await collectUsage({ home: f.home, t3Home: path.join(f.home, ".t3"), execFile: () => JSON.stringify({ quota_snapshots: { chat: { percent_remaining: 40 } }, email: "private" }) });
    assert.equal(rows.length, 4);
    assert.equal(rows[0].id, "claude");
    assert.equal(rows.every((row) => typeof row.id === "string"), true);
    assert.match(formatTable(rows), /claude\s+Claude fixture/);
    assert.equal(rows[0].windows[0].remainingPercent, 72.5);
    assert.equal(rows[1].windows[0].remainingPercent, 30);
    assert.equal(rows[2].windows[0].remainingPercent, 40);
    assert.equal(rows[3].unavailable, "T3 reports usage unavailable");
    assert.equal(JSON.stringify(rows).includes("private"), false);
  } finally { f.cleanup(); }
});

test("reports Copilot quota snapshots with no entitlement as not included", async () => {
  const f = fixture();
  try {
    f.put(".t3/userdata/settings.json", { providerInstances: { copilot: { driver: "githubCopilot" } } });
    const rows = await collectUsage({ home: f.home, t3Home: path.join(f.home, ".t3"), execFile: () => JSON.stringify({ access_type_sku: "free_limited_copilot", copilot_plan: "individual", quota_snapshots: { premium_interactions: { entitlement: 0, credits_used: 0, remaining: 0, percent_remaining: 0, has_quota: false } } }) });
    assert.equal(rows[0].plan, "free_limited_copilot");
    assert.deepEqual(rows[0].windows[0], { id: "premium_interactions", notIncluded: true });
    assert.match(formatTable(rows), /premium_interactions\s+not included/);
    assert.doesNotMatch(formatTable(rows), /100%/);
  } finally { f.cleanup(); }
});

test("reports included Copilot quota counts and percentages", async () => {
  const f = fixture();
  try {
    f.put(".t3/userdata/settings.json", { providerInstances: { copilot: { driver: "githubCopilot" } } });
    const rows = await collectUsage({ home: f.home, t3Home: path.join(f.home, ".t3"), execFile: () => JSON.stringify({ copilot_plan: "individual", quota_snapshots: { chat: { entitlement: 200, credits_used: 114, remaining: 85, percent_remaining: 42.5, has_quota: true } } }) });
    assert.equal(rows[0].plan, "individual");
    assert.deepEqual(rows[0].windows[0], { id: "chat", kind: "monthly", used: 114, limit: 200, remaining: 85, usedPercent: 57.5, remainingPercent: 42.5 });
  } finally { f.cleanup(); }
});

test("reports OpenRouter free model daily quota and next UTC midnight", async () => {
  const f = fixture();
  try {
    f.put(".t3/userdata/settings.json", { providerInstances: { pi: { driver: "pi" } } });
    f.put(".pi/agent/auth.json", { openrouter: { key: "router-fixture-key" } });
    const rows = await collectUsage({ home: f.home, t3Home: path.join(f.home, ".t3"), now: () => new Date("2030-02-03T18:45:00.000Z"), fetchImpl: async (url) => ({ ok: true, json: async () => url.endsWith("/key") ? { data: { free_model_daily_requests: { used: 63, limit: 50, remaining: 0 } } } : { data: { total_credits: 10, total_usage: 4 } } }) });
    assert.deepEqual(rows[0].windows[1], { id: "free_daily", used: 63, limit: 50, remaining: 0, usedPercent: 126, resetsAt: "2030-02-04T00:00:00.000Z", rateLimitPerMinute: 20 });
  } finally { f.cleanup(); }
});

test("keeps the OpenRouter free daily window when credits fail", async () => {
  const f = fixture();
  try {
    f.put(".t3/userdata/settings.json", { providerInstances: { pi: { driver: "pi" } } });
    f.put(".pi/agent/auth.json", { openrouter: { key: "router-fixture-key" } });
    const rows = await collectUsage({ home: f.home, t3Home: path.join(f.home, ".t3"), live: true, now: () => new Date("2030-02-03T18:45:00.000Z"), fetchImpl: async (url) => url.endsWith("/key") ? { ok: true, json: async () => ({ data: { free_model_daily_requests: { used: 10, limit: 50, remaining: 40 } } }) } : { ok: false, json: async () => ({}) } });
    assert.equal(rows[0].windows[0].id, "free_daily");
    assert.equal(rows[0].windows[0].remaining, 40);
    assert.equal(rows[0].unavailable, "OpenRouter credits unavailable");
  } finally { f.cleanup(); }
});

test("live Codex is opt-in, Pi OpenRouter is always live, and credentials never leak", async () => {
  const f = fixture();
  try {
    f.put(".t3/userdata/settings.json", { providerInstances: { codex: { driver: "codex", config: { shadowHomePath: path.join(f.home, "codex") } }, pi: { driver: "pi" } } });
    f.put("codex/auth.json", { tokens: { access_token: "codex-fixture-token" } });
    f.put(".pi/agent/auth.json", { openrouter: { key: "router-fixture-key" } });
    const noLiveUrls = [];
    const noLive = await collectUsage({ home: f.home, t3Home: path.join(f.home, ".t3"), fetchImpl: async (url) => {
      noLiveUrls.push(url);
      return { ok: true, json: async () => url.endsWith("/key") ? { data: { free_model_daily_requests: { used: 50, limit: 50, remaining: 0 } } } : { data: { total_credits: 0, total_usage: 0 } } };
    } });
    assert.equal(noLive[0].source, "unavailable");
    assert.equal(noLiveUrls.every((url) => url.startsWith("https://openrouter.ai/")), true);
    assert.equal(noLive[1].source, "OpenRouter credits");
    assert.equal(noLive[1].windows.find((window) => window.id === "free_daily").remaining, 0);
    const headers = [];
    const live = await collectUsage({ home: f.home, t3Home: path.join(f.home, ".t3"), live: true, fetchImpl: async (url, options) => {
      headers.push(options.headers.Authorization);
      return { ok: true, json: async () => url.includes("chatgpt.com") ? { rate_limit: { used_percent: 25 } } : url.endsWith("/key") ? { data: { free_model_daily_requests: { used: 1, limit: 50, remaining: 49 } } } : { data: { total_credits: 10, total_usage: 4 } } };
    } });
    assert.deepEqual([live[0].windows[0].remainingPercent, live[1].windows[0].remainingPercent], [75, 60]);
    assert.equal(headers.includes("Bearer codex-fixture-token"), true);
    assert.equal(headers.includes("Bearer router-fixture-key"), true);
    assert.equal(JSON.stringify(live).includes("fixture-token"), false);
  } finally { f.cleanup(); }
});

test("reads Kiro usage over ACP without opening a model session", async () => {
  const f = fixture();
  try {
    const binary = path.join(f.home, "kiro-acp-fixture");
    writeFileSync(binary, '#!/usr/bin/env node\nlet buffer = "";\nprocess.stdin.on("data", (chunk) => { buffer += chunk; const lines = buffer.split(/\\r?\\n/); buffer = lines.pop() || ""; for (const line of lines) { const request = JSON.parse(line); const result = request.method === "initialize" ? { protocolVersion: 1 } : { data: { billingCycleReset: "2030-01-01", usageBreakdowns: [{ resourceType: "CREDIT", displayName: "Credits", used: 7, limit: 10, percentage: 70, hasLimit: true }] } }; process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: request.id, result }) + "\\n"); } });\n');
    const { chmodSync } = await import("node:fs");
    chmodSync(binary, 0o700);
    f.put(".t3/userdata/settings.json", { providerInstances: { kiro: { driver: "kiro", config: { binaryPath: binary } } } });
    const [row] = await collectUsage({ home: f.home, t3Home: path.join(f.home, ".t3") });
    assert.equal(row.source, "kiro ACP getUsage");
    assert.equal(row.windows[0].remaining, 3);
    assert.equal(row.windows[0].remainingPercent, 30);
  } finally { f.cleanup(); }
});

test("reports a window whose reset time has passed as stale, not as used", async () => {
  const f = fixture();
  try {
    f.put(".t3/userdata/settings.json", { providerInstances: {
      claude: { driver: "claudeAgent", environment: [{ name: "CLAUDE_CONFIG_DIR", value: path.join(f.home, "claude") }] },
      antigravity: { driver: "antigravity" },
    } });
    f.put("claude/.claude.json", { cachedUsageUtilization: { utilization: {
      five_hour: { utilization: 97, resets_at: "2030-02-03T09:00:00Z" },
      seven_day: { utilization: 40, resets_at: "2030-02-07T09:00:00Z" },
    } } });
    f.put(".t3/caches/antigravity.json", { usageLimits: { windows: [{ id: "weekly", usedPercent: 99, resetsAt: "2030-02-01T00:00:00Z" }] } });
    const rows = await collectUsage({ home: f.home, t3Home: path.join(f.home, ".t3"), now: () => new Date("2030-02-03T12:00:00Z") });
    assert.deepEqual(rows[0].windows[0], { id: "five_hour", resetsAt: "2030-02-03T09:00:00Z", windowDurationMins: 300, stale: true, unavailable: "reset passed; refresh needed" });
    assert.equal(rows[0].windows[1].usedPercent, 40);
    assert.deepEqual(rows[1].windows[0], { id: "weekly", resetsAt: "2030-02-01T00:00:00Z", stale: true, unavailable: "reset passed; refresh needed" });
    assert.match(formatTable(rows), /five_hour\s+refresh needed/);
  } finally { f.cleanup(); }
});
