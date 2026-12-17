#!/usr/bin/env bash
# Stop Kinora (the next dev server started by ./build.sh).
#
#   ./stop.sh
set -euo pipefail
cd "$(dirname "$0")"

RUN_DIR=.run
say() { printf '\033[1m==> %s\033[0m\n' "$1"; }

file="$RUN_DIR/web.pid"
if [ ! -f "$file" ]; then
  say "Kinora is not running"
  exit 0
fi

pid=$(cat "$file")
if kill -0 "$pid" 2>/dev/null; then
  say "Stopping Kinora (pid $pid)"
  # build.sh starts the server as its own process group leader.
  kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
  for _ in $(seq 1 20); do
    kill -0 "$pid" 2>/dev/null || break
    sleep 0.5
  done
  if kill -0 "$pid" 2>/dev/null; then
    kill -KILL -- "-$pid" 2>/dev/null || kill -KILL "$pid" 2>/dev/null || true
  fi
fi
rm -f "$file"

say "Stopped"
