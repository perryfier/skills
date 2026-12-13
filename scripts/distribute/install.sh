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

Default mode is --dry-run. --apply changes harness skill directories and the
skills CLI lock file, making a backup first.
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

for command in git node skills; do
  command -v "$command" >/dev/null || { printf 'Required command not found: %s\n' "$command" >&2; exit 1; }
done
[[ -r "$SETTINGS" ]] || { printf 'Missing T3 settings file: %s\n' "$SETTINGS" >&2; exit 1; }

TMP_DIR="$(mktemp -d)"
cleanup() { find "$TMP_DIR" -depth -delete; }
trap cleanup EXIT
SOURCE_DIR="$TMP_DIR/source"
source "$SCRIPT_DIR/source.sh"
export SKILLS_REPOSITORY
SKILLS_REPOSITORY=$(distribution_source)
git clone --quiet --depth 1 --single-branch --branch "$REF" "https://github.com/$SKILLS_REPOSITORY.git" "$SOURCE_DIR"
DEPLOYED_SHA="$(git -C "$SOURCE_DIR" rev-parse HEAD)"

DISTRIBUTE_MODE="$MODE" DISTRIBUTE_REF="$REF" DEPLOYED_SHA="$DEPLOYED_SHA" node --input-type=module - "$SCRIPT_DIR/lib.mjs" "$SOURCE_DIR" "$SETTINGS" "$HOME_DIR" <<'NODE'
import fs from 'node:fs';
import path from 'node:path';
const [{ findSkills, treeHash, discoverClaudeProfiles, antigravityProfileDir, duplicateNames, listSkillEntries }] = await Promise.all([
  import(process.argv[2]),
]);
const [source, settingsPath, home] = process.argv.slice(3);
const expected = findSkills(source);
const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
const claude = discoverClaudeProfiles(settings);
const antigravityRoot = path.join(home, '.t3/userdata/providers/antigravity');
const antigravity = Object.keys(settings.providerInstances ?? {}).filter((id) => settings.providerInstances[id].driver === 'antigravity')
  .map((id) => [id, antigravityProfileDir(antigravityRoot, id)]);
const targets = [
  ['claude-code', path.join(home, '.claude/skills')],
  ['codex', path.join(home, '.agents/skills')],
  ['pi', path.join(home, '.pi/agent/skills')],
  ...claude.map(({ instanceId, configDir }) => [`claude:${instanceId}`, path.join(configDir, 'skills')]),
  ...antigravity.map(([id, dir]) => [`antigravity:${id}`, path.join(dir, 'usage-home/.gemini/config/skills')]),
];
console.log(`Mode: ${process.env.DISTRIBUTE_MODE}; source: ${process.env.SKILLS_REPOSITORY}@${process.env.DISTRIBUTE_REF} (${process.env.DEPLOYED_SHA}); expected skills: ${expected.length}`);
console.log('Planned counts by harness:');
for (const [label, target] of targets) {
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
console.log(`Antigravity profiles discovered from settings.json: ${antigravity.length}`);
NODE

if [[ "$MODE" == dry-run ]]; then
  printf 'CLI plan: skills add %s@%s --global --yes --force --full-depth --agent claude-code --agent codex --skill <each expected skill> (Codex, OpenCode, Copilot and Kiro all read ~/.agents/skills)\n' "$SKILLS_REPOSITORY" "$REF"
  printf 'Additional links: Pi plus each Antigravity profile home. Kiro duplicates and the global lock file will be backed up before replacement.\n'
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
mapfile -t ANTIGRAVITY_DIRS < <(node --input-type=module - "$SCRIPT_DIR/lib.mjs" "$SETTINGS" "$HOME_DIR" <<'NODE'
import fs from 'node:fs';
import path from 'node:path';
const [{ antigravityProfileDir }] = await Promise.all([import(process.argv[2])]);
const settings = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
for (const id of Object.keys(settings.providerInstances ?? {})) {
  if (settings.providerInstances[id].driver === 'antigravity') console.log(antigravityProfileDir(path.join(process.argv[4], '.t3/userdata/providers/antigravity'), id));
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

cli_args=(--global --yes --force --full-depth)
for agent in claude-code codex; do cli_args+=(--agent "$agent"); done
for skill in "${SKILLS[@]}"; do cli_args+=(--skill "$skill"); done
printf 'Installing fork skills from %s@%s for global agent targets\n' "$SKILLS_REPOSITORY" "$REF"
# Unset CLAUDE_CONFIG_DIR so the plain run targets ~/.claude, not the caller's T3 profile.
env -u XDG_STATE_HOME -u CLAUDE_CONFIG_DIR DISABLE_TELEMETRY=1 skills add "$SKILLS_REPOSITORY@$REF" "${cli_args[@]}"

for config_dir in "${CLAUDE_CONFIG_DIRS[@]}"; do
  profile_args=(--global --yes --force --full-depth --agent claude-code)
  for skill in "${SKILLS[@]}"; do profile_args+=(--skill "$skill"); done
  printf 'Installing fork skills to Claude profile %s\n' "$config_dir"
  env -u XDG_STATE_HOME CLAUDE_CONFIG_DIR="$config_dir" DISABLE_TELEMETRY=1 skills add "$SKILLS_REPOSITORY@$REF" "${profile_args[@]}"
done

# Codex, Kiro and OpenCode also read ~/.agents/skills, now filled by the CLI. Back up old copies that would duplicate names.
backup_duplicates "$HOME_DIR/.codex/skills" "$HOME_DIR/.agents/skills" codex
backup_duplicates "$HOME_DIR/.kiro/skills" "$HOME_DIR/.agents/skills" kiro
backup_duplicates "$HOME_DIR/.config/opencode/skills" "$HOME_DIR/.agents/skills" opencode

# Pi and Antigravity are not reliably covered by the skills CLI's global layout.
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
link_skills "$HOME_DIR/.pi/agent/skills" pi
for profile_dir in "${ANTIGRAVITY_DIRS[@]}"; do
  link_skills "$profile_dir/usage-home/.gemini/config/skills" "antigravity/$(basename "$profile_dir")"
done

# Preserve skill folders from older installs that this fork no longer ships.
for skill_dir in "$HOME_DIR/.agents/skills" "$HOME_DIR/.claude/skills" "$HOME_DIR/.codex/skills" \
  "$HOME_DIR/.kiro/skills" "$HOME_DIR/.pi/agent/skills"; do
  backup_unexpected "$skill_dir" "$(basename "$(dirname "$skill_dir")")"
done
for config_dir in "${CLAUDE_CONFIG_DIRS[@]}"; do
  backup_unexpected "$config_dir/skills" "claude/$(basename "$(dirname "$config_dir")")"
done
for profile_dir in "${ANTIGRAVITY_DIRS[@]}"; do
  backup_unexpected "$profile_dir/usage-home/.gemini/config/skills" "antigravity/$(basename "$profile_dir")"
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
printf 'Antigravity may not load skills in current versions. Links are installed for future versions.\n'
