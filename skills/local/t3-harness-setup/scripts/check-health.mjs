#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { accessSync, constants, existsSync, readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { piLive } from "./check-usage.mjs";
import { probeT3Facts } from "./t3-facts.mjs";
import { antigravityProfileFolder, profileFolder, readProviderInstances, resolveT3Home } from "./t3-home.mjs";

const parseJson = (file) => {
  try { return JSON.parse(readFileSync(file, "utf8")); } catch { return undefined; }
};
const result = (name, status, message, details) => ({ name, status, message, ...(details ? { details } : {}) });
function findCommand(name, env = process.env) {
  for (const entry of (env.PATH ?? "").split(path.delimiter)) {
    if (!entry) continue;
    const candidate = path.join(entry, name);
    try { accessSync(candidate, constants.X_OK); return candidate; } catch {}
  }
  return undefined;
}

function run(command, args, options = {}) {
  return execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 10000, ...options }).trim();
}

function checkT3(home, t3Home, env, exec) {
  const found = findCommand("t3", env);
  const expected = path.join(home, ".local/bin/t3");
  if (!found) return result("t3 command and version", "fail", "t3 is not on PATH");
  let resolved;
  try { resolved = realpathSync(found); } catch { resolved = path.resolve(found); }
  let expectedResolved;
  try { expectedResolved = realpathSync(expected); } catch { expectedResolved = path.resolve(expected); }
  if (resolved !== expectedResolved) return result("t3 command and version", "fail", "t3 does not resolve to ~/.local/bin/t3");

  const stateFile = path.join(t3Home, "runtime/service-state.json");
  const state = parseJson(stateFile);
  if (!state || typeof state.activeVersion !== "string") return result("t3 command and version", "fail", "T3 runtime activeVersion is unavailable");
  let version;
  try { version = exec(found, ["--version"], { env }); } catch { return result("t3 command and version", "fail", "t3 --version failed"); }
  const reportedVersion = version.match(/\bv?([0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?)/)?.[1];
  const matches = reportedVersion === state.activeVersion;
  return result("t3 command and version", matches ? "pass" : "fail", matches ? "t3 resolves to ~/.local/bin/t3 and matches the active runtime" : "t3 version differs from the active runtime");
}

function resolveOpenCodePlugin(plugin, home, configFile) {
  if (typeof plugin !== "string" || !plugin.trim()) return { status: "warn", reason: "plugin entry is not a non-empty string" };
  const value = plugin.trim();
  const local = value.startsWith("file:") ? value.slice(5) : value;
  if (path.isAbsolute(local) || local.startsWith("./") || local.startsWith("../")) {
    const target = path.isAbsolute(local) ? local : path.resolve(path.dirname(configFile), local);
    return existsSync(target) ? { status: "pass" } : { status: "fail", reason: "local plugin path does not exist" };
  }

  const packageName = value.replace(/^npm:/, "").replace(/@(?:latest|[0-9][^/]*)$/, "");
  if (!packageName || packageName.startsWith("@") && packageName.split("/").length < 2) return { status: "warn", reason: "could not identify the npm package" };
  const packageDirs = [
    path.join(home, ".config/opencode/node_modules", packageName),
    path.join(home, ".cache/opencode/node_modules", packageName),
  ];
  for (const dir of packageDirs) if (existsSync(path.join(dir, "package.json"))) return { status: "pass" };

  const cacheRoot = path.join(home, ".cache/opencode/npm");
  if (!existsSync(cacheRoot)) return { status: "fail", reason: "npm plugin package is not installed in the OpenCode cache" };
  const queue = [{ dir: cacheRoot, depth: 0 }];
  while (queue.length) {
    const { dir, depth } = queue.shift();
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const child = path.join(dir, entry.name);
      if (entry.name === "node_modules") {
        const candidate = path.join(child, packageName, "package.json");
        const scoped = packageName.startsWith("@") ? path.join(child, ...packageName.split("/"), "package.json") : candidate;
        if (existsSync(candidate) || existsSync(scoped)) return { status: "pass" };
      }
      if (depth < 5) queue.push({ dir: child, depth: depth + 1 });
    }
  }
  return { status: "fail", reason: "npm plugin package is not installed in the OpenCode cache" };
}

function checkOpenCode(home) {
  const file = path.join(home, ".config/opencode/opencode.json");
  if (!existsSync(file)) return result("OpenCode plugins", "pass", "OpenCode plugin config is absent, so no configured plugins need resolution");
  const config = parseJson(file);
  if (!config) return result("OpenCode plugins", "fail", "OpenCode plugin config is not valid JSON");
  const plugins = config.plugin ?? config.plugins ?? [];
  if (!Array.isArray(plugins)) return result("OpenCode plugins", "warn", "plugin configuration is not an array; resolution could not be checked");
  const unresolved = [];
  const uncertain = [];
  for (const plugin of plugins) {
    const resolved = resolveOpenCodePlugin(plugin, home, file);
    if (resolved.status === "fail") unresolved.push(typeof plugin === "string" ? plugin : "[invalid plugin entry]");
    if (resolved.status === "warn") uncertain.push(resolved.reason);
  }
  if (unresolved.length) return result("OpenCode plugins", "fail", "one or more configured plugins do not resolve", { unresolved });
  if (uncertain.length) return result("OpenCode plugins", "warn", "one or more plugins could not be checked", { reasons: uncertain });
  return result("OpenCode plugins", "pass", `all ${plugins.length} configured plugin${plugins.length === 1 ? " resolves" : "s resolve"}`);
}

function globRegex(pattern) {
  let regex = "^";
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i];
    if (char === "*") regex += pattern[i + 1] === "*" ? (i++, ".*") : "[^/]*";
    else if (char === "?") regex += "[^/]";
    else regex += char.replace(/[|\\{}()[\]^$+?.]/g, "\\$&");
  }
  return new RegExp(`${regex}$`);
}

function modelIdsFrom(value, ids, provider) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) { for (const item of value) modelIdsFrom(item, ids, provider); return; }
  const modelProvider = typeof value.provider === "string" ? value.provider : provider;
  if (typeof value.id === "string") {
    ids.add(value.id);
    if (modelProvider) ids.add(`${modelProvider}/${value.id}`);
  }
  for (const [key, child] of Object.entries(value)) {
    if (key === "providers" && child && typeof child === "object" && !Array.isArray(child)) {
      for (const [id, providerConfig] of Object.entries(child)) modelIdsFrom(providerConfig, ids, id);
    } else if (child && typeof child === "object" && !Array.isArray(child) && Array.isArray(child.models)) {
      modelIdsFrom(child, ids, modelProvider ?? key);
    } else if (key === "models" && Array.isArray(child)) {
      modelIdsFrom(child, ids, modelProvider);
    } else {
      modelIdsFrom(child, ids, modelProvider);
    }
  }
}

function walkJsonFiles(root, depth = 0) {
  if (!existsSync(root) || depth > 5) return [];
  let entries;
  try { entries = readdirSync(root, { withFileTypes: true }); } catch { return []; }
  return entries.flatMap((entry) => {
    const child = path.join(root, entry.name);
    if (entry.isFile() && entry.name.endsWith(".json")) return [child];
    return entry.isDirectory() ? walkJsonFiles(child, depth + 1) : [];
  });
}

function piPackageRoot(env) {
  const command = findCommand("pi", env);
  if (!command) return undefined;
  let current;
  try { current = path.dirname(realpathSync(command)); } catch { current = path.dirname(command); }
  for (let i = 0; i < 8; i++, current = path.dirname(current)) {
    const manifest = parseJson(path.join(current, "package.json"));
    if (manifest?.name?.includes("pi-coding-agent")) return current;
  }
  return undefined;
}

function checkPi(home, env) {
  const agentDir = path.join(home, ".pi/agent");
  const settingsFile = path.join(agentDir, "settings.json");
  const settings = parseJson(settingsFile);
  const patterns = settings?.enabledModels;
  if (!Array.isArray(patterns) || patterns.some((p) => typeof p !== "string")) return result("Pi enabledModels", "warn", "enabledModels is absent or has an unsupported format");
  if (!patterns.length) return result("Pi enabledModels", "pass", "no enabledModels patterns are configured");
  const models = new Set();
  for (const file of [path.join(agentDir, "models.json"), path.join(agentDir, "models-store.json")]) modelIdsFrom(parseJson(file), models);
  const pkg = piPackageRoot(env);
  if (pkg) for (const file of walkJsonFiles(path.join(pkg, "node_modules/@earendil-works/pi-ai/dist/providers/data"))) modelIdsFrom(parseJson(file), models);
  if (!models.size) return result("Pi enabledModels", "warn", "Pi model catalog is unavailable offline; patterns were not checked");
  const invalid = [];
  const noMatches = [];
  for (const pattern of patterns) {
    if (pattern.includes(":free")) invalid.push(pattern);
    if (![...models].some((model) => globRegex(pattern).test(model))) noMatches.push(pattern);
  }
  if (invalid.length || noMatches.length) return result("Pi enabledModels", "fail", "one or more patterns are invalid or match no known model", { invalid, noMatches });
  return result("Pi enabledModels", "pass", `all ${patterns.length} patterns match known Pi models`);
}

function checkCredentialModes(home, t3Home) {
  const paths = new Set([
    path.join(home, ".local/share/opencode/auth.json"),
    path.join(home, "kiro-gateway/credentials.json"),
    path.join(home, ".pi/agent/auth.json"),
    path.join(home, ".codex/auth.json"),
  ]);
  const gitDir = path.join(home, ".config/git");
  try { for (const entry of readdirSync(gitDir)) if (entry.startsWith("credentials-")) paths.add(path.join(gitDir, entry)); } catch {}
  const t3Codex = profileFolder(t3Home, "codex");
  const visit = (dir, depth = 0) => {
    if (depth > 8) return;
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const candidate = path.join(dir, entry.name);
      if (entry.isDirectory()) visit(candidate, depth + 1);
      else if (entry.name === "auth.json") paths.add(candidate);
    }
  };
  visit(t3Codex);

  const originals = [...paths];
  for (const file of originals) {
    const dir = path.dirname(file), base = path.basename(file);
    try { for (const entry of readdirSync(dir)) if (entry.startsWith(`${base}.bak`)) paths.add(path.join(dir, entry)); } catch {}
  }
  const files = [...paths].filter((file) => existsSync(file)).map((file) => ({ path: file, mode: `0${(statSync(file).mode & 0o777).toString(8)}` }));
  const unsafe = files.filter(({ mode }) => mode !== "0600");
  return result("Credential file modes", unsafe.length ? "fail" : "pass", unsafe.length ? `${unsafe.length} credential file${unsafe.length === 1 ? " has" : "s have"} a mode other than 0600` : `all ${files.length} discovered credential files have mode 0600`, { files });
}

const SAFEGUARDS_CHECK = "Safeguards instructions";
const realpathOrUndefined = (file) => { try { return realpathSync(file); } catch { return undefined; } };
const expandHome = (value, home) => value === "~" ? home : value.startsWith("~/") ? path.join(home, value.slice(2)) : value;

// T3 settings are user-edited JSON: keep only string config values so a malformed field reads as unset.
const stringConfig = (config) => Object.fromEntries(Object.entries(config && typeof config === "object" && !Array.isArray(config) ? config : {}).filter(([, value]) => typeof value === "string"));

const truthy = (value) => ["1", "true"].includes(String(value ?? "").trim().toLowerCase());

// Each driver's global instruction files, in the provider's own lookup order. `first` means the
// provider reads only the first file that exists; otherwise it combines every file it finds.
const instructionSources = {
  // Kiro loads every Markdown file in ~/.kiro/steering; AGENTS.md there is always included.
  kiro({ home }) {
    const dir = path.join(home, ".kiro/steering");
    let names = [];
    try { names = readdirSync(dir).filter((name) => name.endsWith(".md")).sort(); } catch {}
    return { first: false, files: names.map((name) => path.join(dir, name)) };
  },
  // Pi reads the first of these context files in PI_CODING_AGENT_DIR, else ~/.pi/agent.
  pi({ env, home }) {
    const dir = env.PI_CODING_AGENT_DIR?.trim() ? path.resolve(expandHome(env.PI_CODING_AGENT_DIR.trim(), home)) : path.join(home, ".pi/agent");
    return { first: true, files: ["AGENTS.override.md", "AGENTS.md", "AGENTS.MD", "CLAUDE.md", "CLAUDE.MD"].map((name) => path.join(dir, name)) };
  },
  // OpenCode reads AGENTS.md in OPENCODE_CONFIG_DIR, else $XDG_CONFIG_HOME/opencode; without it, ~/.claude/CLAUDE.md as plain text. A remote server is not checkable here.
  opencode({ config, env, home }) {
    if (config.serverUrl?.trim()) return undefined;
    const dir = env.OPENCODE_CONFIG_DIR?.trim() || path.join(env.XDG_CONFIG_HOME?.trim() || path.join(home, ".config"), "opencode");
    const claude = truthy(env.OPENCODE_DISABLE_CLAUDE_CODE) || truthy(env.OPENCODE_DISABLE_CLAUDE_CODE_PROMPT) ? [] : [path.join(home, ".claude/CLAUDE.md")];
    return { first: true, files: [path.join(path.resolve(dir), "AGENTS.md"), ...claude] };
  },
  // T3 sets GEMINI_HOME to <state dir>/providers/antigravity/<sha256 of the instance ID>; agy combines AGENTS.md and GEMINI.md there and under config/.
  antigravity({ id, t3Home }) {
    const profile = antigravityProfileFolder(t3Home, id);
    return { first: false, files: ["AGENTS.md", "GEMINI.md", "config/AGENTS.md", "config/GEMINI.md"].map((name) => path.join(profile, name)) };
  },
  // Claude Code reads CLAUDE.md in its config dir: T3's homePath, then CLAUDE_CONFIG_DIR, then ~/.claude. A line `@<path>` imports another file.
  claudeAgent({ config, env, home }) {
    const dir = config.homePath?.trim() ? expandHome(config.homePath.trim(), home) : env.CLAUDE_CONFIG_DIR?.trim() || path.join(home, ".claude");
    return { first: true, imports: true, files: [path.join(path.resolve(dir), "CLAUDE.md")] };
  },
  // Codex 0.174.0 reads AGENTS.override.md before AGENTS.md in CODEX_HOME; T3 sets CODEX_HOME to the shadow home, then homePath.
  codex({ config, env, home }) {
    const dir = config.shadowHomePath?.trim() || config.homePath?.trim() || env.CODEX_HOME?.trim() || path.join(home, ".codex");
    return { first: true, files: ["AGENTS.override.md", "AGENTS.md"].map((name) => path.join(path.resolve(expandHome(dir, home)), name)) };
  },
};

function importsFile(file, target, home) {
  let text;
  try { text = readFileSync(file, "utf8"); } catch { return false; }
  return text.split(/\r?\n/).some((line) => {
    const imported = /^\s*@(\S+)\s*$/.exec(line)?.[1];
    return imported !== undefined && realpathOrUndefined(path.resolve(path.dirname(file), expandHome(imported, home))) === target;
  });
}

function instanceEnvironment(instance, env) {
  const merged = { ...env };
  for (const entry of Array.isArray(instance.environment) ? instance.environment : []) {
    if (typeof entry?.name === "string" && typeof entry.value === "string") merged[entry.name] = entry.value;
  }
  return merged;
}

export function checkSafeguardsInstructions(home, env, safeguardsFile = path.join(home, ".agents/agent-workflow-safeguards.md")) {
  const t3Home = resolveT3Home({ home, env });
  const instances = Object.entries(readProviderInstances(t3Home))
    .filter(([, instance]) => instructionSources[instance?.driver] && instance.enabled !== false)
    .map(([id, instance]) => [id, instructionSources[instance.driver]({ id, config: stringConfig(instance.config), env: instanceEnvironment(instance, env), home, t3Home })])
    .filter(([, source]) => source);
  if (!instances.length) return result(SAFEGUARDS_CHECK, "pass", "no enabled T3 provider instance has a known global instructions path");
  const target = realpathOrUndefined(safeguardsFile);
  if (!target) return result(SAFEGUARDS_CHECK, "fail", "the safeguards file is missing");
  const missing = [];
  for (const [id, { first, files, imports }] of instances) {
    const existing = files.filter((file) => existsSync(file));
    const loaded = first ? existing.slice(0, 1) : existing;
    if (!loaded.some((file) => realpathOrUndefined(file) === target || (imports && importsFile(file, target, home)))) missing.push(id);
  }
  if (missing.length) return result(SAFEGUARDS_CHECK, "fail", `global instructions do not load the safeguards file for: ${missing.join(", ")}`, { missing });
  return result(SAFEGUARDS_CHECK, "pass", `all ${instances.length} checked provider instance${instances.length === 1 ? " loads" : "s load"} the safeguards file`);
}

// Only runs when Pi has an OpenRouter key; warns when the free daily quota is spent or unreadable.
export async function checkOpenRouterFreeDaily(home, fetchImpl = fetch, now = () => new Date()) {
  let key;
  try { key = JSON.parse(readFileSync(path.join(home, ".pi/agent/auth.json"), "utf8"))?.openrouter?.key; } catch {}
  if (!key) return null;
  const usage = await piLive(home, fetchImpl, now);
  const daily = usage.windows.find((window) => window.id === "free_daily");
  if (!daily) return result("OpenRouter free daily", "warn", "free daily quota could not be read");
  if (daily.remaining === 0) return result("OpenRouter free daily", "warn", `free daily quota spent (${daily.used}/${daily.limit}); resets ${daily.resetsAt}`, { window: daily });
  return result("OpenRouter free daily", "pass", `${daily.remaining}/${daily.limit} free requests left today`, { window: daily });
}

export async function checkT3Facts({ home = os.homedir(), t3Home, env = process.env, exec, facts } = {}) {
  const report = await probeT3Facts({ home, t3Home, env, exec, facts });
  const details = { checked: report.checked.length, agentOnly: report.agentOnly, ...(report.drifted.length ? { drifted: report.drifted } : {}) };
  if (report.drifted.length) {
    return result("T3 facts", "fail", `T3 facts drifted: ${report.drifted.map((item) => item.name).join(", ")}`, details);
  }
  return result("T3 facts", "pass", `all ${report.checked.length} probed T3 facts match (${report.agentOnly.length} agent-only)`, details);
}

export async function checkHealth({ home = os.homedir(), env = process.env, exec, fetchImpl = fetch, facts } = {}) {
  const t3Home = resolveT3Home({ home, env });
  const checks = [
    checkT3(home, t3Home, env, exec ?? run),
    checkOpenCode(home),
    checkPi(home, env),
    checkCredentialModes(home, t3Home),
    checkSafeguardsInstructions(home, env),
    await checkT3Facts({ home, t3Home, env, exec, facts }),
  ];
  const freeDaily = await checkOpenRouterFreeDaily(home, fetchImpl);
  if (freeDaily) checks.push(freeDaily);
  return {
    checks,
    counts: Object.fromEntries(["pass", "fail", "warn"].map((status) => [status, checks.filter((check) => check.status === status).length])),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = await checkHealth();
  if (process.argv.includes("--json")) console.log(JSON.stringify(report, null, 2));
  else {
    for (const check of report.checks) console.log(`${check.status.toUpperCase()}  ${check.name}: ${check.message}`);
    console.log(`Totals: ${report.counts.pass} pass, ${report.counts.fail} fail, ${report.counts.warn} warn`);
    if (report.counts.fail) process.exitCode = 1;
  }
}
