import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkSkills } from "./check-skills.mjs";

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "check-skills-"));
  const dirs = ["skills/engineering/demo/agents", "skills/engineering", "skills/misc/hidden", "docs/engineering", ".claude-plugin", "scripts"];
  for (const dir of dirs) mkdirSync(join(root, dir), { recursive: true });
  writeFileSync(join(root, "README.md"), "[demo](./skills/engineering/demo/SKILL.md)\n");
  writeFileSync(join(root, ".claude-plugin/plugin.json"), JSON.stringify({ skills: ["./skills/engineering/demo"] }));
  writeFileSync(join(root, "skills/engineering/README.md"), "[demo](./demo/SKILL.md)\n");
  writeFileSync(join(root, "skills/misc/README.md"), "[hidden](./hidden/SKILL.md)\n");
  writeFileSync(join(root, "skills/engineering/demo/SKILL.md"), "---\nname: demo\ndescription: Demo\n---\n");
  writeFileSync(join(root, "skills/engineering/demo/agents/openai.yaml"), "interface:\n  display_name: Demo\n  short_description: Demo skill\n");
  writeFileSync(join(root, "skills/misc/hidden/SKILL.md"), "---\nname: hidden\ndescription: Hidden\n---\n");
  writeFileSync(join(root, "docs/engineering/demo.md"), "docs\n");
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
  writeFileSync(join(root, "skills/engineering/demo/agents/openai.yaml"), "policy:\n  allow_implicit_invocation: true\n");
  writeFileSync(join(root, "README.md"), "");
  writeFileSync(join(root, ".claude-plugin/plugin.json"), JSON.stringify({ skills: [] }));
  const rules = checkSkills(root, []);
  assert.deepEqual(new Set(rules.map((item) => item.rule)), new Set(["top-readme-missing", "plugin-missing", "invocation-mismatch"]));
});

test("skips em dashes in the generated CHANGELOG.md", (t) => {
  const root = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, "CHANGELOG.md"), "release \u2014 notes\n");
  assert.deepEqual(checkSkills(root, ["CHANGELOG.md"]), []);
});
