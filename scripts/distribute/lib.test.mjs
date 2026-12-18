import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { copySkills, discoverClaudeProfiles, distributionTargets, duplicateNames, findSkills } from './lib.mjs';

test('Claude config paths come only from Claude provider instances in fixture settings.json', () => {
  const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/settings.json', import.meta.url), 'utf8'));
  assert.deepEqual(discoverClaudeProfiles(fixture), [
    { instanceId: 'claudeA', configDir: '/profiles/a' },
    { instanceId: 'claudeB', configDir: '/profiles/b' },
  ]);
});

test('Antigravity skills go to the shared folder T3 links into every profile, once', () => {
  const settings = { providerInstances: { one: { driver: 'antigravity' }, two: { driver: 'antigravity' } } };
  assert.deepEqual(
    distributionTargets('/home/example', settings).filter(({ label }) => label.startsWith('antigravity')),
    [{ label: 'antigravity', directory: '/home/example/.gemini/config/skills' }],
  );
});

test('findSkills ships every bucket except misc and deprecated, including in-progress', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-findskills-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const bucket of ['engineering', 'productivity', 'in-progress', 'local', 'misc', 'deprecated']) {
    const skillDir = path.join(root, 'skills', bucket, `${bucket}-skill`);
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(path.join(skillDir, 'SKILL.md'), '# fixture\n');
  }
  assert.deepEqual(
    findSkills(root).map(({ name }) => name),
    ['engineering-skill', 'in-progress-skill', 'local-skill', 'productivity-skill'],
  );
});

test('distribution targets include OpenCode as a first-class harness home', () => {
  const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/settings.json', import.meta.url), 'utf8'));
  const targets = distributionTargets('/home/example', fixture);
  assert.deepEqual(targets.map(({ label }) => label), [
    'claude-code', 'codex', 'pi', 'opencode', 'claude:claudeA', 'claude:claudeB',
  ]);
  assert.equal(targets.find(({ label }) => label === 'opencode').directory, '/home/example/.config/opencode/skills');
});

test('copySkills installs skills without the skills CLI and replaces stale copies', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-copy-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const source = path.join(root, 'source');
  const target = path.join(root, 'target');
  for (const [bucket, name, body] of [['local', 'alpha', 'fresh alpha'], ['engineering', 'beta', 'beta body']]) {
    const directory = path.join(source, 'skills', bucket, name);
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(path.join(directory, 'SKILL.md'), body);
  }
  fs.mkdirSync(path.join(target, 'alpha'), { recursive: true });
  fs.writeFileSync(path.join(target, 'alpha', 'stale.txt'), 'old');
  fs.mkdirSync(path.join(target, 'keep'), { recursive: true });

  assert.deepEqual(copySkills(source, target, ['alpha', 'beta']), ['alpha', 'beta']);
  assert.equal(fs.readFileSync(path.join(target, 'alpha', 'SKILL.md'), 'utf8'), 'fresh alpha');
  assert.equal(fs.existsSync(path.join(target, 'alpha', 'stale.txt')), false);
  assert.equal(fs.readFileSync(path.join(target, 'beta', 'SKILL.md'), 'utf8'), 'beta body');
  assert.equal(fs.existsSync(path.join(target, 'keep')), true);
  assert.throws(() => copySkills(source, target, ['missing']), /Unknown skill: missing/);
});

test('duplicate detection reports matching names only', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-distribute-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const left = path.join(root, 'left');
  const right = path.join(root, 'right');
  fs.mkdirSync(left);
  fs.mkdirSync(right);
  fs.mkdirSync(path.join(left, 'one'));
  fs.mkdirSync(path.join(left, 'two'));
  fs.mkdirSync(path.join(right, 'two'));
  fs.mkdirSync(path.join(right, 'three'));
  assert.deepEqual(duplicateNames(left, right), ['two']);
});
