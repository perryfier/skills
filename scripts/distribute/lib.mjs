import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export function discoverClaudeProfiles(settings) {
  const found = [];
  for (const [instanceId, instance] of Object.entries(settings.providerInstances ?? {})) {
    if (instance.driver !== 'claudeAgent') continue;
    const configDir = (instance.environment ?? []).find((item) => item.name === 'CLAUDE_CONFIG_DIR')?.value;
    if (configDir) found.push({ instanceId, configDir });
  }
  return found;
}

// T3 starts every Antigravity profile with its own GEMINI_HOME and, at launch, links that profile's
// config/skills to this folder, but only when the folder exists. A profile's usage-home is read by
// the usage check alone, so skills installed there never reach an agent.
export function antigravitySkillsDir(home) {
  return path.join(home, '.gemini/config/skills');
}

export function hasAntigravity(settings) {
  return Object.values(settings.providerInstances ?? {}).some(({ driver }) => driver === 'antigravity');
}

function hasDriver(settings, driverName) {
  return Object.values(settings.providerInstances ?? {}).some(({ driver }) => driver === driverName);
}

export function hasPi(home, settings) {
  return fs.existsSync(path.join(home, '.pi')) || hasDriver(settings, 'pi');
}

export function hasOpencode(home, settings) {
  return fs.existsSync(path.join(home, '.config/opencode')) || hasDriver(settings, 'opencode');
}

// Where each harness reads user skills. The one copy of this map: other installers import it.
export function distributionTargets(home, settings) {
  const claude = discoverClaudeProfiles(settings);
  return [
    { label: 'claude-code', directory: path.join(home, '.claude/skills') },
    { label: 'codex', directory: path.join(home, '.agents/skills') },
    ...(hasPi(home, settings) ? [{ label: 'pi', directory: path.join(home, '.pi/agent/skills') }] : []),
    ...(hasOpencode(home, settings) ? [{ label: 'opencode', directory: path.join(home, '.config/opencode/skills') }] : []),
    ...claude.map(({ instanceId, configDir }) => ({ label: `claude:${instanceId}`, directory: path.join(configDir, 'skills') })),
    ...(hasAntigravity(settings) ? [{ label: 'antigravity', directory: antigravitySkillsDir(home) }] : []),
  ];
}

export function loadDenylist(root) {
  const file = path.join(root, 'scripts/distribute/denylist.json');
  if (!fs.existsSync(file)) return new Set();
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  return new Set(Array.isArray(parsed.denylist) ? parsed.denylist : []);
}

export function findSkills(root, options = {}) {
  const includeDenylisted = options.includeDenylisted ?? process.env.SKILLS_INCLUDE_DENYLISTED === '1';
  const denylist = includeDenylisted ? new Set() : loadDenylist(root);
  const entries = [];
  const skillsRoot = path.join(root, 'skills');
  for (const bucket of fs.readdirSync(skillsRoot, { withFileTypes: true })) {
    if (!bucket.isDirectory() || ['deprecated', 'misc'].includes(bucket.name)) continue;
    const bucketPath = path.join(skillsRoot, bucket.name);
    for (const skill of fs.readdirSync(bucketPath, { withFileTypes: true })) {
      if (!skill.isDirectory() || denylist.has(skill.name)) continue;
      const directory = path.join(bucketPath, skill.name);
      if (fs.existsSync(path.join(directory, 'SKILL.md'))) entries.push({ name: skill.name, directory });
    }
  }
  return entries.sort((a, b) => a.name.localeCompare(b.name));
}

function addTree(hash, directory, prefix = '') {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(directory, entry.name);
    const relative = path.posix.join(prefix, entry.name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      hash.update(`d\0${relative}\0`);
      addTree(hash, full, relative);
    } else if (stat.isFile()) {
      hash.update(`f\0${relative}\0`);
      hash.update(fs.readFileSync(full));
    }
  }
}

export function treeHash(directory) {
  if (!fs.existsSync(directory)) return null;
  const hash = crypto.createHash('sha256');
  addTree(hash, directory);
  return hash.digest('hex');
}

export function listSkillEntries(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true })
    .filter((entry) => {
      if (entry.name.startsWith('.')) return false;
      const full = path.join(directory, entry.name);
      if (fs.existsSync(path.join(full, 'SKILL.md'))) return true;
      // Treat a dangling symlink in a skill folder as a stale entry so backup_unexpected cleans it up.
      return entry.isSymbolicLink() && !fs.existsSync(full);
    })
    .map((entry) => ({ name: entry.name, directory: path.join(directory, entry.name) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// Direct-copy fallback for hosts without the `skills` CLI (phone sandboxes,
// fresh Android guests, offline machines). Replaces each named skill tree and
// leaves unrelated entries alone.
export function copySkills(sourceRoot, targetDir, names) {
  const available = new Map(findSkills(sourceRoot).map(({ name, directory }) => [name, directory]));
  fs.mkdirSync(targetDir, { recursive: true });
  const copied = [];
  for (const name of names) {
    const source = available.get(name);
    if (!source) throw new Error(`Unknown skill: ${name}`);
    const destination = path.join(targetDir, name);
    fs.rmSync(destination, { recursive: true, force: true });
    fs.cpSync(source, destination, { recursive: true });
    copied.push(name);
  }
  return copied;
}

export function duplicateNames(left, right) {
  const names = new Set(fs.existsSync(left) ? fs.readdirSync(left) : []);
  return (fs.existsSync(right) ? fs.readdirSync(right) : []).filter((name) => names.has(name)).sort();
}
