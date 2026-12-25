#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
HOME_DIR="${HOME:?HOME must be set}"
SETTINGS="$HOME_DIR/.t3/userdata/settings.json"
REF="${1:-main}"
TMP_DIR="$(mktemp -d)"
trap 'find "$TMP_DIR" -depth -delete' EXIT

command -v git >/dev/null
command -v node >/dev/null
[[ -r "$SETTINGS" ]] || { printf 'Missing T3 settings file: %s\n' "$SETTINGS" >&2; exit 1; }
source "$SCRIPT_DIR/source.sh"
CLONE_URL=$(distribution_clone_url)
export SKILLS_REPOSITORY
SKILLS_REPOSITORY=$(distribution_source)
clone_env=(GIT_TERMINAL_PROMPT=0)
if [[ -z "${GIT_SSH_COMMAND:-}" ]] && [[ -z "$(git config --get core.sshCommand 2>/dev/null || true)" ]]; then
  clone_env+=(GIT_SSH_COMMAND="ssh -o BatchMode=yes")
fi
if ! env "${clone_env[@]}" git clone --quiet --depth 1 --single-branch --branch "$REF" "$CLONE_URL" "$TMP_DIR/source"; then
  printf 'Failed to clone %s@%s. For a private repo, check `gh auth status` (git credential helper) or SSH access.\n' "$SKILLS_REPOSITORY" "$REF" >&2
  exit 1
fi
printf 'Verifying profiles against %s@%s (%s)\n' "$SKILLS_REPOSITORY" "$REF" "$(git -C "$TMP_DIR/source" rev-parse --short HEAD)"
node "$SCRIPT_DIR/verify.mjs" "$TMP_DIR/source" "$SETTINGS" "$HOME_DIR"
