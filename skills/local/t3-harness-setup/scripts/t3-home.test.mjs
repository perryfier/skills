import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  antigravityProfileFolder,
  copilotInstance,
  profileFolder,
  readProviderInstances,
  resolveT3Home,
  usageCacheFile,
} from "./t3-home.mjs";

function fixture() {
  const home = mkdtempSync(path.join(os.tmpdir(), "t3-home-fixture-"));
  const put = (relative, value) => {
    const file = path.join(home, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value));
  };
  return { home, put, cleanup: () => rmSync(home, { recursive: true, force: true }) };
}

test("resolves T3 home from an override, tilde prefix, or default", () => {
  const f = fixture();
  try {
    assert.equal(resolveT3Home({ home: f.home, env: {} }), path.join(f.home, ".t3"));
    assert.equal(resolveT3Home({ home: f.home, env: { T3CODE_HOME: "~/custom-t3" } }), path.join(f.home, "custom-t3"));
    assert.equal(resolveT3Home({ home: f.home, env: { T3CODE_HOME: "/tmp/custom-t3" } }), "/tmp/custom-t3");
  } finally {
    f.cleanup();
  }
});

test("owns provider settings, profile folders, usage caches, and Copilot detection", () => {
  const f = fixture();
  try {
    const t3Home = path.join(f.home, ".t3");
    f.put(".t3/userdata/settings.json", {
      providerInstances: {
        agy: { driver: "antigravity" },
        copilot: { driver: "acpRegistry", displayName: "GitHub Copilot", config: { agentId: "github-copilot" } },
      },
    });
    assert.deepEqual(readProviderInstances(t3Home), {
      agy: { driver: "antigravity" },
      copilot: { driver: "acpRegistry", displayName: "GitHub Copilot", config: { agentId: "github-copilot" } },
    });
    assert.equal(profileFolder(t3Home, "kiro", "kiro-sls"), path.join(t3Home, "userdata/providers/kiro/kiro-sls"));
    const agyHash = createHash("sha256").update("agy").digest("hex");
    assert.equal(antigravityProfileFolder(t3Home, "agy"), path.join(t3Home, "userdata/providers/antigravity", agyHash));
    assert.equal(usageCacheFile(t3Home, "agy"), path.join(t3Home, "caches/agy.json"));
    assert.equal(copilotInstance("agy", { driver: "antigravity" }), false);
    assert.equal(copilotInstance("copilot", { driver: "acpRegistry", displayName: "GitHub Copilot", config: { agentId: "github-copilot" } }), true);
  } finally {
    f.cleanup();
  }
});

test("CLI through a symlink prints resolved profile paths and rejects missing required arguments with exit 2", () => {
  const f = fixture();
  const script = path.join(f.home, "linked-cli.mjs");
  symlinkSync(fileURLToPath(new URL("./t3-home.mjs", import.meta.url)), script);
  const runCli = (args, extraEnv = {}) => spawnSync(process.execPath, [script, ...args], {
    encoding: "utf8",
    env: { HOME: f.home, ...extraEnv },
  });
  try {
    const kiro = runCli(["profile", "kiro", "kiro-alt"], { T3CODE_HOME: "~/x" });
    assert.equal(kiro.status, 0);
    assert.equal(kiro.stdout.trim(), path.join(f.home, "x/userdata/providers/kiro/kiro-alt"));

    const home = runCli(["t3-home"], { T3CODE_HOME: "~/x" });
    assert.equal(home.status, 0);
    assert.equal(home.stdout.trim(), path.join(f.home, "x"));

    for (const badArgs of [["profile"], ["profile", "antigravity"], ["usage-cache"], ["unknown"]]) {
      const res = runCli(badArgs);
      assert.equal(res.status, 2, `expected exit 2 for: ${badArgs.join(" ")}`);
      assert.match(res.stderr, /Usage:/);
    }
  } finally {
    f.cleanup();
  }
});
