#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git -C "$SCRIPT_DIR/../.." rev-parse --show-toplevel)"
MODE=dry-run
while (($#)); do
  case "$1" in
    --dry-run) MODE=dry-run; shift ;;
    --apply) MODE=apply; shift ;;
    -h|--help) printf 'Usage: release.sh [--dry-run | --apply]\n'; exit 0 ;;
    *) printf 'Unknown option: %s\n' "$1" >&2; exit 2 ;;
  esac
done

cd "$REPO_ROOT"
HEAD_SHA="$(git rev-parse HEAD)"
DATE="$(date +%F)"
TAG="live/$DATE"
number=0
while git show-ref --verify --quiet "refs/tags/$TAG"; do
  number=$((number + 1))
  TAG="live/$DATE-$number"
done

printf 'Release plan: tag %s at %s, install from GitHub, then verify all profiles.\n' "$TAG" "$HEAD_SHA"
if [[ "$MODE" == dry-run ]]; then
  printf 'Dry-run only. Planned commands: git tag %s %s; git push origin %s; install.sh --apply --ref %s; verify.sh %s\n' "$TAG" "$HEAD_SHA" "$TAG" "$TAG" "$TAG"
  exit 0
fi

git tag "$TAG" "$HEAD_SHA"
git push origin "$TAG"
"$SCRIPT_DIR/install.sh" --apply --ref "$TAG"
"$SCRIPT_DIR/verify.sh" "$TAG"
printf 'Release complete: %s (%s)\n' "$TAG" "$HEAD_SHA"
