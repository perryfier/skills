import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function expandTilde(value, home = os.homedir()) {
  if (value === "~") return home;
  if (value.startsWith("~/")) return path.join(home, value.slice(2));
  return value;
}

export function resolveT3Home({ home = os.homedir(), env = process.env, t3Home } = {}) {
  const configured = t3Home ?? env.T3CODE_HOME;
  return expandTilde(configured?.trim() || path.join(home, ".t3"), home);
}

export function settingsFile(t3Home) {
  return path.join(t3Home, "userdata/settings.json");
}

export function readProviderInstances(t3Home) {
  try {
    return JSON.parse(readFileSync(settingsFile(t3Home), "utf8"))?.providerInstances ?? {};
  } catch {
    return {};
  }
}

export function profileFolder(t3Home, provider, instanceId) {
  if (!instanceId) return path.join(t3Home, "userdata/providers", provider);
  return path.join(t3Home, "userdata/providers", provider, instanceId);
}

export function codexAuthHome({ home, t3Home, instanceId, instance }) {
  const explicit = [
    instance.environment?.find((entry) => entry.name === "CODEX_HOME")?.value,
    instance.config?.shadowHomePath,
  ].find((value) => typeof value === "string" && value.trim());
  if (explicit) return path.resolve(expandTilde(explicit.trim(), home));
  if (instanceId !== "codex") return path.join(profileFolder(t3Home, "codex", instanceId), "shadow");
  const shared = instance.config?.homePath;
  return typeof shared === "string" && shared.trim()
    ? path.resolve(expandTilde(shared.trim(), home))
    : path.join(home, ".codex");
}

export function antigravityProfileFolder(t3Home, instanceId) {
  const instanceHash = createHash("sha256").update(instanceId).digest("hex");
  return profileFolder(t3Home, "antigravity", instanceHash);
}

export function usageCacheFile(t3Home, instanceId) {
  return path.join(t3Home, "caches", `${instanceId}.json`);
}

export function copilotInstance(instanceId, instance) {
  return instance?.driver === "githubCopilot"
    || (instance?.driver === "acpRegistry"
      && `${instanceId} ${instance.displayName ?? ""} ${instance.config?.agentId ?? ""}`.toLowerCase().includes("copilot"));
}

if (import.meta.main ?? (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))) {
  const usage = () => {
    console.error("Usage: node t3-home.mjs <t3-home | settings | profile <provider> [instanceId] | usage-cache <instanceId>>");
    process.exitCode = 2;
  };
  const home = os.homedir();
  const t3Home = resolveT3Home({ home, env: process.env });
  const [command, ...args] = process.argv.slice(2);
  if (command === "t3-home") console.log(t3Home);
  else if (command === "settings") console.log(settingsFile(t3Home));
  else if (command === "profile") {
    const [provider, instanceId] = args;
    if (!provider || (provider === "antigravity" && !instanceId)) usage();
    else {
      const folder = provider === "antigravity"
        ? antigravityProfileFolder(t3Home, instanceId)
        : profileFolder(t3Home, provider, instanceId);
      console.log(folder);
    }
  } else if (command === "usage-cache") {
    if (!args[0]) usage();
    else console.log(usageCacheFile(t3Home, args[0]));
  } else usage();
}
