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

function fakeExec(command, args) {
  assert.equal(args[0], "--version");
  return "t3 v1.2.3";
}

test("checks T3 version, OpenCode plugins, Pi patterns, and credential modes", async () => {
  const f = fixture();
  const t3 = f.put(".local/bin/t3", "fixture executable", 0o700);
  f.put(".t3/runtime/service-state.json", { activeVersion: "1.2.3" });
  f.put(".config/opencode/opencode.json", { plugin: ["./plugins/local", "fixture-plugin"] });
  f.put(".config/opencode/plugins/local/index.js", "export default () => {};");
  f.put(".cache/opencode/npm/fixture-plugin@1.0.0/node_modules/fixture-plugin/package.json", { name: "fixture-plugin", version: "1.0.0" });
  f.put(".pi/agent/settings.json", { enabledModels: ["openrouter/*/*free", "omniroute/*/*/*"] });
  f.put(".pi/agent/models.json", { providers: { omniroute: { models: [{ id: "cfp/zai-org/glm-5.2" }] } } });
  f.put(".pi/agent/models-store.json", { openrouter: { models: [{ provider: "openrouter", id: "provider/model-free" }] } });
  f.put(".pi/agent/auth.json", { test: "never returned" });
  const env = { PATH: path.join(f.home, ".local/bin") };

  const report = await checkHealth({ home: f.home, env, exec: fakeExec });
  assert.deepEqual(report.counts, { pass: 4, fail: 0, warn: 0 });
  assert.equal(report.checks.find((check) => check.name === "Credential file modes").details.files[0].mode, "0600");
  assert.equal(JSON.stringify(report).includes("never returned"), false);
  assert.ok(t3);
});

test("fails a stale T3 version, unresolved plugins, invalid Pi patterns, and loose credential modes", async () => {
  const f = fixture();
  f.put(".local/bin/t3", "fixture executable", 0o700);
  f.put(".t3/runtime/service-state.json", { activeVersion: "2.0.0" });
  f.put(".config/opencode/opencode.json", { plugin: ["missing-plugin"] });
  f.put(".pi/agent/settings.json", { enabledModels: ["openrouter/*:free"] });
  f.put(".pi/agent/models-store.json", { openrouter: { models: [{ provider: "openrouter", id: "provider/model-free" }] } });
  f.put(".codex/auth.json", "credential fixture", 0o644);
  const report = await checkHealth({ home: f.home, env: { PATH: path.join(f.home, ".local/bin") }, exec: fakeExec });
  assert.deepEqual(report.counts, { pass: 0, fail: 4, warn: 0 });
  assert.deepEqual(report.checks.map((check) => check.status), ["fail", "fail", "fail", "fail"]);
});

test("warns when Pi has patterns but no offline model catalog", async () => {
  const f = fixture();
  f.put(".local/bin/t3", "fixture executable", 0o700);
  f.put(".t3/runtime/service-state.json", { activeVersion: "1.2.3" });
  f.put(".pi/agent/settings.json", { enabledModels: ["provider/*"] });
  const report = await checkHealth({ home: f.home, env: { PATH: path.join(f.home, ".local/bin") }, exec: fakeExec });
  assert.equal(report.checks.find((check) => check.name === "Pi enabledModels").status, "warn");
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
