import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { checkSkills } from "./check-skills.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("local skills stay outside promoted references and plugin entries", () => {
  const failures = checkSkills(root, ["skills/local/t3-harness-setup/SKILL.md"]);
  assert.equal(failures.some(({ file }) => file.startsWith("skills/local/")), false, JSON.stringify(failures));
});
