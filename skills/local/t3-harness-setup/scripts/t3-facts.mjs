#!/usr/bin/env node
import { execFile } from "node:child_process";
import { accessSync, constants, existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { resolveT3Home } from "./t3-home.mjs";

const execFileAsync = promisify(execFile);
const DEFAULT_FACTS_FILE = fileURLToPath(new URL("./t3-facts.json", import.meta.url));
const SECTION_HEADER = /^[A-Z][A-Z0-9 _-]+$/;

export function loadT3Facts(file = DEFAULT_FACTS_FILE) {
  return JSON.parse(readFileSync(file, "utf8"));
}

function findCommand(name, env = process.env) {
  for (const entry of (env.PATH ?? "").split(path.delimiter)) {
    if (!entry) continue;
    const candidate = path.join(entry, name);
    try { accessSync(candidate, constants.X_OK); return candidate; } catch {}
  }
  return undefined;
}

async function runAsync(command, args, options = {}) {
  const { stdout } = await execFileAsync(command, args, {
    encoding: "utf8",
    timeout: 10000,
    maxBuffer: 2 * 1024 * 1024,
    ...options,
  });
  return stdout.trim();
}

function sectionLines(text, names) {
  const wanted = new Set(names);
  const collected = [];
  let active = false;
  for (const line of String(text ?? "").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (!/^\s/.test(line) && SECTION_HEADER.test(trimmed)) {
      active = wanted.has(trimmed);
      continue;
    }
    if (active) collected.push(line);
  }
  return collected;
}

export function parseHelpSubcommands(text) {
  const commands = new Set();
  for (const line of sectionLines(text, ["SUBCOMMANDS"])) {
    const match = /^\s+([a-z0-9][a-z0-9-]*)\b/.exec(line);
    if (match) commands.add(match[1]);
  }
  return commands;
}

export function parseHelpFlags(text) {
  const flags = new Set();
  for (const line of sectionLines(text, ["FLAGS", "GLOBAL FLAGS"])) {
    const spec = line.trim().split(/\s{2,}/)[0] ?? "";
    for (const match of spec.matchAll(/--[a-z0-9][a-z0-9-]*/gi)) {
      flags.add(match[0]);
    }
  }
  return flags;
}

export function parseFlagChoices(text, flag) {
  const lines = sectionLines(text, ["FLAGS", "GLOBAL FLAGS"]);
  for (let i = 0; i < lines.length; i++) {
    const spec = lines[i].trim().split(/\s{2,}/)[0] ?? "";
    const flagTokens = [...spec.matchAll(/--[a-z0-9][a-z0-9-]*/gi)].map((m) => m[0]);
    if (!flagTokens.includes(flag)) continue;
    let combined = lines[i];
    // Include any wrapped continuation lines belonging to this flag entry.
    for (let j = i + 1; j < lines.length; j++) {
      const nextSpec = lines[j].trim().split(/\s{2,}/)[0] ?? "";
      if (/^-[a-z0-9]|^--[a-z0-9]/i.test(nextSpec)) break;
      combined += ` ${lines[j].trim()}`;
    }
    const match = /\(choices:\s*([^)]+)\)/i.exec(combined);
    if (!match) return null;
    return match[1].split(",").map((item) => item.trim()).filter(Boolean);
  }
  return null;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function compareSets(expected, actual, mode = "contains") {
  const actualSet = new Set(actual);
  const expectedSet = new Set(expected);
  const missing = expected.filter((item) => !actualSet.has(item));
  const extra = mode === "exact" ? [...actualSet].filter((item) => !expectedSet.has(item)) : [];
  if (!missing.length && !extra.length) return null;
  const parts = [];
  if (missing.length) parts.push(`missing: ${missing.join(", ")}`);
  if (extra.length) parts.push(`unexpected: ${extra.join(", ")}`);
  return parts.join("; ");
}

async function runCliProbe(fact, runT3) {
  const { probe, value } = fact;
  if (!Array.isArray(probe.args) || !probe.args.length) {
    return { status: "fail", reason: "probe.args must be a non-empty array" };
  }
  const output = await runT3(probe.args);
  if (!output.ok) return { status: "fail", reason: output.reason };

  if (probe.type === "cli-version") {
    const pattern = value?.pattern;
    if (typeof pattern !== "string") return { status: "fail", reason: "fact value.pattern must be a regex string" };
    const match = output.stdout.match(new RegExp(pattern));
    if (!match?.[1]) return { status: "fail", reason: "t3 --version output did not match expected version pattern" };
    return { status: "pass", observed: match[1] };
  }

  if (probe.type === "cli-subcommands") {
    if (!Array.isArray(value)) return { status: "fail", reason: "fact value must be an array of subcommands" };
    const found = parseHelpSubcommands(output.stdout);
    const diff = compareSets(value, found, probe.mode);
    return diff ? { status: "fail", reason: `subcommands drifted (${diff})` } : { status: "pass" };
  }

  if (probe.type === "cli-flags") {
    if (!Array.isArray(value)) return { status: "fail", reason: "fact value must be an array of flags" };
    const found = parseHelpFlags(output.stdout);
    const diff = compareSets(value, found, probe.mode);
    return diff ? { status: "fail", reason: `flags drifted (${diff})` } : { status: "pass" };
  }

  if (probe.type === "cli-flag-choices") {
    if (!Array.isArray(value)) return { status: "fail", reason: "fact value must be an array of choices" };
    const choices = parseFlagChoices(output.stdout, probe.flag);
    if (!choices) return { status: "fail", reason: `choices for ${probe.flag} were not found in help output` };
    const diff = compareSets(value, choices, probe.mode);
    return diff ? { status: "fail", reason: `${probe.flag} choices drifted (${diff})` } : { status: "pass" };
  }

  if (probe.type === "cli-help-mentions") {
    if (!Array.isArray(value)) return { status: "fail", reason: "fact value must be an array of tokens" };
    const missing = value.filter((token) => !output.stdout.includes(token));
    return missing.length
      ? { status: "fail", reason: `help text missing expected mention(s): ${missing.join(", ")}` }
      : { status: "pass" };
  }

  return { status: "fail", reason: `unsupported CLI probe type: ${probe.type}` };
}

function runJsonKeysProbe(fact, { home, t3Home }) {
  const { probe, value } = fact;
  if (!Array.isArray(value)) return { status: "fail", reason: "fact value must be an array of keys" };
  const base = probe.scope === "home" ? home : t3Home;
  const file = path.join(base, probe.path);
  if (!existsSync(file)) return { status: "fail", reason: `${probe.path} is missing` };
  let data;
  try { data = JSON.parse(readFileSync(file, "utf8")); } catch {
    return { status: "fail", reason: `${probe.path} is not valid JSON` };
  }
  if (!isPlainObject(data)) return { status: "fail", reason: `${probe.path} is not a JSON object` };
  const missing = value.filter((key) => !Object.hasOwn(data, key));
  return missing.length
    ? { status: "fail", reason: `${probe.path} missing key(s): ${missing.join(", ")}` }
    : { status: "pass" };
}

export async function probeT3Facts({ home = os.homedir(), t3Home: configuredT3Home, env = process.env, exec, facts: providedFacts } = {}) {
  const t3Home = configuredT3Home ?? resolveT3Home({ home, env });
  const facts = providedFacts ?? loadT3Facts().facts;
  const t3Bin = findCommand("t3", env);
  const cliCache = new Map();

  const runT3 = (args) => {
    const key = JSON.stringify(args);
    if (cliCache.has(key)) return cliCache.get(key);
    const pending = (async () => {
      if (!t3Bin) return { ok: false, reason: "t3 is not on PATH" };
      try {
        const stdout = exec
          ? String(await exec(t3Bin, args, { env }) ?? "").trim()
          : await runAsync(t3Bin, args, { env });
        return { ok: true, stdout };
      } catch {
        return { ok: false, reason: `t3 ${args.join(" ")} failed` };
      }
    })();
    cliCache.set(key, pending);
    return pending;
  };

  const agentOnly = [];
  const probeEntries = [];
  for (const [name, fact] of Object.entries(facts)) {
    if (fact?.probe === "agent") {
      agentOnly.push(name);
    } else {
      probeEntries.push([name, fact]);
    }
  }

  const checked = await Promise.all(probeEntries.map(async ([name, fact]) => {
    let outcome;
    const type = fact?.probe?.type;
    if (typeof type === "string" && type.startsWith("cli-")) {
      outcome = await runCliProbe(fact, runT3);
    } else if (type === "json-keys") {
      outcome = runJsonKeysProbe(fact, { home, t3Home });
    } else {
      outcome = { status: "fail", reason: `unknown probe type: ${String(type)}` };
    }
    return {
      name,
      status: outcome.status,
      ...(outcome.reason ? { reason: outcome.reason } : {}),
      ...(outcome.observed ? { observed: outcome.observed } : {}),
      verifiedOn: fact?.verifiedOn ?? null,
    };
  }));

  const drifted = checked
    .filter((item) => item.status === "fail")
    .map(({ name, reason, verifiedOn }) => ({ name, reason, verifiedOn }));

  return { checked, drifted, agentOnly };
}

if (import.meta.main ?? (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))) {
  const report = await probeT3Facts();
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const item of report.checked) {
      const detail = item.reason ? `: ${item.reason}` : "";
      console.log(`${item.status.toUpperCase()}  ${item.name}${detail}`);
    }
    console.log(`Checked: ${report.checked.length}, Drifted: ${report.drifted.length}, Agent-only: ${report.agentOnly.length}`);
  }
  if (report.drifted.length) process.exitCode = 1;
}
