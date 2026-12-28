#!/bin/sh
# Builds and starts the server or updates it, and lets friends with an invite in from the internet (Tailscale Funnel).
#   sudo sh install.sh          everything
#   sudo sh install.sh local    only inside your own Tailscale network
set -e
cd "$(dirname "$0")"
docker compose version >/dev/null 2>&1 || { echo "Docker Compose is missing. Install it with: sudo apt install docker-compose-v2"; exit 1; }
if [ ! -f .env ]; then
  umask 077
  PW=$(head -c 400 /dev/urandom | LC_ALL=C tr -dc 'a-hjkmnp-z2-9' | cut -c1-10)
  printf 'PORT=27500\nSERVER_NAME=Strategic Destruction server\nSERVER_PASSWORD=%s\n' "$PW" > .env
  echo "A new password was made. It is in the file .env"
fi
# everybody with the game gets in without a password (OPEN=0: only with the password). The password stays the key of the owner
grep -q '^OPEN=' .env || { [ -z "$(tail -c1 .env)" ] || echo >> .env; echo 'OPEN=1' >> .env; }
mkdir -p download
# the game for your friends: put the installer next to this folder
[ -f ../Strategic-Destruction-Setup.exe ] && mv -f ../Strategic-Destruction-Setup.exe download/ && chmod 644 download/Strategic-Destruction-Setup.exe
docker compose up -d --build
sleep 3
docker compose logs --tail 8
echo
PORT=$(sed -n 's/^PORT=//p' .env); PORT=${PORT:-27500}
IP=$(tailscale ip -4 2>/dev/null | head -n 1 || true)
if [ -z "$IP" ]; then
  echo "Tailscale is not running on this machine. Start it with: sudo tailscale up"
elif curl -fs -m 4 "http://$IP:$PORT/health" >/dev/null 2>&1; then
  echo "The server works: $IP:$PORT"
  [ "$1" = local ] || { echo; sh online.sh; }
else
  echo "The server does not answer on $IP:$PORT yet. Look at: docker compose logs"
fi
