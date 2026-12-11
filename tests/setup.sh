#!/usr/bin/env bash
# One-time setup for the tests:  bash tests/setup.sh
# The tests read the project from the paths the original chat used:
#   /mnt/user-data/outputs/speed-test.html , /mnt/user-data/outputs/tz_sync.py , /mnt/user-data/uploads/speed-test.ico
# Files that already exist there are never overwritten (so your working copy is safe).
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(dirname "$HERE")"
mkdir -p /mnt/user-data/outputs /mnt/user-data/uploads
for f in speed-test.html tz_sync.py; do [ -e "/mnt/user-data/outputs/$f" ] || cp "$ROOT/$f" "/mnt/user-data/outputs/$f"; done
[ -e /mnt/user-data/uploads/speed-test.ico ] || cp "$ROOT/speed-test.ico" /mnt/user-data/uploads/speed-test.ico 2>/dev/null || [ -e /mnt/user-data/outputs/speed-test.ico ] || cp "$ROOT/speed-test.ico" /mnt/user-data/outputs/speed-test.ico   # uploads may be read-only: fall back to outputs (dl2.js reads either)
cd "$HERE/node"
[ -f package.json ] || npm init -y >/dev/null 2>&1
npm i jsdom puppeteer-core @sparticuz/chromium >/dev/null 2>&1
mkdir -p out
echo "ready: node deps installed in tests/node, screenshots go to tests/node/out"
