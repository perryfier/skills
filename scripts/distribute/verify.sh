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
git clone --quiet --depth 1 --single-branch --branch "$REF" https://github.com/perryfier/skills.git "$TMP_DIR/source"
printf 'Verifying profiles against perryfier/skills@%s (%s)\n' "$REF" "$(git -C "$TMP_DIR/source" rev-parse --short HEAD)"
node "$SCRIPT_DIR/verify.mjs" "$TMP_DIR/source" "$SETTINGS" "$HOME_DIR"
