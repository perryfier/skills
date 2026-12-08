#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const readJson = (file) => {
  try { return JSON.parse(readFileSync(file, "utf8")); } catch { return undefined; }
};
const safeLabel = (value) => String(value).replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[redacted-email]");
const sha = (provider, id) => createHash("sha256").update(`${provider}:${id}`).digest("hex").slice(0, 10);
const configured = (instance, key) => (instance.environment ?? []).find((entry) => entry.name === key)?.value;
const copilot = (name, instance) => instance.driver === "githubCopilot" || (instance.driver === "acpRegistry" && `${name} ${instance.displayName ?? ""} ${instance.config?.agentId ?? ""}`.toLowerCase().includes("copilot"));

function claudeId(home, instance) {
  const dir = configured(instance, "CLAUDE_CONFIG_DIR") ?? path.join(home, ".claude");
  const data = readJson(path.join(dir, ".claude.json"));
  return data?.oauthAccount?.accountUuid ?? data?.cachedUsageUtilization?.accountUuid;
}

function codexId(home, instance) {
  const dir = configured(instance, "CODEX_HOME") || instance.config?.shadowHomePath || instance.config?.homePath || path.join(home, ".codex");
  const data = readJson(path.join(dir, "auth.json"));
  return data?.tokens?.account_id ?? data?.account_id;
}

function antigravityId(t3Home, name) {
  const cache = readJson(path.join(t3Home, "caches", `${name}.json`));
  for (const value of [cache?.auth?.accountId, cache?.auth?.userId, cache?.auth?.subjectId]) if (typeof value === "string" && value) return value;
  const instanceHash = createHash("sha256").update(name).digest("hex");
  const tokenFile = path.join(t3Home, "userdata", "providers", "antigravity", instanceHash, "antigravity-acp", "antigravity-oauth-token");
  const tokenData = readJson(tokenFile);
  const idToken = tokenData?.id_token;
  if (typeof idToken !== "string") return undefined;
  try {
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8"));
    return payload.sub;
  } catch { return undefined; }
}

function kiroId(t3Home, name) {
  const cache = readJson(path.join(t3Home, "caches", `${name}.json`));
  for (const value of [cache?.auth?.accountId, cache?.auth?.userId, cache?.auth?.profileArn]) if (typeof value === "string" && value) return value;
  return undefined;
}

function copilotId(execFile) {
  try {
    const data = JSON.parse(execFile("gh", ["api", "user"], { encoding: "utf8", timeout: 20000, stdio: ["ignore", "pipe", "pipe"] }));
    return data.id === undefined ? undefined : String(data.id);
  } catch { return undefined; }
}

export async function collectAccounts({ home = os.homedir(), t3Home: configuredT3Home, execFile = execFileSync } = {}) {
  const t3Root = configuredT3Home ?? process.env.T3CODE_HOME ?? path.join(home, ".t3");
  const t3Home = t3Root.startsWith("~") ? path.join(home, t3Root.slice(1)) : t3Root;
  const settings = readJson(path.join(t3Home, "userdata", "settings.json"));
  const accounts = [];
  for (const [name, instance] of Object.entries(settings?.providerInstances ?? {})) {
    const driver = instance.driver;
    let provider = driver;
    let id;
    if (driver === "claudeAgent") { provider = "claude"; id = claudeId(home, instance); }
    else if (driver === "codex") { provider = "codex"; id = codexId(home, instance); }
    else if (driver === "antigravity") { provider = "antigravity"; id = antigravityId(t3Home, name); }
    else if (driver === "kiro") { provider = "kiro"; id = kiroId(t3Home, name); }
    else if (copilot(name, instance)) { provider = "github-copilot"; id = copilotId(execFile); }
    else continue;
    accounts.push({ profile: safeLabel(instance.displayName ?? name), provider, accountHash: typeof id === "string" || typeof id === "number" ? sha(provider, String(id)) : null });
  }
  const seen = new Map();
  for (const account of accounts) {
    if (!account.accountHash) continue;
    const key = `${account.provider}:${account.accountHash}`;
    seen.set(key, [...(seen.get(key) ?? []), account.profile]);
  }
  const duplicates = [...seen].filter(([, profiles]) => profiles.length > 1).map(([key, profiles]) => ({ provider: key.split(":")[0], accountHash: key.split(":")[1], profiles }));
  return { accounts, duplicates };
}

export function formatAccounts(result) {
  const lines = ["Profile  Provider  Account hash"];
  for (const item of result.accounts) lines.push(`${item.profile}  ${item.provider}  ${item.accountHash ?? "unknown"}`);
  lines.push(result.duplicates.length ? "Duplicate accounts: flagged" : "Duplicate accounts: none detected");
  return lines.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await collectAccounts();
  console.log(formatAccounts(result));
  if (result.duplicates.length) process.exitCode = 1;
}
