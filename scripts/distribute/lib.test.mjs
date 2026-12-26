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

test('findSkills honors reversible denylist.json unless includeDenylisted is set', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-denylist-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [bucket, name] of [['engineering', 'kept'], ['in-progress', 'hidden-one'], ['local', 'local-kept']]) {
    const skillDir = path.join(root, 'skills', bucket, name);
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(path.join(skillDir, 'SKILL.md'), '# fixture\n');
  }
  fs.mkdirSync(path.join(root, 'scripts/distribute'), { recursive: true });
  fs.writeFileSync(path.join(root, 'scripts/distribute/denylist.json'), JSON.stringify({ denylist: ['hidden-one'] }));
  assert.deepEqual(findSkills(root, { includeDenylisted: false }).map(({ name }) => name), ['kept', 'local-kept']);
  assert.deepEqual(findSkills(root, { includeDenylisted: true }).map(({ name }) => name), ['hidden-one', 'kept', 'local-kept']);
});

test('distribution targets skip absent optional harnesses and include present or configured ones', (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-targets-test-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/settings.json', import.meta.url), 'utf8'));
  const minimal = distributionTargets(home, fixture);
  assert.deepEqual(minimal.map(({ label }) => label), [
    'claude-code', 'codex', 'claude:claudeA', 'claude:claudeB',
  ]);

  fs.mkdirSync(path.join(home, '.pi'), { recursive: true });
  fs.mkdirSync(path.join(home, '.config/opencode'), { recursive: true });
  const withDirs = distributionTargets(home, fixture);
  assert.deepEqual(withDirs.map(({ label }) => label), [
    'claude-code', 'codex', 'pi', 'opencode', 'claude:claudeA', 'claude:claudeB',
  ]);
  assert.equal(withDirs.find(({ label }) => label === 'opencode').directory, path.join(home, '.config/opencode/skills'));

  const bySettings = distributionTargets(path.join(home, 'empty-home'), {
    providerInstances: {
      opencode: { driver: 'opencode' },
      pi: { driver: 'pi' },
    },
  });
  assert.deepEqual(bySettings.map(({ label }) => label), [
    'claude-code', 'codex', 'pi', 'opencode',
  ]);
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
