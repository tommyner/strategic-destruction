# Strategic Destruction server

It passes the orders between the players. It does not run the game itself, so it needs very little memory and almost no processor time.

## Install or update
1. Unpack this folder on the server.
2. `cd strategic-destruction-server && sh install.sh`

The script makes a password on the first run, starts the server and shows its address. The server starts again by itself after a restart of the machine.

## Update an installed server
Version 1.5.1 keeps matches quick when one computer in them is slow, and brings a computer that is out of step back faster (optional, all games from 0.11.0 on work with it). Version 1.5.0 (protocol 6) lets everybody with the game in without a password, with private games (only by invite link) and public ones (listed); it needs game 0.11.0 or newer for that. `sudo sh install.sh` now does the whole setup, the door to the internet included. Version 1.4.0 (protocol 5) lets players come into a running match and back after a crash (game 0.10.5 or newer). Version 1.3.0 (protocol 4) sends the orders 20 times a second instead of 10, for less delay (game 0.10.4 or newer for everybody in the match; otherwise it plays as before). Version 1.2.0 (protocol 3) can save and resume matches and make invite links. Older servers still work for normal matches; the game then says that the server needs an update to resume saved matches. Running matches end with the update.
1. Replace `server.mjs`, `room.mjs`, `rules.mjs`, `docker-compose.yml`, `online.sh`, `package.json` and `package-lock.json` in the server's folder with the new ones. Keep your `.env`.
2. In that folder: `docker compose up -d --build`
3. Check: `docker compose logs --tail 20` says "is ready".

## Friends without Tailscale
`sudo sh online.sh` gives the game server, and nothing else on this machine, an address on the internet (Tailscale Funnel, port 10000). `sudo sh online.sh off` closes it again. A password has to be set.
In the game the host presses "Invite" and sends the link. It lets people in without the password, leads to that one room and works for a week. A new server password ends all old links.
Put `Strategic-Destruction-Setup.exe` into the folder `download`: whoever has an invite link can then get the game from the server.

## Settings
In the file `.env`, then run `sh install.sh` again.
- `SERVER_NAME`: name that the players see.
- `OPEN=1`: everybody with the game gets in without a password (install.sh sets this). `OPEN=0`: only with the password or an invite link.
- `SERVER_PASSWORD`: with `OPEN=1` the key of the owner, who sees private games and can remove players; otherwise the password to come in.
- `BANNED`: addresses that stay out, with commas. `BAD_WORDS`: extra words that names may not hold, with commas.
- `PORT`: 27500 unless you change it.
- `HOST`: leave it out. Then only your Tailscale network reaches the server. `HOST=0.0.0.0` opens it to every network the machine is in: only for a rented server with a firewall, and never without a password.

- `PUBLIC_URL`: address that invite links use; online.sh fills it in.
- `AUTOSAVE`: seconds between automatic saves on the players' computers, 300 unless you change it, 0 for none.
- `SAVE_MEMORY_MB`: most memory for saved matches that are being resumed, 96 unless you change it. They are never written to the server's disk and are dropped when the room closes. One save has at most 12 MB.

## Everyday commands
- What is going on: `docker compose logs --tail 50`
- Stop: `docker compose down`
