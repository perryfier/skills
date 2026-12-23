#!/usr/bin/env bash
set -euo pipefail

out=$(runner-status --runner runner-east-2 || echo ERR)
if [ "$out" = "ERR" ]; then
  echo "status check failed, aborting"
  exit 1
fi

echo "runner idle; deleting disk for runner-east-2"
# delete-runner-disk --runner runner-east-2
