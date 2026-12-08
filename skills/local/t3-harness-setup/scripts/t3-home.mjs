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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const home = os.homedir();
  const t3Home = resolveT3Home({ home, env: process.env });
  const [command, ...args] = process.argv.slice(2);
  if (command === "t3-home") console.log(t3Home);
  else if (command === "settings") console.log(settingsFile(t3Home));
  else if (command === "profile") {
    const [provider, instanceId] = args;
    const folder = provider === "antigravity"
      ? antigravityProfileFolder(t3Home, instanceId)
      : profileFolder(t3Home, provider, instanceId);
    console.log(folder);
  } else if (command === "usage-cache") console.log(usageCacheFile(t3Home, args[0]));
  else process.exitCode = 2;
}
