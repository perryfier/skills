import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

// Runs the real install.sh in a throwaway home. Git rewrites the GitHub URL to a local fixture repo,
// so the test needs no network.
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-install-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = path.join(root, 'home');
  const repo = path.join(root, 'repo');
  const claudeProfile = path.join(root, 'claude-profile');
  for (const [bucket, name] of [['engineering', 'alpha'], ['local', 'beta'], ['in-progress', 'hidden-skill'], ['misc', 'unshipped']]) {
    const directory = path.join(repo, 'skills', bucket, name);
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(path.join(directory, 'SKILL.md'), `${name} body\n`);
  }
  fs.mkdirSync(path.join(repo, 'scripts/distribute'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'scripts/distribute/denylist.json'), JSON.stringify({ denylist: ['hidden-skill'] }));
  const git = (...args) => execFileSync('git', ['-C', repo, '-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args]);
  git('init', '--quiet', '--initial-branch=main');
  git('add', '.');
  git('commit', '--quiet', '-m', 'fixture');

  fs.mkdirSync(path.join(home, '.t3/userdata'), { recursive: true });
  const settings = path.join(home, '.t3/userdata/settings.json');
  fs.writeFileSync(settings, JSON.stringify({
    providerInstances: {
      claudeAgent: { driver: 'claudeAgent', environment: [{ name: 'CLAUDE_CONFIG_DIR', value: claudeProfile }] },
      codex: { driver: 'codex' },
      opencode: { driver: 'opencode' },
      antigravity: { driver: 'antigravity' },
    },
  }));
  // Claude keeps the account's own skills here; the installer must leave them alone.
  fs.mkdirSync(path.join(claudeProfile, 'skills/synced/account'), { recursive: true });
  fs.writeFileSync(path.join(claudeProfile, 'skills/synced/account/manifest.json'), '{}');

  const gitConfig = path.join(root, 'gitconfig');
  fs.writeFileSync(gitConfig, `[url "file://${repo}"]\n\tinsteadOf = https://github.com/example/skills.git\n`);
  // Only the tools the script needs, so a \`skills\` CLI on the host is not picked up.
  const bin = path.join(root, 'bin');
  fs.mkdirSync(bin);
  fs.symlinkSync(process.execPath, path.join(bin, 'node'));
  const env = {
    HOME: home,
    GIT_CONFIG_GLOBAL: gitConfig,
    SKILLS_REPOSITORY: 'example/skills',
    PATH: `${bin}:${process.env.PATH.split(':').filter((dir) => !fs.existsSync(path.join(dir, 'skills'))).join(':')}`,
  };
  const run = (...args) => spawnSync('bash', [path.join(here, 'install.sh'), ...args], { env, encoding: 'utf8' });
  const verify = () => spawnSync(process.execPath, [path.join(here, 'verify.mjs'), repo, settings, home], { encoding: 'utf8' });
  return { home, claudeProfile, run, verify };
}

test('install.sh dry run finishes and changes nothing', (t) => {
  const { home, run } = fixture(t);
  const result = run('--dry-run');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Dry-run only/);
  assert.equal(fs.existsSync(path.join(home, '.agents')), false);
});

test('install.sh --apply puts the shipped skills where each harness reads them', (t) => {
  const { home, claudeProfile, run, verify } = fixture(t);
  const result = run('--apply');
  assert.equal(result.status, 0, result.stderr);
  for (const directory of [
    path.join(claudeProfile, 'skills'),
    path.join(home, '.agents/skills'),
    path.join(home, '.config/opencode/skills'),
    path.join(home, '.gemini/config/skills'),
  ]) {
    assert.equal(fs.readFileSync(path.join(directory, 'alpha/SKILL.md'), 'utf8'), 'alpha body\n', directory);
    assert.equal(fs.existsSync(path.join(directory, 'beta/SKILL.md')), true, directory);
    assert.equal(fs.existsSync(path.join(directory, 'hidden-skill')), false, directory);
    assert.equal(fs.existsSync(path.join(directory, 'unshipped')), false, directory);
  }
  assert.equal(fs.existsSync(path.join(home, '.pi')), false, 'absent optional harness dir must not be created');
  assert.equal(fs.existsSync(path.join(claudeProfile, 'skills/synced/account/manifest.json')), true);
  const verified = verify();
  assert.equal(verified.status, 0, verified.stdout + verified.stderr);

  assert.equal(run('--apply').status, 0);
  const backups = fs.readdirSync(path.join(home, '.agents/backups'));
  assert.deepEqual(backups, [], 'a second run has nothing to back up');
});

test('install.sh --apply populates ~/.pi when ~/.pi already exists and verify catches missing skills', (t) => {
  const { home, run, verify } = fixture(t);
  fs.mkdirSync(path.join(home, '.pi'), { recursive: true });
  const result = run('--apply');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(path.join(home, '.pi/agent/skills/alpha/SKILL.md'), 'utf8'), 'alpha body\n');
  assert.equal(verify().status, 0);
  fs.rmSync(path.join(home, '.pi/agent/skills/alpha'), { force: true });
  assert.notEqual(verify().status, 0, 'verify must fail when plain-pi is missing a shipped skill');
});

test('install.sh --apply backs up denylisted skills without leaving dangling symlinks', (t) => {
  const { home, run, verify } = fixture(t);
  fs.mkdirSync(path.join(home, '.pi/agent/skills'), { recursive: true });
  fs.mkdirSync(path.join(home, '.agents/skills/hidden-skill'), { recursive: true });
  fs.writeFileSync(path.join(home, '.agents/skills/hidden-skill/SKILL.md'), 'old hidden\n');
  fs.mkdirSync(path.join(home, '.config/opencode/skills'), { recursive: true });
  fs.mkdirSync(path.join(home, '.gemini/config/skills'), { recursive: true });
  for (const dir of [
    path.join(home, '.pi/agent/skills'),
    path.join(home, '.config/opencode/skills'),
    path.join(home, '.gemini/config/skills'),
  ]) {
    fs.symlinkSync(path.join(home, '.agents/skills/hidden-skill'), path.join(dir, 'hidden-skill'));
  }
  const result = run('--apply');
  assert.equal(result.status, 0, result.stderr);
  for (const dir of [
    path.join(home, '.agents/skills'),
    path.join(home, '.pi/agent/skills'),
    path.join(home, '.config/opencode/skills'),
    path.join(home, '.gemini/config/skills'),
  ]) {
    assert.throws(() => fs.lstatSync(path.join(dir, 'hidden-skill')), /ENOENT/, `stale link or dir left in ${dir}`);
  }
  assert.equal(verify().status, 0);
});

test('install.sh and verify.sh preserve SSH origin when SKILLS_REPOSITORY is unset', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-ssh-origin-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = path.join(root, 'home');
  const repo = path.join(root, 'repo');
  fs.mkdirSync(path.join(repo, 'skills/local/alpha'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'skills/local/alpha/SKILL.md'), 'alpha\n');
  fs.cpSync(here, path.join(repo, 'scripts/distribute'), { recursive: true });
  const git = (...args) => execFileSync('git', ['-C', repo, '-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args]);
  git('init', '--quiet', '--initial-branch=main');
  git('remote', 'add', 'origin', 'git@github.com:example/ssh-only-skills.git');
  git('add', '.');
  git('commit', '--quiet', '-m', 'ssh fixture');

  fs.mkdirSync(path.join(home, '.t3/userdata'), { recursive: true });
  fs.writeFileSync(path.join(home, '.t3/userdata/settings.json'), JSON.stringify({ providerInstances: {} }));

  // Rewrite ONLY the SSH URL to the local fixture; an HTTPS clone would fail.
  const gitConfig = path.join(root, 'gitconfig');
  fs.writeFileSync(gitConfig, `[url "file://${repo}"]\n\tinsteadOf = git@github.com:example/ssh-only-skills.git\n`);
  const bin = path.join(root, 'bin');
  fs.mkdirSync(bin);
  fs.symlinkSync(process.execPath, path.join(bin, 'node'));
  const env = {
    HOME: home,
    GIT_CONFIG_GLOBAL: gitConfig,
    PATH: `${bin}:${process.env.PATH.split(':').filter((dir) => !fs.existsSync(path.join(dir, 'skills'))).join(':')}`,
  };
  const dryRun = spawnSync('bash', [path.join(repo, 'scripts/distribute/install.sh'), '--dry-run'], { env, encoding: 'utf8' });
  assert.equal(dryRun.status, 0, dryRun.stderr);
  assert.match(dryRun.stdout, /example\/ssh-only-skills@main/);

  const applied = spawnSync('bash', [path.join(repo, 'scripts/distribute/install.sh'), '--apply'], { env, encoding: 'utf8' });
  assert.equal(applied.status, 0, applied.stderr);

  const verified = spawnSync('bash', [path.join(repo, 'scripts/distribute/verify.sh'), 'main'], { env, encoding: 'utf8' });
  assert.equal(verified.status, 0, verified.stdout + verified.stderr);
});
