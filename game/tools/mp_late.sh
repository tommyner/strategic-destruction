#!/bin/sh
# Joining a running match, playing together, coming back after a crash. Usage: tools/mp_late.sh <folder with server.mjs and node_modules>
cd "$(dirname "$0")/.."; export WSDIR=$1 URL=ws://127.0.0.1:27513 OUT=$(mktemp -d)
PORT=27513 HOST=127.0.0.1 SERVER_PASSWORD=geheim MAX_SPEED=8 COUNTDOWN=1 node "$1/server.mjs" > /tmp/mp_server.log 2>&1 & P=$!
sleep 1; WHO=host node tools/simtest.mjs --script tools/mp_late.mjs & A=$!; WHO=join node tools/simtest.mjs --script tools/mp_late.mjs & B=$!; WHO=pal node tools/simtest.mjs --script tools/mp_late.mjs & C=$!
sleep "${JOIN_AT:-25}"; echo 1 > "$OUT/go"; wait $A; a=$?; wait $B; b=$?; wait $C; c=$?; kill $P; grep -v listening /tmp/mp_server.log | tail -14; cat "$OUT/host" "$OUT/join"; echo; [ $a = 0 ] && [ $b = 0 ] && [ $c = 0 ] && cmp "$OUT/host" "$OUT/join" && echo "LATE OK" || echo "LATE FAILED"
