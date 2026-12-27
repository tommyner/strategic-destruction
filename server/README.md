# Strategic Destruction server

It passes the orders between the players. It does not run the game itself, so it needs very little memory and almost no processor time.

## Install or update
1. Unpack this folder on the server.
2. `cd strategic-destruction-server && sh install.sh`

The script makes a password on the first run, starts the server and shows its address. The server starts again by itself after a restart of the machine.

## Settings
In the file `.env`, then run `sh install.sh` again.
- `SERVER_NAME`: name that the players see.
- `SERVER_PASSWORD`: password to come in.
- `PORT`: 27500 unless you change it.
- `HOST`: leave it out. Then only your Tailscale network reaches the server. `HOST=0.0.0.0` opens it to every network the machine is in: only for a rented server with a firewall, and never without a password.

## Everyday commands
- What is going on: `docker compose logs --tail 50`
- Stop: `docker compose down`
