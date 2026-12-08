#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
MODE=dry-run
while (($#)); do
  case "$1" in
    --dry-run) MODE=dry-run; shift ;;
    --apply) MODE=apply; shift ;;
    -h|--help) printf 'Usage: rollback.sh [--dry-run | --apply]\n'; exit 0 ;;
    *) printf 'Unknown option: %s\n' "$1" >&2; exit 2 ;;
  esac
done

mapfile -t LIVE_TAGS < <(git ls-remote --tags --refs origin 'refs/tags/live/*' | sed 's#.*refs/tags/##' | sort -V -r)
if ((${#LIVE_TAGS[@]} < 2)); then
  printf 'Rollback needs at least two live/* tags on origin.\n' >&2
  exit 1
fi
CURRENT="${LIVE_TAGS[0]}"
PREVIOUS="${LIVE_TAGS[1]}"
printf 'Rollback plan: reinstall %s, previous to %s.\n' "$PREVIOUS" "$CURRENT"
if [[ "$MODE" == dry-run ]]; then
  printf 'Dry-run only. Planned commands: install.sh --apply --ref %s; verify.sh %s\n' "$PREVIOUS" "$PREVIOUS"
  exit 0
fi

"$SCRIPT_DIR/install.sh" --apply --ref "$PREVIOUS"
"$SCRIPT_DIR/verify.sh" "$PREVIOUS"
printf 'Rollback complete: %s\n' "$PREVIOUS"
