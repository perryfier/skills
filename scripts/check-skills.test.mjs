import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkSkills } from "./check-skills.mjs";

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "check-skills-"));
  const dirs = ["skills/engineering/demo/agents", "skills/engineering", "skills/misc/hidden/agents", "docs/engineering", ".claude-plugin", "scripts"];
  for (const dir of dirs) mkdirSync(join(root, dir), { recursive: true });
  writeFileSync(join(root, "README.md"), "[demo](./skills/engineering/demo/SKILL.md)\n");
  writeFileSync(join(root, ".claude-plugin/plugin.json"), JSON.stringify({ skills: ["./skills/engineering/demo"] }));
  writeFileSync(join(root, "skills/engineering/README.md"), "[demo](./demo/SKILL.md)\n");
  writeFileSync(join(root, "skills/misc/README.md"), "[hidden](./hidden/SKILL.md)\n");
  writeFileSync(join(root, "skills/engineering/demo/SKILL.md"), "---\nname: demo\ndescription: Demo\n---\n");
  writeFileSync(join(root, "skills/engineering/demo/agents/openai.yaml"), "interface:\n  display_name: Demo\n  short_description: Demo skill\n");
  writeFileSync(join(root, "skills/misc/hidden/SKILL.md"), "---\nname: hidden\ndescription: Hidden\n---\n");
  writeFileSync(join(root, "docs/engineering/demo.md"), "docs\n");
  writeFileSync(join(root, "skills/misc/hidden/agents/openai.yaml"), "interface: {display_name: Hidden}\n");
  return root;
}

test("accepts a tree that follows the skill rules", (t) => {
  const root = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.deepEqual(checkSkills(root, []), []);
});

test("reports em dashes with file and line", (t) => {
  const root = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, "tracked.md"), "first\nsecond \u2014 third\n");
  assert.deepEqual(checkSkills(root, ["tracked.md"]), [{ rule: "em-dash", file: "tracked.md", line: 2 }]);
});

test("reports both sides of invocation and membership violations", (t) => {
  const root = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, "skills/engineering/demo/SKILL.md"), "---\nname: demo\ndescription: Demo\ndisable-model-invocation: true\n---\n");
  writeFileSync(join(root, "skills/engineering/demo/agents/openai.yaml"), "interface: {display_name: Demo}\npolicy:\n  allow_implicit_invocation: true\n");
  writeFileSync(join(root, "README.md"), "");
  writeFileSync(join(root, ".claude-plugin/plugin.json"), JSON.stringify({ skills: [] }));
  const rules = checkSkills(root, []);
  assert.deepEqual(new Set(rules.map((item) => item.rule)), new Set(["top-readme-missing", "plugin-missing", "model-invocation"]));
});

test("reports a fork-local skill that becomes user-invoked in both harnesses", (t) => {
  const root = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "skills/local/demo/agents"), { recursive: true });
  writeFileSync(join(root, "skills/local/README.md"), "[demo](./demo/SKILL.md)\n");
  writeFileSync(join(root, "skills/local/demo/SKILL.md"), "---\nname: demo\ndescription: Demo\ndisable-model-invocation: true\n---\n");
  writeFileSync(join(root, "skills/local/demo/agents/openai.yaml"), "interface: {display_name: Demo}\npolicy:\n  allow_implicit_invocation: false\n");
  assert.deepEqual(
    checkSkills(root, []),
    [{ rule: "model-invocation", file: "skills/local/demo/SKILL.md", line: 0 }],
  );
});

test("requires Codex metadata for every fork-local model-invoked skill", (t) => {
  const root = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "skills/local/demo"), { recursive: true });
  writeFileSync(join(root, "skills/local/README.md"), "[demo](./demo/SKILL.md)\n");
  writeFileSync(join(root, "skills/local/demo/SKILL.md"), "---\nname: demo\ndescription: Demo\n---\n");
  assert.deepEqual(
    checkSkills(root, []),
    [{ rule: "model-invocation", file: "skills/local/demo/SKILL.md", line: 0 }],
  );
});

test("rejects disabled, ambiguous or malformed Codex metadata outside promoted buckets", (t) => {
  const root = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const value of ["false", '"false"', "[", "true\n  allow_implicit_invocation: false"]) {
    writeFileSync(join(root, "skills/misc/hidden/agents/openai.yaml"),
      `interface: {display_name: Hidden}\npolicy:\n  allow_implicit_invocation: ${value}\n`);
    assert.deepEqual(checkSkills(root, []), [
      { rule: "model-invocation", file: "skills/misc/hidden/SKILL.md", line: 0 },
    ]);
  }
});

test("skips em dashes in the generated CHANGELOG.md", (t) => {
  const root = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, "CHANGELOG.md"), "release \u2014 notes\n");
  assert.deepEqual(checkSkills(root, ["CHANGELOG.md"]), []);
});
