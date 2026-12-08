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

export function antigravityProfileDir(root, instanceId) {
  const hash = crypto.createHash('sha256').update(instanceId).digest('hex');
  return path.join(root, hash);
}

export function findSkills(root) {
  const entries = [];
  const skillsRoot = path.join(root, 'skills');
  for (const bucket of fs.readdirSync(skillsRoot, { withFileTypes: true })) {
    if (!bucket.isDirectory() || ['deprecated', 'misc'].includes(bucket.name)) continue;
    const bucketPath = path.join(skillsRoot, bucket.name);
    for (const skill of fs.readdirSync(bucketPath, { withFileTypes: true })) {
      if (!skill.isDirectory()) continue;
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
    .filter((entry) => !entry.name.startsWith('.') && fs.existsSync(path.join(directory, entry.name, 'SKILL.md')))
    .map((entry) => ({ name: entry.name, directory: path.join(directory, entry.name) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function duplicateNames(left, right) {
  const names = new Set(fs.existsSync(left) ? fs.readdirSync(left) : []);
  return (fs.existsSync(right) ? fs.readdirSync(right) : []).filter((name) => names.has(name)).sort();
}
