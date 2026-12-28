#!/bin/sh
# Lets friends without Tailscale in: only the game server gets an address on the internet (Tailscale Funnel). Nothing else on this machine is opened.
#   sudo sh online.sh         open (uses port 10000; another allowed port: sudo sh online.sh 8443)
#   sudo sh online.sh off     close again
set -e
cd "$(dirname "$0")"
[ "$(id -u)" = 0 ] || { echo "Start it with sudo: sudo sh online.sh"; exit 1; }
[ -f .env ] || { echo "Install the server first: sudo sh install.sh"; exit 1; }
grep -q '^SERVER_PASSWORD=..*' .env || { echo "Set a SERVER_PASSWORD in the file .env first. Without one, anybody could use the server."; exit 1; }
PORT=$(sed -n 's/^PORT=//p' .env); PORT=${PORT:-27500}
if [ "$1" = off ]; then
  P=$(sed -n 's/^PUBLIC_URL=https:.*:\([0-9]*\)$/\1/p' .env); P=${P:-10000}
  tailscale funnel --https="$P" off || true
  sed -i '/^PUBLIC_URL=/d' .env; docker compose up -d; echo "Closed. Only your own Tailscale network reaches the server now."; exit 0
fi
P=${1:-10000}
case "$P" in 443|8443|10000) ;; *) echo "Tailscale allows the ports 443, 8443 and 10000 only"; exit 1;; esac
NAME=$(tailscale status --json --peers=false | sed -n 's/.*"DNSName": *"\([^"]*\)\.".*/\1/p' | head -n 1)
[ -n "$NAME" ] || { echo "Tailscale is not running, or MagicDNS is off"; exit 1; }
# a port that another program already uses is left alone
if [ "$P" = 443 ]; then AT="https://$NAME "; else AT="https://$NAME:$P "; fi
if tailscale serve status 2>/dev/null | grep -A2 -F "$AT" | grep proxy | grep -qv ":$PORT\$"; then echo "Port $P already belongs to another program on this machine. Try: sudo sh online.sh 10000"; exit 1; fi
echo "If Tailscale shows a link now, open it in your browser and allow Funnel. This is needed once."
tailscale funnel --bg --https="$P" "http://127.0.0.1:$PORT"
URL="https://$NAME:$P"
sed -i '/^PUBLIC_URL=/d' .env; [ -z "$(tail -c1 .env)" ] || echo >> .env; echo "PUBLIC_URL=$URL" >> .env
mkdir -p download; docker compose up -d; sleep 3; docker compose logs --tail 3
echo
if curl -fs -m 15 "$URL/health" >/dev/null 2>&1; then echo "Friends can reach the server now: $URL"; else echo "The address is $URL. The first time it can take up to 10 minutes before it answers."; fi
[ -f download/Strategic-Destruction-Setup.exe ] || echo "Put Strategic-Destruction-Setup.exe into the folder download, then friends can get the game from the invite link."
