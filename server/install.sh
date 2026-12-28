#!/bin/sh
# Builds and starts the server, or updates it. Run it in this folder: sh install.sh
set -e
cd "$(dirname "$0")"
docker compose version >/dev/null 2>&1 || { echo "Docker Compose is missing. Install it with: sudo apt install docker-compose-v2"; exit 1; }
if [ ! -f .env ]; then
  umask 077
  PW=$(head -c 400 /dev/urandom | LC_ALL=C tr -dc 'a-hjkmnp-z2-9' | cut -c1-10)
  printf 'PORT=27500\nSERVER_NAME=Strategic Destruction server\nSERVER_PASSWORD=%s\n' "$PW" > .env
  echo "A new password was made. It is in the file .env"
fi
mkdir -p download
docker compose up -d --build
sleep 3
docker compose logs --tail 8
echo
PORT=$(sed -n 's/^PORT=//p' .env); PORT=${PORT:-27500}
IP=$(tailscale ip -4 2>/dev/null | head -n 1 || true)
if [ -z "$IP" ]; then
  echo "Tailscale is not running on this machine. Start it with: sudo tailscale up"
elif curl -fs -m 4 "http://$IP:$PORT/health" >/dev/null 2>&1; then
  echo "The server works. Address for the game: $IP:$PORT"
  echo "Password: the line SERVER_PASSWORD in the file .env"
else
  echo "The server does not answer on $IP:$PORT yet. Look at: docker compose logs"
fi
