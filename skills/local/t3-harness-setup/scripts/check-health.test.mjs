import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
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
  f.put(".pi/agent/settings.json", { enabledModels: ["openrouter/*/*free", "example/*/*/*"] });
  f.put(".pi/agent/models.json", { providers: { example: { models: [{ id: "sample/vendor/model" }] } } });
  f.put(".pi/agent/models-store.json", { openrouter: { models: [{ provider: "openrouter", id: "provider/model-free" }] } });
  f.put(".pi/agent/auth.json", { test: "never returned" });
  const env = { PATH: path.join(f.home, ".local/bin") };

  const report = await checkHealth({ home: f.home, env, exec: fakeExec });
  assert.deepEqual(report.counts, { pass: 5, fail: 0, warn: 0 });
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
  assert.deepEqual(report.counts, { pass: 1, fail: 4, warn: 0 });
  assert.deepEqual(report.checks.map((check) => check.status), ["fail", "fail", "fail", "fail", "pass"]);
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
