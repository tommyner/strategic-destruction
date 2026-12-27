#!/bin/sh
# save and resume a network match: two game processes, one computer player, a real server. Usage: tools/mp_save.sh <folder with server.mjs and node_modules>
cd "$(dirname "$0")/.."; export WSDIR=$1 URL=ws://127.0.0.1:27517 OUT=$(mktemp -d)
PORT=27517 HOST=127.0.0.1 SERVER_PASSWORD=geheim MAX_SPEED=8 COUNTDOWN=0 AUTOSAVE=60 node "$1/server.mjs" > /tmp/mp_save_server.log 2>&1 & P=$!
sleep 1; WHO=host node tools/simtest.mjs --script tools/mp_save.mjs & A=$!; WHO=guest node tools/simtest.mjs --script tools/mp_save.mjs; G=$?; wait $A; H=$?; kill $P; grep -i "save\|step\|error" /tmp/mp_save_server.log | tail -5
[ $G = 0 ] && [ $H = 0 ] && cmp "$OUT/host" "$OUT/guest" && echo "MP SAVE OK" || echo "MP SAVE FAILED"; rm -rf "$OUT"
