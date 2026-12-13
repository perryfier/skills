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
export SKILLS_REPOSITORY
SKILLS_REPOSITORY=$(distribution_source)
git clone --quiet --depth 1 --single-branch --branch "$REF" "https://github.com/$SKILLS_REPOSITORY.git" "$TMP_DIR/source"
printf 'Verifying profiles against %s@%s (%s)\n' "$SKILLS_REPOSITORY" "$REF" "$(git -C "$TMP_DIR/source" rev-parse --short HEAD)"
node "$SCRIPT_DIR/verify.mjs" "$TMP_DIR/source" "$SETTINGS" "$HOME_DIR"
