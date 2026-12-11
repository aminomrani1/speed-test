#!/usr/bin/env bash
# Runs every test and prints the key lines. Compare with tests/README.md ("expected").
cd "$(dirname "$0")"
mkdir -p node/out
WIN="Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130"
LIN="Mozilla/5.0 (X11; Linux x86_64) Chrome/130"
echo "=== Python unit tests (fake tzutil / registry / keyboard): exit code = result"
for t in test_tz.py test_tz2.py test_install.py; do
  if python3 python/$t >/tmp/$t.log 2>&1; then echo "  PASS $t"; else echo "  FAIL $t"; tail -8 /tmp/$t.log; fi
done
cd node
echo; echo "=== jsdom tests (no real browser, mocked network)"
for t in run.js setup2.js loc.js loc4.js dl2.js conf.js hashui.js sha.js link2.js; do echo "--- $t"; timeout 120 node $t 2>&1 | head -40; done
echo "--- auto.js (assertions: multi-source IP check, estimates, auto re-run; exit code = result)"; timeout 240 node auto.js 2>&1 | grep -E "✘|⊘|assertion|^— " | head -60
echo "--- run4.js (Windows UA, system TZ Tehran, IP in New York)"; TZ=Asia/Tehran timeout 60 node run4.js "$WIN" America/New_York 2>&1 | head -12
echo; echo "=== headless Chromium tests (@sparticuz/chromium; network blocked/mocked)"
for t in heights.mjs fold.mjs shot.mjs jump2.mjs offline.mjs pos.mjs; do echo "--- $t"; timeout 170 node $t 2>&1 | head -40; done
echo; echo "screenshots: tests/node/out/"
