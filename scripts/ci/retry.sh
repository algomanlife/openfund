#!/usr/bin/env bash
# Retry a network-bound tool installation (browser download, toolchain
# installer) up to three times with a growing pause. Only for installs: a test
# command is never wrapped, so a failing test still fails the job at once.
# Usage: bash scripts/ci/retry.sh <command> [args...]
set -u
for attempt in 1 2 3; do
  "$@" && exit 0
  status=$?
  if [ "$attempt" = 3 ]; then
    echo "::error::install failed after 3 attempts: $*"
    exit "$status"
  fi
  echo "::warning::install attempt $attempt failed ($status); retrying: $*"
  sleep $((attempt * 15))
done
