#!/bin/sh
# two game processes play one match over a real server. Usage: tools/mp_e2e.sh <folder with server.mjs and node_modules> [ticks]
cd "$(dirname "$0")/.."; export WSDIR=$1 TICKS=${2:-3600} URL=ws://127.0.0.1:27513
PORT=27513 HOST=127.0.0.1 SERVER_PASSWORD=geheim MAX_SPEED=8 node "$1/server.mjs" > /tmp/mp_server.log 2>&1 & P=$!
sleep 1; WHO=host node tools/simtest.mjs --script tools/mp_client.mjs & A=$!; WHO=guest DROP=1500 node tools/simtest.mjs --script tools/mp_client.mjs; G=$?; wait $A; H=$?; kill $P; tail -4 /tmp/mp_server.log; [ $G = 0 ] && [ $H = 0 ] && echo "MP OK" || echo "MP FAILED"
