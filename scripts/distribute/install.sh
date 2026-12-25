#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git -C "$SCRIPT_DIR/../.." rev-parse --show-toplevel)"
HOME_DIR="${HOME:?HOME must be set}"
SETTINGS="$HOME_DIR/.t3/userdata/settings.json"
REF=main
MODE=dry-run

usage() {
  cat <<'EOF'
Usage: install.sh [--dry-run | --apply] [--ref REF]

Default mode is --dry-run. --apply changes harness skill directories and, when
the skills CLI is present, its lock file, making a backup first. When the CLI is
missing (for example on a phone sandbox) it copies the skills directly instead.
EOF
}

while (($#)); do
  case "$1" in
    --dry-run) MODE=dry-run; shift ;;
    --apply) MODE=apply; shift ;;
    --ref) (($# >= 2)) || { usage >&2; exit 2; }; REF="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) printf 'Unknown option: %s\n' "$1" >&2; usage >&2; exit 2 ;;
  esac
done

for command in git node; do
  command -v "$command" >/dev/null || { printf 'Required command not found: %s\n' "$command" >&2; exit 1; }
done
HAS_SKILLS_CLI=0
if command -v skills >/dev/null; then HAS_SKILLS_CLI=1; fi
[[ -r "$SETTINGS" ]] || { printf 'Missing T3 settings file: %s\n' "$SETTINGS" >&2; exit 1; }

TMP_DIR="$(mktemp -d)"
cleanup() { rm -rf -- "$TMP_DIR"; }
trap cleanup EXIT
SOURCE_DIR="$TMP_DIR/source"
source "$SCRIPT_DIR/source.sh"
CLONE_URL=$(distribution_clone_url)
export SKILLS_REPOSITORY
SKILLS_REPOSITORY=$(distribution_source)
clone_env=(GIT_TERMINAL_PROMPT=0)
if [[ -z "${GIT_SSH_COMMAND:-}" ]] && [[ -z "$(git config --get core.sshCommand 2>/dev/null || true)" ]]; then
  clone_env+=(GIT_SSH_COMMAND="ssh -o BatchMode=yes")
fi
if ! env "${clone_env[@]}" git clone --quiet --depth 1 --single-branch --branch "$REF" "$CLONE_URL" "$SOURCE_DIR"; then
  printf 'Failed to clone %s@%s. For a private repo, check `gh auth status` (git credential helper) or SSH access.\n' "$SKILLS_REPOSITORY" "$REF" >&2
  exit 1
fi
DEPLOYED_SHA="$(git -C "$SOURCE_DIR" rev-parse HEAD)"

DISTRIBUTE_MODE="$MODE" DISTRIBUTE_REF="$REF" DEPLOYED_SHA="$DEPLOYED_SHA" HAS_SKILLS_CLI="$HAS_SKILLS_CLI" node --input-type=module - "$SCRIPT_DIR/lib.mjs" "$SOURCE_DIR" "$SETTINGS" "$HOME_DIR" <<'NODE'
import fs from 'node:fs';
import path from 'node:path';
const [{ findSkills, treeHash, discoverClaudeProfiles, distributionTargets, duplicateNames, listSkillEntries }] = await Promise.all([
  import(process.argv[2]),
]);
const [source, settingsPath, home] = process.argv.slice(3);
const expected = findSkills(source);
const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
const claude = discoverClaudeProfiles(settings);
const targets = distributionTargets(home, settings);
console.log(`Mode: ${process.env.DISTRIBUTE_MODE}; source: ${process.env.SKILLS_REPOSITORY}@${process.env.DISTRIBUTE_REF} (${process.env.DEPLOYED_SHA}); expected skills: ${expected.length}; skills CLI: ${process.env.HAS_SKILLS_CLI === '1' ? 'yes' : 'no (direct copy)'}`);
console.log('Planned counts by harness:');
for (const { label, directory: target } of targets) {
  let add = 0;
  let replace = 0;
  for (const skill of expected) {
    const current = treeHash(path.join(target, skill.name));
    if (current === null) add++;
    else if (current !== treeHash(skill.directory)) replace++;
  }
  let backup = 0;
  if (label === 'codex') backup = duplicateNames(path.join(home, '.codex/skills'), path.join(home, '.agents/skills')).length +
    listSkillEntries(path.join(home, '.agents/skills')).filter(({ name }) => !expected.some((skill) => skill.name === name)).length;
  else if (label === 'kiro-cli') backup = duplicateNames(target, path.join(home, '.agents/skills')).length;
  else {
    backup = listSkillEntries(target).filter(({ name }) => !expected.some((skill) => skill.name === name)).length;
  }
  console.log(`  ${label}: add=${add} replace=${replace} backup=${backup}`);
}
const existingDupes = {
  codex: duplicateNames(path.join(home, '.codex/skills'), path.join(home, '.agents/skills')),
  kiro: duplicateNames(path.join(home, '.kiro/skills'), path.join(home, '.agents/skills')),
};
console.log(`Existing duplicate entries to back up: codex=${existingDupes.codex.length}, kiro=${existingDupes.kiro.length}`);
console.log(`Claude profiles discovered from settings.json: ${claude.length}`);
NODE

if [[ "$MODE" == dry-run ]]; then
  if (( HAS_SKILLS_CLI )); then
    printf 'CLI plan: skills add %s@%s --global --yes --force --full-depth --agent claude-code --agent codex --skill <each expected skill> (Codex, Copilot and Kiro also read ~/.agents/skills)\n' "$SKILLS_REPOSITORY" "$REF"
  else
    printf 'No skills CLI on PATH: plan copies %s@%s directly into ~/.agents/skills and ~/.claude/skills, then links the remaining harnesses.\n' "$SKILLS_REPOSITORY" "$REF"
  fi
  printf 'Additional links: Pi, OpenCode (~/.config/opencode/skills), and Antigravity (~/.gemini/config/skills). Codex and Kiro duplicates, existing Pi, OpenCode and Antigravity entries that are not our links, and the global lock file will be backed up before replacement.\n'
  printf 'Dry-run only. No harness directories, lock files, or tags were changed.\n'
  exit 0
fi

# Load all names from the GitHub checkout for safe argument handling.
mapfile -t SKILLS < <(node --input-type=module -e 'import(process.argv[1]).then(({findSkills}) => findSkills(process.argv[2]).forEach(({name}) => console.log(name)))' "$SCRIPT_DIR/lib.mjs" "$SOURCE_DIR")
mapfile -t CLAUDE_CONFIG_DIRS < <(node --input-type=module - "$SCRIPT_DIR/lib.mjs" "$SETTINGS" <<'NODE'
import fs from 'node:fs';
const [{ discoverClaudeProfiles }] = await Promise.all([import(process.argv[2])]);
for (const profile of discoverClaudeProfiles(JSON.parse(fs.readFileSync(process.argv[3], 'utf8')))) console.log(profile.configDir);
NODE
)
mapfile -t LINK_TARGETS < <(node --input-type=module - "$SCRIPT_DIR/lib.mjs" "$SETTINGS" "$HOME_DIR" <<'NODE'
import fs from 'node:fs';
const [{ distributionTargets }] = await Promise.all([import(process.argv[2])]);
const settings = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
for (const { label, directory } of distributionTargets(process.argv[4], settings)) {
  if (['pi', 'opencode', 'antigravity'].includes(label)) console.log(`${label}\t${directory}`);
}
NODE
)

TS="$(date -u +%Y%m%dT%H%M%SZ)"
base_ts="$TS"
suffix=0
while [[ -e "$HOME_DIR/.agents/backups/skills-$TS" ]]; do
  suffix=$((suffix + 1))
  TS="$base_ts-$suffix"
done
BACKUP_DIR="$HOME_DIR/.agents/backups/skills-$TS"
backup_duplicates() {
  local source_dir="$1" canonical="$2" label="$3" name destination
  [[ -d "$source_dir" && -d "$canonical" ]] || return 0
  while IFS= read -r name; do
    [[ -n "$name" ]] || continue
    [[ "$name" == synced || "$name" == .trash || "$name" == .system || "$name" == builtin ]] && continue
    destination="$BACKUP_DIR/$label/$name"
    mkdir -p -- "$(dirname -- "$destination")"
    if [[ -e "$destination" || -L "$destination" ]]; then destination="$destination-$TS"; fi
    mv -- "$source_dir/$name" "$destination"
    printf 'Backed up duplicate %s/%s to %s\n' "$label" "$name" "$destination"
  done < <(node --input-type=module -e 'import(process.argv[1]).then(({duplicateNames}) => duplicateNames(process.argv[2], process.argv[3]).forEach((name) => console.log(name)))' "$SCRIPT_DIR/lib.mjs" "$source_dir" "$canonical")
}

backup_unexpected() {
  local source_dir="$1" label="$2" name destination allowed expected_name
  [[ -d "$source_dir" ]] || return 0
  while IFS= read -r name; do
    [[ -n "$name" ]] || continue
    [[ "$name" == synced || "$name" == .trash || "$name" == .system || "$name" == builtin ]] && continue
    allowed=0
    for expected_name in "${SKILLS[@]}"; do
      if [[ "$name" == "$expected_name" ]]; then allowed=1; break; fi
    done
    ((allowed)) && continue
    destination="$BACKUP_DIR/$label/$name"
    mkdir -p -- "$(dirname -- "$destination")"
    if [[ -e "$destination" || -L "$destination" ]]; then destination="$destination-$TS"; fi
    mv -- "$source_dir/$name" "$destination"
    printf 'Backed up stale skill %s/%s to %s\n' "$label" "$name" "$destination"
  done < <(node --input-type=module -e 'import(process.argv[1]).then(({listSkillEntries}) => listSkillEntries(process.argv[2]).forEach(({name}) => console.log(name)))' "$SCRIPT_DIR/lib.mjs" "$source_dir")
}

mkdir -p "$HOME_DIR/.agents/backups"
if [[ -f "$HOME_DIR/.agents/.skill-lock.json" ]]; then
  mkdir -p "$BACKUP_DIR"
  cp -p -- "$HOME_DIR/.agents/.skill-lock.json" "$BACKUP_DIR/.skill-lock.json"
  printf 'Backed up global lock file to %s/.skill-lock.json\n' "$BACKUP_DIR"
fi

if (( HAS_SKILLS_CLI )); then
  skills_token="${GITHUB_TOKEN:-${GH_TOKEN:-}}"
  if [[ -z "$skills_token" ]] && command -v gh >/dev/null; then
    skills_token="$(gh auth token 2>/dev/null || true)"
  fi
  cli_args=(--global --yes --force --full-depth)
  for agent in claude-code codex; do cli_args+=(--agent "$agent"); done
  for skill in "${SKILLS[@]}"; do cli_args+=(--skill "$skill"); done
  printf 'Installing fork skills from %s@%s for global agent targets\n' "$SKILLS_REPOSITORY" "$REF"
  # Unset CLAUDE_CONFIG_DIR so the plain run targets ~/.claude, not the caller's T3 profile.
  # Export auth tokens in a subshell so they never appear in argv.
  (
    unset XDG_STATE_HOME CLAUDE_CONFIG_DIR
    if [[ -n "$skills_token" ]]; then
      export GITHUB_TOKEN="$skills_token" GH_TOKEN="$skills_token"
    fi
    DISABLE_TELEMETRY=1 skills add "$SKILLS_REPOSITORY@$REF" "${cli_args[@]}"
  )

  for config_dir in "${CLAUDE_CONFIG_DIRS[@]}"; do
    profile_args=(--global --yes --force --full-depth --agent claude-code)
    for skill in "${SKILLS[@]}"; do profile_args+=(--skill "$skill"); done
    printf 'Installing fork skills to Claude profile %s\n' "$config_dir"
    (
      unset XDG_STATE_HOME
      export CLAUDE_CONFIG_DIR="$config_dir"
      if [[ -n "$skills_token" ]]; then
        export GITHUB_TOKEN="$skills_token" GH_TOKEN="$skills_token"
      fi
      DISABLE_TELEMETRY=1 skills add "$SKILLS_REPOSITORY@$REF" "${profile_args[@]}"
    )
  done
  unset skills_token
else
  printf 'skills CLI not found on PATH; copying fork skills directly from %s@%s\n' "$SKILLS_REPOSITORY" "$REF"
  copy_skills_direct() {
    local target="$1"
    node --input-type=module - "$SCRIPT_DIR/lib.mjs" "$SOURCE_DIR" "$target" "${SKILLS[@]}" <<'NODE'
const [{ copySkills }] = await Promise.all([import(process.argv[2])]);
const [source, target, ...names] = process.argv.slice(3);
copySkills(source, target, names);
console.log(`Copied ${names.length} skills to ${target}`);
NODE
  }
  copy_skills_direct "$HOME_DIR/.agents/skills"
  copy_skills_direct "$HOME_DIR/.claude/skills"
  for config_dir in "${CLAUDE_CONFIG_DIRS[@]}"; do copy_skills_direct "$config_dir/skills"; done
fi

# Codex and Kiro also read ~/.agents/skills, now populated. Back up old copies that would duplicate names.
# link_skills below backs up old OpenCode copies, and leaves its own links alone on a second run.
backup_duplicates "$HOME_DIR/.codex/skills" "$HOME_DIR/.agents/skills" codex
backup_duplicates "$HOME_DIR/.kiro/skills" "$HOME_DIR/.agents/skills" kiro

# Pi, OpenCode and Antigravity are not reliably covered by the skills CLI's global layout.
link_skills() {
  local target="$1" label="$2" name source destination
  mkdir -p -- "$target"
  for skill in "${SKILLS[@]}"; do
    source="$HOME_DIR/.agents/skills/$skill"
    destination="$target/$skill"
    if [[ -e "$destination" || -L "$destination" ]]; then
      if [[ -L "$destination" && "$(readlink -- "$destination")" == "$source" ]]; then continue; fi
      mkdir -p -- "$BACKUP_DIR/$label"
      mv -- "$destination" "$BACKUP_DIR/$label/$skill"
    fi
    ln -s -- "$source" "$destination"
  done
}
for target_entry in "${LINK_TARGETS[@]}"; do
  IFS=$'\t' read -r target_label target_dir <<< "$target_entry"
  link_skills "$target_dir" "$target_label"
done

# Preserve skill folders from older installs that this fork no longer ships.
# Clean linked harness directories before ~/.agents/skills so symlinks into
# ~/.agents/skills are backed up cleanly instead of dangling.
for target_entry in "${LINK_TARGETS[@]}"; do
  IFS=$'\t' read -r target_label target_dir <<< "$target_entry"
  backup_unexpected "$target_dir" "$target_label"
done
for config_dir in "${CLAUDE_CONFIG_DIRS[@]}"; do
  backup_unexpected "$config_dir/skills" "claude/$(basename "$(dirname "$config_dir")")"
done
for skill_dir in "$HOME_DIR/.claude/skills" "$HOME_DIR/.codex/skills" \
  "$HOME_DIR/.kiro/skills" "$HOME_DIR/.agents/skills"; do
  backup_unexpected "$skill_dir" "$(basename "$(dirname "$skill_dir")")"
done

# Matching skills have been reinstalled from the fork. Remove any remaining
# lock entries that still point at the upstream repository.
node - "$HOME_DIR/.agents/.skill-lock.json" <<'NODE'
const fs = require('node:fs');
const lockPath = process.argv[2];
if (fs.existsSync(lockPath)) {
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  for (const [name, entry] of Object.entries(lock.skills ?? {})) {
    if (String(entry.source ?? '').includes('mattpocock/skills')) delete lock.skills[name];
  }
  const temporary = `${lockPath}.tmp-${process.pid}`;
  fs.writeFileSync(temporary, `${JSON.stringify(lock, null, 2)}\n`);
  fs.renameSync(temporary, lockPath);
}
NODE

printf 'Install complete for %s@%s. Backups: %s\n' "$SKILLS_REPOSITORY" "$REF" "$BACKUP_DIR"
printf 'Skills load when a harness starts: restart any open session to pick them up.\n'
