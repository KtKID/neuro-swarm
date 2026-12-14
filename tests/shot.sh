#!/bin/bash
# Headless browser check: serves a copy of the game with a local three.js, loads it with a hash, saves a screenshot
# and reports JS errors.  Usage: tests/shot.sh out.png '#skip&zone=lake&steps=600' [width height]
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd); OUT=$(realpath -m "$1"); HASH="$2"; W=${3:-1440}; H=${4:-900}
WWW=/tmp/swarm-www; rm -rf $WWW; mkdir -p $WWW; cp -r "$ROOT/src" "$ROOT/tests" $WWW/
THREE=${THREE_JS:-/home/claude/swarm2/three.min.js}; cp "$THREE" $WWW/three.min.js
sed -e 's#https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js#three.min.js#' \
    -e 's#<link href="https://fonts[^>]*>##' \
    -e 's#</body>#<script>addEventListener("error",e=>{document.title="ERR "+e.message+" @"+(e.filename||"").split("/").pop()+":"+e.lineno})</script><script type="module" src="tests/browser/hook.js"></script></body>#' \
    "$ROOT/index.html" > $WWW/index.html
cd $WWW; python3 -m http.server 8765 >/dev/null 2>&1 & SRV=$!; sleep 0.6
URL="http://localhost:8765/index.html$HASH"
google-chrome --headless=new --no-sandbox --disable-gpu --use-gl=swiftshader --enable-unsafe-swiftshader --hide-scrollbars \
  --window-size=$W,$H --virtual-time-budget=${BUDGET:-4000} --screenshot="$OUT" "$URL" 2>/dev/null >/dev/null || true
google-chrome --headless=new --no-sandbox --disable-gpu --use-gl=swiftshader --enable-unsafe-swiftshader \
  --window-size=$W,$H --virtual-time-budget=${BUDGET:-4000} --dump-dom "$URL" 2>/dev/null | grep -o '<title>[^<]*</title>' || true
kill $SRV
