import fs from 'node:fs';
import path from 'node:path';
import { antigravitySkillsDir, discoverClaudeProfiles, findSkills, hasOpencode, hasPi, listSkillEntries, treeHash } from './lib.mjs';

const [sourceRoot, settingsPath, home] = process.argv.slice(2);
if (!sourceRoot || !settingsPath || !home) throw new Error('Usage: verify.mjs SOURCE_DIR SETTINGS_JSON HOME');

const expected = new Map(findSkills(sourceRoot).map(({ name, directory }) => [name, treeHash(directory)]));
const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
const providers = settings.providerInstances ?? {};
const results = [];

results.push({ instanceId: 'plain-claude', harness: 'claude-code', dirs: [path.join(home, '.claude/skills')] });
if (hasOpencode(home, settings)) {
  results.push({ instanceId: 'plain-opencode', harness: 'opencode', dirs: [path.join(home, '.config/opencode/skills')] });
}
if (hasPi(home, settings)) {
  results.push({ instanceId: 'plain-pi', harness: 'pi', dirs: [path.join(home, '.pi/agent/skills')] });
}

for (const [instanceId, instance] of Object.entries(providers)) {
  let dirs = [];
  let harness = instance.driver;
  if (instance.driver === 'claudeAgent') {
    harness = 'claude-code';
    const configDir = (instance.environment ?? []).find((item) => item.name === 'CLAUDE_CONFIG_DIR')?.value;
    if (configDir) dirs = [path.join(configDir, 'skills')];
  } else if (instance.driver === 'codex') {
    dirs = [path.join(home, '.agents/skills'), path.join(home, '.codex/skills')];
    const shadow = instance.config?.shadowHomePath;
    if (shadow) dirs.push(path.join(shadow, 'skills'));
  } else if (instance.driver === 'kiro') {
    dirs = [path.join(home, '.kiro/skills'), path.join(home, '.agents/skills')];
  } else if (instance.driver === 'opencode') {
    harness = 'opencode';
    dirs = [path.join(home, '.config/opencode/skills'), path.join(home, '.claude/skills'), path.join(home, '.agents/skills')];
  } else if (instance.driver === 'pi') {
    dirs = [path.join(home, '.pi/agent/skills')];
  } else if (instance.driver === 'antigravity') {
    dirs = [antigravitySkillsDir(home)];
  } else if (instance.driver === 'acpRegistry' && instanceId === 'acpRegistry_github_copilot') {
    harness = 'github-copilot';
    dirs = [path.join(home, '.copilot/skills'), path.join(home, '.agents/skills')];
  }
  if (!dirs.length) continue;

  results.push({ instanceId, harness, dirs });
}

for (const result of results) {

  const resolved = new Map();
  const stale = new Set();
  for (const dir of result.dirs) {
    for (const entry of listSkillEntries(dir)) {
      const hash = treeHash(entry.directory);
      if (!expected.has(entry.name)) resolved.set(entry.name, hash);
      else if (hash !== expected.get(entry.name)) stale.add(entry.name);
      else if (!resolved.has(entry.name)) resolved.set(entry.name, hash);
    }
  }
  const missing = [...expected.keys()].filter((name) => !resolved.has(name));
  const extra = [...resolved.keys()].filter((name) => !expected.has(name));
  result.missing = missing;
  result.extra = extra;
  result.stale = [...stale];
}

console.log(`Profile\tHarness\tMissing\tExtra\tStale`);
for (const result of results) {
  const fmt = (list) => list.length ? list.join(',') : '-';
  console.log(`${result.instanceId}\t${result.harness}\t${fmt(result.missing)}\t${fmt(result.extra)}\t${fmt(result.stale)}`);
}
const failed = results.some(({ missing, extra, stale }) => missing.length || extra.length || stale.length);
if (failed) process.exitCode = 1;
