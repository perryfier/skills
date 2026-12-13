import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { antigravityProfileDir, discoverClaudeProfiles, duplicateNames } from './lib.mjs';

test('Claude config paths come only from Claude provider instances in fixture settings.json', () => {
  const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/settings.json', import.meta.url), 'utf8'));
  assert.deepEqual(discoverClaudeProfiles(fixture), [
    { instanceId: 'claudeA', configDir: '/profiles/a' },
    { instanceId: 'claudeB', configDir: '/profiles/b' },
  ]);
});

test('Antigravity profile home is keyed by the SHA-256 of its instance ID', () => {
  assert.equal(
    antigravityProfileDir('/providers/antigravity', 'example-profile'),
    '/providers/antigravity/922b86f93edb6be8944bb4b360be71abdf14769e683851ac848067a216143b6d',
  );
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
