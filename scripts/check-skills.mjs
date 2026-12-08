import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseDocument } from "yaml";

const root = fileURLToPath(new URL("..", import.meta.url));
const promoted = ["engineering", "productivity"];
const excluded = ["misc", "in-progress", "deprecated", "local"];
const extensions = new Set([".md", ".mjs", ".ts", ".sh", ".yml", ".json"]);

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

function parseYamlFile(path) {
  const match = readFileSync(path, "utf8").match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return match ? parseDocument(match[1], { uniqueKeys: true }).toJS() : {};
}

export function checkSkills(repoRoot, trackedFiles) {
  const failures = [];
  const tracked = trackedFiles ?? execFileSync("git", ["ls-files"], { cwd: repoRoot, encoding: "utf8" }).trim().split("\n").filter(Boolean);
  for (const file of tracked) {
    if (!extensions.has(file.slice(file.lastIndexOf(".")))) continue;
    const path = join(repoRoot, file);
    if (!existsSync(path)) continue;
    const lines = readFileSync(path, "utf8").split(/\r?\n/);
    lines.forEach((line, index) => {
      if (line.includes("\u2014")) failures.push({ rule: "em-dash", file, line: index + 1 });
    });
  }

  const bucketSkills = new Map();
  for (const bucket of [...promoted, ...excluded]) {
    const dir = join(repoRoot, "skills", bucket);
    const skills = existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && existsSync(join(dir, e.name, "SKILL.md"))).map((e) => e.name) : [];
    bucketSkills.set(bucket, skills);
  }
  const readme = readFileSync(join(repoRoot, "README.md"), "utf8");
  const plugin = JSON.parse(readFileSync(join(repoRoot, ".claude-plugin/plugin.json"), "utf8"));
  const pluginSkills = new Set(plugin.skills ?? []);
  for (const bucket of promoted) for (const name of bucketSkills.get(bucket)) {
    const path = `skills/${bucket}/${name}/SKILL.md`;
    if (!readme.includes(`](${path})`) && !readme.includes(`](./${path})`)) failures.push({ rule: "top-readme-missing", file: path, line: 0 });
    if (!pluginSkills.has(`./skills/${bucket}/${name}`)) failures.push({ rule: "plugin-missing", file: path, line: 0 });
  }
  for (const bucket of excluded) for (const name of bucketSkills.get(bucket)) {
    const path = `skills/${bucket}/${name}/SKILL.md`;
    if (readme.includes(`](${path})`) || readme.includes(`](./${path})`)) failures.push({ rule: "top-readme-excluded", file: path, line: 0 });
    if (pluginSkills.has(`./skills/${bucket}/${name}`)) failures.push({ rule: "plugin-excluded", file: path, line: 0 });
  }

  for (const [bucket, names] of bucketSkills) {
    const path = join(repoRoot, "skills", bucket, "README.md");
    if (!existsSync(path)) {
      if (names.length) failures.push({ rule: "bucket-readme-missing", file: relative(repoRoot, path), line: 0 });
      continue;
    }
    const content = readFileSync(path, "utf8");
    for (const name of names) if (!content.includes(`[${name}](./${name}/SKILL.md)`)) failures.push({ rule: "bucket-readme-link-missing", file: `skills/${bucket}/${name}/SKILL.md`, line: 0 });
  }

  for (const bucket of [...promoted, ...excluded]) for (const name of bucketSkills.get(bucket)) {
    const skillPath = join(repoRoot, "skills", bucket, name, "SKILL.md");
    const data = parseYamlFile(skillPath);
    const userInvoked = data["disable-model-invocation"] === true;
    const configPath = join(repoRoot, "skills", bucket, name, "agents/openai.yaml");
    let allowImplicit;
    if (existsSync(configPath)) {
      try { allowImplicit = parseDocument(readFileSync(configPath, "utf8"), { uniqueKeys: true }).toJS()?.policy?.allow_implicit_invocation; }
      catch { allowImplicit = undefined; }
    }
    const file = relative(repoRoot, skillPath);
    if (userInvoked && (!existsSync(configPath) || allowImplicit !== false)) failures.push({ rule: "invocation-mismatch", file, line: 0 });
    if (!userInvoked && allowImplicit === false) failures.push({ rule: "invocation-mismatch", file, line: 0 });
  }
  for (const bucket of promoted) for (const name of bucketSkills.get(bucket)) {
    const file = `docs/${bucket}/${name}.md`;
    if (!existsSync(join(repoRoot, file))) failures.push({ rule: "docs-missing", file, line: 0 });
  }
  return failures;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const allowPath = join(root, "scripts/check-skills.allow.json");
  const allowed = existsSync(allowPath) ? JSON.parse(readFileSync(allowPath, "utf8")) : [];
  const actual = checkSkills(root);
  const key = (item) => `${item.rule}:${item.file}:${item.line}`;
  const allowedKeys = new Set(allowed.map(key));
  const actualKeys = new Set(actual.map(key));
  const unexpected = actual.filter((item) => !allowedKeys.has(key(item)));
  const stale = allowed.filter((item) => !actualKeys.has(key(item)));
  if (unexpected.length || stale.length) {
    for (const item of unexpected) console.error(`${item.file}${item.line ? `:${item.line}` : ""}: ${item.rule}`);
    for (const item of stale) console.error(`stale allowlist entry: ${item.file}: ${item.rule}`);
    process.exitCode = 1;
  } else console.log(`Skill rules pass (${actual.length} existing allowlisted violation(s)).`);
}
