#!/usr/bin/env bash
# Start Kinora locally.
#
#   ./build.sh    next dev on port 3000; log in .run/web.log
#
# Safe to re-run: a running app is restarted.
# Stop with ./stop.sh.
set -euo pipefail
cd "$(dirname "$0")"

RUN_DIR=.run
APP_URL=http://localhost:3000
say() { printf '\033[1m==> %s\033[0m\n' "$1"; }
die() { printf '\033[31mError: %s\033[0m\n' "$1" >&2; exit 1; }

command -v node >/dev/null || die "Node.js is not installed."
command -v npm >/dev/null || die "npm is not installed."
command -v curl >/dev/null || die "curl is required."

# npm prints peer-dependency notices on every install, even when nothing changed.
# Install only when packages are missing or the lockfile is newer than the last install.
STAMP=node_modules/.kinora-deps-stamp
if [ ! -x node_modules/.bin/next ] || [ ! -f "$STAMP" ] || [ package-lock.json -nt "$STAMP" ]; then
  say "Installing dependencies"
  npm install --no-audit --no-fund --loglevel=error
  touch "$STAMP"
fi

if [ -f "$RUN_DIR/web.pid" ]; then
  say "Stopping the previous run first"
  ./stop.sh
fi

if lsof -iTCP:3000 -sTCP:LISTEN -n -P >/dev/null 2>&1; then
  die "Port 3000 is already in use. Free it and run ./build.sh again."
fi

mkdir -p "$RUN_DIR"
# Job control gives the server its own process group, so stop.sh can stop it with its children.
set -m
say "Starting Kinora (next dev, port 3000)"
(exec ./node_modules/.bin/next dev -p 3000) >"$RUN_DIR/web.log" 2>&1 &
echo $! >"$RUN_DIR/web.pid"
set +m

printf 'Waiting for %s ' "$APP_URL"
ready=0
for _ in $(seq 1 60); do
  if curl -fsS -o /dev/null --max-time 2 "$APP_URL" 2>/dev/null; then
    echo " ready"
    ready=1
    break
  fi
  if ! kill -0 "$(cat "$RUN_DIR/web.pid")" 2>/dev/null; then
    echo
    tail -n 30 "$RUN_DIR/web.log" >&2 || true
    die "Kinora exited during startup. Full log: $RUN_DIR/web.log"
  fi
  printf '.'
  sleep 1
done

if [ "$ready" -ne 1 ]; then
  echo
  tail -n 30 "$RUN_DIR/web.log" >&2 || true
  die "Kinora did not become ready. Full log: $RUN_DIR/web.log"
fi

cat <<EOF

Kinora is running.

  App     $APP_URL
  Studio  $APP_URL/app
  Log     $RUN_DIR/web.log

Stop with ./stop.sh
EOF
