import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { checkHandoff } from "./check-handoff.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = (name) => readFileSync(path.join(here, "fixtures", name), "utf8");
const rules = (text) => checkHandoff(text).map((failure) => failure.rule);

test("a complete packet pinned to full SHAs passes", () => {
  assert.deepEqual(checkHandoff(fixture("good.md")), []);
});

test("an incomplete packet fails for each missing label", () => {
  const failures = checkHandoff(fixture("incomplete.md"));
  const found = failures.map((failure) => failure.rule);
  // The fixture names both environments in prose, so those two labels are present.
  for (const label of [
    "environment identity",
    "pinned head",
    "carries over",
    "re-verify in target",
    "two-way check",
    "credential-safe evidence",
    "owners and drift",
    "entry verification",
    "fast checks",
    "batch review",
    "stale head",
    "approval scope",
    "next owner",
  ]) {
    assert.ok(
      failures.some((failure) => failure.rule === "missing-label" && failure.message.includes(label)),
      `expected a missing-label failure for: ${label}`,
    );
  }
  assert.ok(found.length >= 13, JSON.stringify(found));
});

test("a packet carrying a secret-like token and a private home path fails both rules", () => {
  const found = rules(fixture("leaky.md"));
  assert.ok(found.includes("secret-like"), JSON.stringify(found));
  assert.ok(found.includes("private-path"), JSON.stringify(found));
  assert.equal(found.includes("missing-label"), false, JSON.stringify(found));
});

test("a pinned head named without a full SHA fails unpinned-head", () => {
  const text = fixture("good.md").replaceAll("2222222222222222222222222222222222222222", "main").replaceAll("1111111111111111111111111111111111111111", "main~3");
  assert.ok(rules(text).includes("unpinned-head"), JSON.stringify(rules(text)));
});

test("CLI exits 0 on the good fixture, 1 on failures, and 2 on usage or a missing file", () => {
  const script = path.join(here, "check-handoff.mjs");
  const good = spawnSync(process.execPath, [script, path.join(here, "fixtures", "good.md")], { encoding: "utf8" });
  assert.equal(good.status, 0, good.stderr);
  const bad = spawnSync(process.execPath, [script, path.join(here, "fixtures", "leaky.md")], { encoding: "utf8" });
  assert.equal(bad.status, 1, bad.stderr);
  assert.match(bad.stderr, /secret-like/);
  const missing = spawnSync(process.execPath, [script, path.join(here, "fixtures", "does-not-exist.md")], { encoding: "utf8" });
  assert.equal(missing.status, 2, missing.stderr);
  const usageRun = spawnSync(process.execPath, [script], { encoding: "utf8" });
  assert.equal(usageRun.status, 2, usageRun.stderr);
});
