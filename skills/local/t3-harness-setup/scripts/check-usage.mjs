#!/usr/bin/env node
import { execFileSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const readJson = (file) => { try { return JSON.parse(readFileSync(file, "utf8")); } catch { return undefined; } };
const round = (n) => Math.round(n * 10) / 10;
const safeLabel = (value) => String(value).replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[redacted-email]");
const copilotProfile = (id, instance) => instance.driver === "githubCopilot" || (instance.driver === "acpRegistry" && `${id} ${instance.displayName ?? ""} ${instance.config?.agentId ?? ""}`.toLowerCase().includes("copilot"));
const envFor = (instance) => Object.assign({}, process.env, ...((instance.environment ?? []).filter((v) => v.name && typeof v.value === "string").map((v) => ({ [v.name]: v.value }))));

// A reading taken before its window reset says nothing about the window now, so drop its numbers.
const STALE = "reset passed; refresh needed";
function markStale(window, now) {
  const reset = Date.parse(window.resetsAt ?? "");
  if (Number.isNaN(reset) || reset > now().getTime()) return window;
  const { used, remaining, usedPercent, remainingPercent, ...rest } = window;
  return { ...rest, stale: true, unavailable: STALE };
}
function cachedWindows(limits) {
  return (limits?.windows ?? []).map((w) => ({ id: safeLabel(w.id), ...(w.kind ? { kind: w.kind } : {}), ...(w.label ? { label: safeLabel(w.label) } : {}), usedPercent: Number(w.usedPercent), remainingPercent: round(100 - Number(w.usedPercent)), ...(w.resetsAt ? { resetsAt: w.resetsAt } : {}), ...(w.windowDurationMins ? { windowDurationMins: w.windowDurationMins } : {}) }));
}
function claudeFallback(home, instance, now) {
  const dir = instance.environment?.find((e) => e.name === "CLAUDE_CONFIG_DIR")?.value ?? path.join(home, ".claude");
  const cached = readJson(path.join(dir, ".claude.json"))?.cachedUsageUtilization;
  if (!cached?.utilization) return { source: "claude.json", checkedAt: null, windows: [], unavailable: "no cached usage data" };
  const windows = [];
  for (const [id, windowDurationMins] of [["five_hour", 300], ["seven_day", 10080], ["seven_day_opus", 10080], ["seven_day_sonnet", 10080]]) {
    const w = cached.utilization[id];
    if (typeof w?.utilization !== "number") continue;
    const usedPercent = Number(w.utilization_precise ?? w.utilization);
    windows.push({ id, usedPercent, remainingPercent: round(100 - usedPercent), resetsAt: w.resets_at, windowDurationMins });
  }
  return { source: "claude.json", checkedAt: cached.fetchedAtMs ? new Date(cached.fetchedAtMs).toISOString() : now().toISOString(), windows };
}
function copilotUsage(execFile, now) {
  try {
    const data = JSON.parse(execFile("gh", ["api", "/copilot_internal/user"], { encoding: "utf8", timeout: 30000, stdio: ["ignore", "pipe", "pipe"] }));
    const windows = Object.entries(data.quota_snapshots ?? {}).flatMap(([id, q]) => {
      if (!q || q.unlimited) return [];
      if (Number(q.entitlement) === 0 || (q.has_quota === false && Number(q.credits_used) === 0)) return [{ id: safeLabel(id), notIncluded: true }];
      if (typeof q.percent_remaining !== "number") return [];
      return [{ id: safeLabel(id), kind: "monthly", used: Number(q.credits_used), limit: Number(q.entitlement), remaining: Number(q.remaining), usedPercent: round(100 - q.percent_remaining), remainingPercent: round(q.percent_remaining), ...(data.quota_reset_date_utc ? { resetsAt: data.quota_reset_date_utc } : {}) }];
    });
    return { source: "gh api copilot_internal/user", checkedAt: now().toISOString(), plan: data.access_type_sku ?? data.sku ?? data.copilot_plan, windows };
  } catch { return { source: "gh api copilot_internal/user", checkedAt: null, windows: [], unavailable: "GitHub Copilot usage unavailable" }; }
}
function rpc(child, id, method, timeoutMs) {
  return new Promise((resolve, reject) => {
    let buffer = "";
    const finish = (error, result) => {
      clearTimeout(timer);
      child.stdout.off("data", onData);
      child.off("error", onError);
      child.off("close", onClose);
      if (error) reject(error); else resolve(result);
    };
    const onData = (chunk) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split(/\r?\n/); buffer = lines.pop() ?? "";
      for (const line of lines) { let msg; try { msg = JSON.parse(line); } catch { continue; } if (msg.id === id) { msg.error ? finish(new Error("ACP request failed")) : finish(undefined, msg.result); return; } }
    };
    const onError = () => finish(new Error("ACP process unavailable"));
    const onClose = () => finish(new Error("ACP process closed"));
    const timer = setTimeout(() => finish(new Error("ACP request timeout")), timeoutMs);
    child.stdout.on("data", onData);
    child.on("error", onError);
    child.on("close", onClose);
    const params = method === "initialize" ? { protocolVersion: 1, clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false }, clientInfo: { name: "usage-check", version: "1" } } : {};
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
  });
}
async function kiroUsage(instance, now) {
  const child = spawn(instance.config?.binaryPath || "kiro-cli", ["acp", "--agent-engine=v3", "--auth-method=cli"], { env: envFor(instance), stdio: ["pipe", "pipe", "ignore"] });
  try {
    await rpc(child, 1, "initialize", 10000);
    const reply = await rpc(child, 2, "_kiro/account/getUsage", 10000);
    const data = reply?.data ?? reply;
    const windows = (data?.usageBreakdowns ?? []).filter((w) => w && w.hasLimit !== false && Number.isFinite(Number(w.limit))).map((w) => {
      const used = Number(w.used), limit = Number(w.limit), usedPercent = Number.isFinite(Number(w.percentage)) ? Number(w.percentage) : (limit ? round(used / limit * 100) : 0);
      return { id: safeLabel(w.resourceType ?? w.displayName ?? "usage"), ...(w.displayName ? { label: safeLabel(w.displayName) } : {}), used, limit, remaining: limit - used, usedPercent, remainingPercent: round(100 - usedPercent), ...(data.billingCycleReset ? { resetsAt: data.billingCycleReset } : {}) };
    });
    return { source: "kiro ACP getUsage", checkedAt: now().toISOString(), windows };
  } catch { return { source: "kiro ACP getUsage", checkedAt: null, windows: [], unavailable: "Kiro usage unavailable" }; }
  finally {
    child.kill("SIGTERM");
    if (child.exitCode === null && child.signalCode === null) {
      let timeout;
      await Promise.race([new Promise((resolve) => child.once("close", resolve)), new Promise((resolve) => { timeout = setTimeout(resolve, 20000); })]);
      clearTimeout(timeout);
    }
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
  }
}
async function codexLive(home, instance, fetchImpl, now) {
  const dir = instance.environment?.find((e) => e.name === "CODEX_HOME")?.value || instance.config?.shadowHomePath || instance.config?.homePath || path.join(home, ".codex");
  const token = readJson(path.join(dir, "auth.json"))?.tokens?.access_token;
  if (!token) return { source: "Codex live usage", checkedAt: null, windows: [], unavailable: "Codex live usage unavailable: no access token" };
  try {
    const response = await fetchImpl("https://chatgpt.com/backend-api/wham/usage", { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("usage request failed");
    const data = await response.json();
    const windows = [];
    for (const [group, limits] of Object.entries({ rate_limit: data.rate_limit, code_review_rate_limit: data.code_review_rate_limit })) {
      if (!limits) continue;
      const candidates = [limits.primary_window, limits.secondary_window].filter(Boolean);
      for (const [index, window] of candidates.entries()) {
        const usedPercent = Number(window.used_percent ?? limits.used_percent ?? 0);
        const reset = window.reset_at ?? window.resets_at ?? limits.reset_at;
        windows.push({ id: candidates.length > 1 ? `${group}_${index ? "secondary" : "primary"}` : group, usedPercent, remainingPercent: round(100 - usedPercent), ...(reset ? { resetsAt: new Date(Number(reset) * 1000).toISOString() } : {}), ...(window.limit_window_seconds ? { windowDurationMins: Math.round(window.limit_window_seconds / 60) } : {}) });
      }
      if (!candidates.length && typeof limits.used_percent === "number") windows.push({ id: group, usedPercent: limits.used_percent, remainingPercent: round(100 - limits.used_percent), ...(limits.reset_at ? { resetsAt: new Date(Number(limits.reset_at) * 1000).toISOString() } : {}) });
    }
    return { source: "Codex live usage", checkedAt: now().toISOString(), windows };
  } catch { return { source: "Codex live usage", checkedAt: null, windows: [], unavailable: "Codex live usage unavailable" }; }
}
export async function piLive(home, fetchImpl = fetch, now = () => new Date()) {
  const key = readJson(path.join(home, ".pi/agent/auth.json"))?.openrouter?.key ?? process.env.OPENROUTER_API_KEY;
  if (!key) return { source: "OpenRouter credits", checkedAt: null, windows: [], unavailable: "OpenRouter credits unavailable: no configured key" };
  const headers = { Authorization: `Bearer ${key}` };
  let freeDaily;
  try {
    const response = await fetchImpl("https://openrouter.ai/api/v1/key", { headers, signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("key request failed");
    const quota = (await response.json()).data?.free_model_daily_requests;
    if (!quota) throw new Error("daily quota unavailable");
    const used = Number(quota.used), limit = Number(quota.limit), remaining = Number(quota.remaining);
    const midnight = new Date(now());
    midnight.setUTCHours(24, 0, 0, 0);
    freeDaily = { id: "free_daily", used, limit, remaining, usedPercent: limit ? round(used / limit * 100) : 0, resetsAt: midnight.toISOString(), rateLimitPerMinute: 20 };
  } catch {
    freeDaily = { id: "free_daily", unavailable: "OpenRouter free model daily limit unavailable", rateLimitPerMinute: 20 };
  }
  try {
    const response = await fetchImpl("https://openrouter.ai/api/v1/credits", { headers, signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("credits request failed");
    const data = (await response.json()).data, used = Number(data.total_usage), limit = Number(data.total_credits), remaining = limit - used;
    return { source: "OpenRouter credits", checkedAt: now().toISOString(), windows: [{ id: "openrouter_credits", used, limit, remaining, ...(limit ? { usedPercent: round(used / limit * 100), remainingPercent: round(remaining / limit * 100) } : {}) }, freeDaily] };
  } catch {
    // Keep the free daily cap even without credits: it is the limit that usually binds.
    return { source: "OpenRouter credits", checkedAt: freeDaily.unavailable ? null : now().toISOString(), windows: freeDaily.unavailable ? [] : [freeDaily], unavailable: "OpenRouter credits unavailable" };
  }
}

export async function collectUsage({ home = os.homedir(), t3Home: configuredT3Home, now = () => new Date(), live = false, fetchImpl = fetch, execFile = execFileSync } = {}) {
  const t3Root = configuredT3Home ?? process.env.T3CODE_HOME ?? path.join(home, ".t3");
  const t3Home = t3Root.startsWith("~") ? path.join(home, t3Root.slice(1)) : t3Root;
  const instances = readJson(path.join(t3Home, "userdata/settings.json"))?.providerInstances ?? {}, rows = [];
  for (const [id, instance] of Object.entries(instances)) {
    const driver = instance.driver;
    if (!["claudeAgent", "codex", "antigravity", "kiro", "opencode", "pi", "githubCopilot", "acpRegistry"].includes(driver)) continue;
    const base = { id, profile: safeLabel(instance.displayName ?? id), driver, enabled: instance.enabled !== false };
    if (copilotProfile(id, instance)) { rows.push({ ...base, ...copilotUsage(execFile, now) }); continue; }
    if (driver === "codex" && live) { rows.push({ ...base, ...await codexLive(home, instance, fetchImpl, now) }); continue; }
    // OpenRouter /key and /credits are free metadata calls, so Pi rows are always live.
    if (driver === "pi") { rows.push({ ...base, ...await piLive(home, fetchImpl, now) }); continue; }
    const cache = readJson(path.join(t3Home, "caches", `${id}.json`)), limits = cache?.usageLimits;
    if (limits && (limits.windows?.length || limits.unavailable)) rows.push({ ...base, source: "T3 cache", checkedAt: limits.checkedAt ?? null, windows: cachedWindows(limits), ...(limits.unavailable ? { unavailable: "T3 reports usage unavailable" } : {}) });
    else if (driver === "claudeAgent") rows.push({ ...base, ...claudeFallback(home, instance, now) });
    else if (driver === "kiro") rows.push({ ...base, ...await kiroUsage(instance, now) });
    else rows.push({ ...base, source: "unavailable", checkedAt: cache?.checkedAt ?? null, windows: [], unavailable: `no quota source for ${driver}` });
  }
  return rows.map((row) => ({ ...row, windows: row.windows.map((w) => markStale(w, now)) }));
}
export function formatTable(rows) {
  const lines = [["Instance ID", "Profile", "Provider", "Quota", "Remaining", "Reset", "Source"]];
  for (const row of rows) if (!row.windows.length) lines.push([row.id, row.profile, row.driver, "unavailable", row.unavailable ?? "", "", row.source]); else for (const w of row.windows) lines.push([row.id, row.profile, row.driver, w.label ?? w.id, w.notIncluded ? "not included" : w.stale ? "refresh needed" : w.unavailable ? "unavailable" : w.remaining !== undefined ? String(w.remaining) : `${w.remainingPercent}%`, w.resetsAt ?? "", row.source]);
  const widths = lines[0].map((_, col) => Math.max(...lines.map((line) => String(line[col] ?? "").length)));
  return lines.map((line) => line.map((cell, col) => String(cell ?? "").padEnd(widths[col])).join("  ").trimEnd()).join("\n");
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rows = await collectUsage({ live: process.argv.includes("--live") });
  if (process.argv.includes("--json")) for (const row of rows) console.log(JSON.stringify(row)); else console.log(formatTable(rows));
}
