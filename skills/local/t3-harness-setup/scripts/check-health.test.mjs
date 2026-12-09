import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, test } from "node:test";
import { checkHealth } from "./check-health.mjs";

const homes = [];
function fixture() {
  const home = mkdtempSync(path.join(os.tmpdir(), "harness-health-"));
  homes.push(home);
  return {
    home,
    put(relative, value, mode = 0o600) {
      const file = path.join(home, relative);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value));
      chmodSync(file, mode);
      return file;
    },
    link(relative, target) {
      const file = path.join(home, relative);
      mkdirSync(path.dirname(file), { recursive: true });
      symlinkSync(path.isAbsolute(target) ? target : path.join(home, target), file);
      return file;
    },
  };
}
afterEach(() => { for (const home of homes.splice(0)) rmSync(home, { recursive: true, force: true }); });

const FAKE_T3_OUTPUT = {
  "--version": "t3 v1.2.3",
  "--help": "FLAGS\n  --base-dir string  T3CODE_HOME userdata\nSUBCOMMANDS\n  auth\n  environment\n  project\n  thread\n  workflow\n",
  "workflow --help": "SUBCOMMANDS\n  start\n  list\n  show\n  resume\n  cancel\n  signal\n  withdraw\n  questions\n  hooks\n  store\n",
  "workflow store --help": "SUBCOMMANDS\n  list\n  set\n  delete\n",
  "workflow start --help": "FLAGS\n  --input string  Input\n  --key string  Key\n  --json  JSON\n",
  "workflow list --help": "FLAGS\n  --status choice  (choices: running, waiting, paused, completed, stopped, skipped, cancelled)\n  --tag string  Tag\n  --subject string  Subject\n  --limit integer  Limit\n  --before string  Before\n  --json  JSON\n",
  "workflow show --help": "FLAGS\n  --json  JSON\n",
  "workflow cancel --help": "FLAGS\n  --reason string  Why\n  --json  JSON\n",
  "workflow signal --help": "FLAGS\n  --run string  Run\n  --wait string  Wait\n  --workflow string  Workflow\n  --channel string  Channel\n  --id string  Id\n",
  "workflow withdraw --help": "FLAGS\n  --run string  Run\n  --wait string  Wait\n  --reason string  Why\n  --json  JSON\n",
  "workflow questions --help": "FLAGS\n  --kind string  Kind\n  --json  JSON\n",
  "environment --help": "SUBCOMMANDS\n  list\n  link\n  unlink\n",
  "auth pairing --help": "SUBCOMMANDS\n  create\n  list\n  revoke\n",
  "auth session --help": "SUBCOMMANDS\n  issue\n  list\n  revoke\n",
  "auth --help": "SUBCOMMANDS\n  pairing\n  session\n  connect-device\n",
};

function fakeExec(command, args) {
  const key = args.join(" ");
  assert.ok(key in FAKE_T3_OUTPUT, `unexpected t3 args: ${key}`);
  return FAKE_T3_OUTPUT[key];
}

test("checks T3 version, OpenCode plugins, Pi patterns, credential modes, and T3 facts", async () => {
  const f = fixture();
  const t3 = f.put(".local/bin/t3", "fixture executable", 0o700);
  f.put(".t3/runtime/service-state.json", { activeVersion: "1.2.3" });
  f.put(".t3/userdata/settings.json", { providerInstances: {} });
  f.put(".config/opencode/opencode.json", { plugin: ["./plugins/local", "fixture-plugin"] });
  f.put(".config/opencode/plugins/local/index.js", "export default () => {};");
  f.put(".cache/opencode/npm/fixture-plugin@1.0.0/node_modules/fixture-plugin/package.json", { name: "fixture-plugin", version: "1.0.0" });
  f.put(".pi/agent/settings.json", { enabledModels: ["openrouter/*/*free", "omniroute/*/*/*"] });
  f.put(".pi/agent/models.json", { providers: { omniroute: { models: [{ id: "cfp/zai-org/glm-5.2" }] } } });
  f.put(".pi/agent/models-store.json", { openrouter: { models: [{ provider: "openrouter", id: "provider/model-free" }] } });
  f.put(".pi/agent/auth.json", { test: "never returned" });
  const env = { PATH: path.join(f.home, ".local/bin") };

  const report = await checkHealth({ home: f.home, env, exec: fakeExec });
  assert.deepEqual(report.counts, { pass: 6, fail: 0, warn: 0 });
  assert.equal(report.checks.find((check) => check.name === "Credential file modes").details.files[0].mode, "0600");
  assert.equal(report.checks.find((check) => check.name === "T3 facts").status, "pass");
  assert.equal(JSON.stringify(report).includes("never returned"), false);
  assert.ok(t3);
});

test("fails a stale T3 version, unresolved plugins, invalid Pi patterns, and loose credential modes", async () => {
  const f = fixture();
  f.put(".local/bin/t3", "fixture executable", 0o700);
  f.put(".t3/runtime/service-state.json", { activeVersion: "2.0.0" });
  f.put(".t3/userdata/settings.json", { providerInstances: {} });
  f.put(".config/opencode/opencode.json", { plugin: ["missing-plugin"] });
  f.put(".pi/agent/settings.json", { enabledModels: ["openrouter/*:free"] });
  f.put(".pi/agent/models-store.json", { openrouter: { models: [{ provider: "openrouter", id: "provider/model-free" }] } });
  f.put(".codex/auth.json", "credential fixture", 0o644);
  const report = await checkHealth({ home: f.home, env: { PATH: path.join(f.home, ".local/bin") }, exec: fakeExec });
  assert.deepEqual(report.counts, { pass: 2, fail: 4, warn: 0 });
  assert.deepEqual(report.checks.map((check) => check.status), ["fail", "fail", "fail", "fail", "pass", "pass"]);
});

test("fails T3 facts naming the drifted fact when one probe changes in a fixture", async () => {
  const f = fixture();
  f.put(".local/bin/t3", "fixture executable", 0o700);
  f.put(".t3/runtime/service-state.json", { activeVersion: "1.2.3" });
  f.put(".t3/userdata/settings.json", { providerInstances: {} });
  const driftedExec = (command, args) => {
    if (args.join(" ") === "workflow --help") return "SUBCOMMANDS\n  start\n  list\n  show\n";
    return fakeExec(command, args);
  };
  const report = await checkHealth({ home: f.home, env: { PATH: path.join(f.home, ".local/bin") }, exec: driftedExec });
  const factsCheck = report.checks.find((check) => check.name === "T3 facts");
  assert.equal(factsCheck.status, "fail");
  assert.match(factsCheck.message, /t3\.workflow\.cli\.subcommands/);
  assert.deepEqual(factsCheck.details.drifted.map((item) => item.name), ["t3.workflow.cli.subcommands"]);
});

test("warns when Pi has patterns but no offline model catalog", async () => {
  const f = fixture();
  f.put(".local/bin/t3", "fixture executable", 0o700);
  f.put(".t3/runtime/service-state.json", { activeVersion: "1.2.3" });
  f.put(".pi/agent/settings.json", { enabledModels: ["provider/*"] });
  const report = await checkHealth({ home: f.home, env: { PATH: path.join(f.home, ".local/bin") }, exec: fakeExec });
  assert.equal(report.checks.find((check) => check.name === "Pi enabledModels").status, "warn");
});

test("uses T3CODE_HOME with tilde expansion for runtime state", async () => {
  const f = fixture();
  f.put(".local/bin/t3", "fixture executable", 0o700);
  f.put("custom-t3/runtime/service-state.json", { activeVersion: "1.2.3" });
  const report = await checkHealth({
    home: f.home,
    env: { PATH: path.join(f.home, ".local/bin"), T3CODE_HOME: "~/custom-t3" },
    exec: fakeExec,
  });
  assert.equal(report.checks.find((check) => check.name === "t3 command and version").status, "pass");
});

test("warns when the OpenRouter free daily quota is spent", async () => {
  const { checkOpenRouterFreeDaily } = await import("./check-health.mjs");
  const home = mkdtempSync(path.join(os.tmpdir(), "health-or-"));
  try {
    mkdirSync(path.join(home, ".pi/agent"), { recursive: true });
    writeFileSync(path.join(home, ".pi/agent/auth.json"), JSON.stringify({ openrouter: { key: "fixture" } }));
    const fetchFor = (remaining) => async (url) => ({ ok: true, json: async () => url.endsWith("/key") ? { data: { free_model_daily_requests: { used: 50 - remaining, limit: 50, remaining } } } : { data: { total_credits: 0, total_usage: 0 } } });
    assert.equal((await checkOpenRouterFreeDaily(home, fetchFor(0))).status, "warn");
    assert.equal((await checkOpenRouterFreeDaily(home, fetchFor(12))).status, "pass");
    assert.equal((await checkOpenRouterFreeDaily(home, async () => ({ ok: false, json: async () => ({}) }))).status, "warn");
    rmSync(path.join(home, ".pi/agent/auth.json"));
    assert.equal(await checkOpenRouterFreeDaily(home, fetchFor(0)), null);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

const SAFEGUARDS = ".agents/agent-workflow-safeguards.md";
const instructionsCheck = (report) => report.checks.find((check) => check.name === "Safeguards instructions");
async function instructionsFor(f, providerInstances) {
  f.put(SAFEGUARDS, "# safeguards\n", 0o644);
  f.put(".t3/userdata/settings.json", { providerInstances });
  return instructionsCheck(await checkHealth({ home: f.home, env: { PATH: "" }, exec: fakeExec }));
}

test("a Codex instance passes when its AGENTS.md links to the safeguards file and fails when the link is removed", async () => {
  const f = fixture();
  const link = f.link(".codex/AGENTS.md", SAFEGUARDS);
  const instances = { codex: { driver: "codex", enabled: true, config: { homePath: "", shadowHomePath: "" } } };
  assert.equal((await instructionsFor(f, instances)).status, "pass");
  rmSync(link);
  const failed = await instructionsFor(f, instances);
  assert.equal(failed.status, "fail");
  assert.match(failed.message, /codex/);
});

test("a Codex shadow home is checked, and an AGENTS.override.md there shadows the linked AGENTS.md", async () => {
  const f = fixture();
  f.link("codex-shadow/AGENTS.md", SAFEGUARDS);
  const instances = { "codex-alt": { driver: "codex", enabled: true, config: { homePath: "", shadowHomePath: path.join(f.home, "codex-shadow") } } };
  assert.equal((await instructionsFor(f, instances)).status, "pass");
  f.put("codex-shadow/AGENTS.override.md", "other rules", 0o644);
  assert.match((await instructionsFor(f, instances)).message, /codex-alt/);
});

test("a Claude instance passes when its CLAUDE.md in CLAUDE_CONFIG_DIR imports the safeguards file", async () => {
  const f = fixture();
  const config = path.join(f.home, "claude-profile");
  const instances = { "claude-alt": { driver: "claudeAgent", enabled: true, environment: [{ name: "CLAUDE_CONFIG_DIR", value: config, sensitive: false }], config: { homePath: "" } } };
  f.put("claude-profile/CLAUDE.md", "Other notes\n", 0o644);
  assert.match((await instructionsFor(f, instances)).message, /claude-alt/);
  f.put("claude-profile/CLAUDE.md", `@~/${SAFEGUARDS}\n\nOther notes\n`, 0o644);
  assert.equal((await instructionsFor(f, instances)).status, "pass");
});

test("an Antigravity instance is checked in the GEMINI_HOME that T3 derives from its instance ID", async () => {
  const f = fixture();
  // sha256("agy-alt"), the profile folder T3 gives this instance.
  const profile = ".t3/userdata/providers/antigravity/36ea71aa8849fdd60864a320f98d917e322d8b475b50a7240d83a3d940d197e4";
  const instances = { "agy-alt": { driver: "antigravity", enabled: true, config: { authMethod: "oauth-personal" } } };
  f.link(".gemini/GEMINI.md", SAFEGUARDS);
  assert.match((await instructionsFor(f, instances)).message, /agy-alt/);
  f.link(`${profile}/GEMINI.md`, ".gemini/GEMINI.md");
  assert.equal((await instructionsFor(f, instances)).status, "pass");
});

test("an OpenCode instance reads AGENTS.md in its config dir, and the CLAUDE.md fallback does not expand imports", async () => {
  const f = fixture();
  const instances = { opencode: { driver: "opencode", enabled: true, config: { binaryPath: "opencode", serverUrl: "" } } };
  f.put(".claude/CLAUDE.md", `@~/${SAFEGUARDS}\n`, 0o644);
  assert.match((await instructionsFor(f, instances)).message, /opencode/);
  f.link(".config/opencode/AGENTS.md", SAFEGUARDS);
  assert.equal((await instructionsFor(f, instances)).status, "pass");
});

test("Kiro reads its global steering folder and Pi reads the first context file in its agent dir", async () => {
  const f = fixture();
  const instances = {
    kiro: { driver: "kiro", enabled: true, config: {} },
    pi: { driver: "pi", enabled: true, config: {} },
    copilot: { driver: "acpRegistry", enabled: true, config: {} },
  };
  f.link(".pi/agent/AGENTS.md", SAFEGUARDS);
  f.put(".pi/agent/AGENTS.override.md", "other rules", 0o644);
  const failed = await instructionsFor(f, instances);
  assert.deepEqual(failed.details.missing, ["kiro", "pi"]);
  rmSync(path.join(f.home, ".pi/agent/AGENTS.override.md"));
  f.link(".kiro/steering/AGENTS.md", SAFEGUARDS);
  assert.equal((await instructionsFor(f, instances)).status, "pass");
});

test("malformed instance settings do not crash the safeguards check", async () => {
  const f = fixture();
  f.link(".codex/AGENTS.md", SAFEGUARDS);
  const instances = {
    codex: { driver: "codex", enabled: true, config: { homePath: 42, shadowHomePath: { bad: true } } },
    opencode: { driver: "opencode", enabled: true, config: { serverUrl: 7 } },
    "claude-odd": { driver: "claudeAgent", enabled: true, config: ["not", "an", "object"] },
  };
  const check = await instructionsFor(f, instances);
  assert.ok(["pass", "fail"].includes(check.status));
  assert.doesNotMatch(check.message, /^codex\b|for: .*\bcodex\b(?!-)/);
});
