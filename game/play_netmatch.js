// A running network match on the screen of play_tab.js: steps the simulation in turns from the server, sends the player's orders there,
// and shows what only a match between people needs: chat, players, waiting and connection messages, give up, the end. All foreign text goes through textContent.
import * as THREE from 'three';
import {stepNet, OLD_SERVER} from './play_net.js';
import {line} from './play_lobby.js';
import {Pending} from './play_pend.js';
import {paint} from './play_paint.js';

const CSS = `
.nt-ban{position:absolute;left:50%;top:112px;transform:translateX(-50%);max-width:min(720px,80%);text-align:center;background:#140d09ee;border:2px solid #ffb066;padding:10px 22px;font-size:16px;font-weight:700;color:#ffd9b0;z-index:9;pointer-events:none;box-shadow:0 8px 24px #000a}.nt-ban[hidden],.nt-chat [hidden]{display:none}.nt-ban small{display:block;font-size:12px;font-weight:600;color:#d6c2b3}
.nt-chat{position:absolute;left:14px;top:32%;width:min(400px,34%);z-index:8;pointer-events:none;font-size:14px;line-height:1.4;color:#fff;text-shadow:0 1px 2px #000,0 0 4px #000}.nt-chat .l{display:flex;flex-direction:column;gap:2px;max-height:190px;overflow:hidden;justify-content:flex-end;overflow-wrap:anywhere}.nt-chat .l div{transition:opacity .6s;background:#0c0806a8;padding:2px 8px;align-self:flex-start;max-width:100%}.nt-chat .l div.old{opacity:0}.nt-chat.open .l{max-height:300px;overflow:auto;pointer-events:auto}.nt-chat.open .l div.old{opacity:1}.nt-chat .l b{color:#ffcf8a}.nt-chat .l .sys{color:#e0c3aa}
.nt-chat form{display:flex;margin-top:6px;pointer-events:auto}.nt-chat input{flex:1;min-width:0;font:600 14px Saira,system-ui,sans-serif;color:#ffeedd;background:#150d09f2;border:2px solid #ffb066;height:36px;padding:0 9px}.nt-chat form button{font:700 13px Saira,system-ui,sans-serif;color:#1a0f08;background:#ffb066;border:0;padding:0 12px;cursor:pointer}
.nt-pl{display:grid;gap:3px;width:236px;box-sizing:border-box;padding:7px 9px;background:var(--pb);border:1px solid var(--pl);border-radius:min(var(--pr),10px);color:var(--pi);font-size:12px;pointer-events:auto}.nt-pl div{display:grid;grid-template-columns:11px minmax(0,1fr) auto;gap:7px;align-items:center;min-height:18px}.nt-pl i{width:11px;height:11px;border-radius:2px;box-shadow:0 0 0 1px #0009}.nt-pl b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}.nt-pl .me b{color:#ffcf8a}.nt-pl .out b{text-decoration:line-through;opacity:.6}.nt-pl hr{width:100%;margin:2px 0;border:0;border-top:1px solid color-mix(in srgb,var(--pi) 25%,transparent)}.nt-pl button{all:unset;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nt-ask{position:absolute;left:50%;top:170px;transform:translateX(-50%);display:flex;gap:12px;align-items:center;max-width:90%;background:#140d09f2;border:2px solid #7dd88a;padding:12px 18px;font-size:16px;color:#fff;z-index:10;pointer-events:auto;box-shadow:0 8px 24px #000a}.nt-ask b{overflow-wrap:anywhere}.nt-ask button{font:700 15px Saira,system-ui,sans-serif;color:#0f1a10;background:#7dd88a;border:0;border-radius:3px;padding:9px 14px;cursor:pointer;white-space:nowrap}.nt-ask button+button{background:#d8c2b3}
.pl-stats.nt{grid-template-columns:minmax(0,1fr) repeat(4,auto);gap:4px 14px}.pl-stats.nt span:nth-child(5n+1){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-root[data-net=guest] .pl-speed div,.pl-root[data-net] .pl-speed button:is([data-v="6"],[data-v="8"]){display:none}
`;
// o: {snapshot(c): takes the picture for a save, a promise, saved: Set of save ids that are here already, net, m (net.match of this start), sim, ais, k: {AI, STEP}, root, side, view, input(), hud, G(), fmt, leave(): out of the match and back to the menu}
export function netMatch(o) {
  if (!document.getElementById('nt-css')) { const s = document.createElement('style'); s.id = 'nt-css'; s.textContent = CSS; document.head.appendChild(s); }
  const {net, m, sim, ais, k, root, hud} = o, team = m.team, teams = m.teams, el = (c, p = root) => { const d = document.createElement('div'); d.className = c; p.appendChild(d); return d; }, offs = [], on = (e, f) => offs.push(net.on(e, f));
  let inStep = false, last = performance.now(), frameAt = last, ended = null, modal = null, toSide = teams.some(t => t.side === m.side && t.team !== team), gone = false, wasOut = false, resyncT = 0, drift = false;
  const live = () => !gone && net.match === m, mates = teams.some(t => t.side === m.side && t.team !== team);

  root.dataset.net = net.isHost ? 'host' : 'guest'; on('room', () => { root.dataset.net = net.isHost ? 'host' : 'guest'; }); on('error', e => { if (!e.fatal && e.code !== 'rate') hud.message(e.text, 'warn'); });
  // ---------- orders ----------
  // Whoever calls sim.cmd() on this computer (mouse, keys, buttons) only sends the order. It is carried out when it comes back in a turn, at the same tick everywhere
  const real = sim.cmd;
  const pend = new Pending(sim, team, () => o.changed?.()); // what is on its way is shown at once
  sim.cmd = (t, c) => { if (!inStep) return order(t, c); if (t === team) pend.back(c); return real.call(sim, t, c); };
  function order(t, c) {
    if (!live() || team === null || t !== team || sim.over) { if (team === null) hud.message('You are watching this match', 'info'); return false; }
    if (!sim.teams[team].alive) { hud.message('You are out of this match', 'info'); return false; }
    if (c.k === 'order' && c.o?.type === 'attack' && !c.o.force) { const e = sim.get(c.o.target); if (e && e.team !== team && sim.ally(e.team, team)) return friend(c, e); } // a right click on something of a friend
    const q = sim.checkCmd(team, c); if (!q) return false; const e = q.id && pend.look(sim.get(q.id));
    if (q.k === 'upgrade' && (!e.def.upgradeTo || e.upgrade || e.built < 1)) return false; if (q.k === 'launch' && !sim.canLaunch(q.id)) return false;
    const plan = q.k === 'unplan' ? pend.plans().find(p => Math.abs(p.x - q.x) * 2 <= p.w + 1 && Math.abs(p.z - q.z) * 2 <= p.d + 1) : null; if (q.k === 'unplan' && !plan) return null;
    const again = q.k === 'dismantle' && q.ids.every(i => pend.look(sim.get(i)).tear); if (!net.send(q)) return false; pend.add(q); return plan || (again ? -1 : q.ids && ['power', 'destroy', 'dismantle'].includes(q.k) ? q.ids.length : true);
  }
  function friend(c, e) { // builders help or repair, everybody else guards
    const l = c.ids.map(i => sim.get(i)).filter(Boolean), work = e.built < 1 || e.def.factory || e.def.builder || e.upgrade, B = l.filter(u => u.def.builder && (work || e.hp < e.def.hp)).map(u => u.id), rest = l.filter(u => !B.includes(u.id) && u.def.kind === 'unit').map(u => u.id); let ok = false;
    if (B.length) ok = order(team, {k: 'order', ids: B, o: {type: work ? 'assist' : 'repair', target: e.id}, queue: c.queue}) || ok; if (rest.length) ok = order(team, {k: 'order', ids: rest, o: {type: 'guard', target: e.id}, queue: c.queue}) || ok; return ok;
  }

  // ---------- saves: every computer takes the picture at the same tick, wherever it is just now. The host asks for one, the server for one every five minutes
  let waitSave = null; const seenSaves = o.saved || new Set();
  on('save', c => { if (!live() || c.sim !== sim || drift || seenSaves.has(c.id) || (c.auto && net.behind(sim.tick) > 1200)) return; seenSaves.add(c.id); const w = c.auto ? null : waitSave; if (w) waitSave = null; o.snapshot(c).then(ok => w?.(ok)); });
  function save(name) { if (!net.isHost || !net.canSave) { hud.message(net.canSave ? 'Only the host can save the match' : OLD_SERVER, 'warn'); return Promise.resolve(false); } return new Promise(ok => { waitSave = ok; if (!net.saveMatch(name)) ok(false); setTimeout(() => { if (waitSave === ok) waitSave = null; ok(false); }, 12000); }); }
  // ---------- time ----------
  function run(budget) { // real time since the last call -> steps, as many as the turns that have come allow
    const now = performance.now(), dt = Math.min(1.2, (now - last) / 1000), G = o.G(); last = now; if (!live() || !G) return; const b = net.behind(sim.tick), far = b > 60 * Math.max(1, net.speedNow); G.speed = net.speedNow; G.paused = net.paused || !!net.play?.waiting?.length || net.play?.phase === 'loading'; if (!G.paused) pend.age(dt);
    G.acc += dt * net.speedNow * net.pace(sim.tick); const t0 = performance.now(); inStep = true;
    try { while (G.acc >= k.STEP) { if (!stepNet(net, sim, ais, k)) { G.acc = k.STEP * .999; break; } G.acc -= k.STEP; if (far && sim.events.length > 200) sim.events.length = 0; if (performance.now() - t0 > (far ? 140 : budget)) break; } } finally { inStep = false; }
    G.acc = Math.min(G.acc, k.STEP * (far ? 400 : 6)); if (far) sim.events.length = 0;
  }
  // without pictures (window hidden, another tab) the match goes on, or everybody else would have to wait
  // The browser slows down the timers of a hidden window, to one call a minute after a while. Messages from the server still come on time, so they drive the match then
  const away = () => { run(300); sim.events.length = 0; }, idle = setInterval(() => { if (performance.now() - frameAt < 400) return; away(); status(); }, 200); on('turns', () => { const n = performance.now(); if (n - frameAt > 400 && n - last > 90) away(); });

  // ---------- messages on the screen ----------
  const ban = el('nt-ban'); ban.setAttribute('role', 'status'); ban.hidden = true; const banner = (t, s = '') => { const q = t + '|' + s; if (ban.dataset.q === q) return; ban.dataset.q = q; ban.hidden = !t; ban.textContent = t; if (s) { const d = document.createElement('small'); d.textContent = s; ban.append(d); } };
  function status() {
    if (ended) { banner(''); return; } const p = net.play, b = net.behind(sim.tick), others = l => l.map(w => w.id === net.id ? 'you' : w.name).join(', ');
    if (net.state === 'reconnecting') banner('Connection lost. Trying again…', 'Your army keeps its orders. The others wait for you for a minute, then the computer takes over until you are back');
    else if (net.state === 'closed') banner('The connection to the server is closed', 'Leave with the menu (Esc). "Back to your match" on the start page brings you back in');
    else if (p?.phase === 'loading') { const l = net.room?.clients.filter(c => !c.loaded && !c.spectator) || []; banner('Waiting for the other players', l.map(c => c.online ? `${c.name} ${c.progress}%` : `${c.name}: no connection`).join(' · ')); }
    else if (b > 60 * Math.max(1, net.speedNow)) banner(`Catching up with the match: ${Math.floor(100 * sim.tick / Math.max(1, sim.tick + b))}%`, 'You can give orders as soon as this is done');
    else if (p?.paused) banner(`${p.paused.name} has paused the match`, `Goes on by itself in ${p.paused.left} s. Everybody can continue from the menu (Esc)`);
    else if (p?.waiting?.length) { const w = p.waiting[0]; banner(`Waiting for ${others(p.waiting)}`, `${w.reason === 'gone' ? 'No connection' : w.reason === 'catchup' ? 'Catching up' : 'The computer is too slow'} · the computer player takes over in ${w.left} s`); }
    else if (drift) banner('This computer was out of step. The match is loaded again…');
    else if (p?.players.find(q => q.id === net.id)?.state === 'away') banner('Almost there: the computer plays until you have caught up');
    else banner('');
  }
  // ---------- chat ----------
  const chat = el('nt-chat'), log = el('l', chat), form = document.createElement('form'); log.setAttribute('role', 'log'); form.hidden = true; form.innerHTML = '<button type="button" title="Tab: team or everybody"></button><input maxlength="300" autocomplete="off" aria-label="Chat message">'; chat.append(form); const say = form.querySelector('input'), to = form.querySelector('button');
  const target = v => { toSide = v && mates; to.textContent = toSide ? 'Team' : 'All'; to.disabled = !mates; }, open = v => { form.hidden = !v; chat.classList.toggle('open', v); if (v) { target(toSide); say.value = ''; say.focus(); log.scrollTop = 1e6; } else say.blur(); };
  to.onclick = () => { target(!toSide); say.focus(); }; form.onsubmit = e => e.preventDefault(); on('chat', l => { const d = line(log, l); setTimeout(() => d.classList.add('old'), 14000); if (!l.me && !l.system) o.sound?.('ping'); });
  say.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Tab') { e.preventDefault(); target(!toSide); } else if (e.key === 'Escape') open(false); else if (e.key === 'Enter') { e.preventDefault(); const t = say.value.trim(); if (t) net.chat(t, toSide ? 'side' : 'all'); open(false); } });
  const key = e => { if (e.key !== 'Enter' || e.repeat || !o.active() || modal || !form.hidden || e.target.closest?.('input,select,textarea,button') || o.input()?.mode === 'patrol') return; e.preventDefault(); e.stopImmediatePropagation(); target(e.shiftKey ? false : toSide); open(true); };
  addEventListener('keydown', key, true); chat.addEventListener('wheel', e => e.stopPropagation());
  // ---------- players ----------
  const list = document.createElement('div'); list.className = 'nt-pl'; o.side.appendChild(list); let sig = '';
  function players() {
    const lat = new Map(net.players.map(p => [p.id, p.rtt])), S = new Map(), who = new Map(); for (const p of net.play?.players || []) { if (!S.has(p.team) || p.state === 'active') S.set(p.team, p); if (p.state === 'active' || p.state === 'away') who.set(p.team, [...(who.get(p.team) || []), p.name]); } const rows = [...teams].sort((a, b) => (a.side === m.side ? -1 : a.side) - (b.side === m.side ? -1 : b.side) || a.team - b.team).map(t => { const p = S.get(t.team), dead = !sim.teams[t.team].alive;
      return {t, dead, nm: who.get(t.team)?.join(' + ') || t.name || `Computer ${t.team + 1}`, st: dead ? 'out' : t.kind === 'ai' && !p ? 'AI' : p?.state === 'away' || p?.state === 'left' ? 'AI plays' : p && !p.online ? 'offline' : lat.get(p?.id ?? t.client) != null ? lat.get(p?.id ?? t.client) + ' ms' : ''}; });
    const q = rows.map(r => r.t.team + r.nm + r.st).join('|') + o.G()?.team; if (q === sig) return; sig = q; list.replaceChildren(); let side = null;
    for (const r of rows) { if (side !== null && side !== r.t.side) list.append(document.createElement('hr')); side = r.t.side; const d = document.createElement('div'), i = document.createElement('i'), b = document.createElement(team === null ? 'button' : 'b'), s = document.createElement('span'); i.style.background = paint.color(r.t.team); b.textContent = r.nm; s.textContent = r.st; if (r.t.team === (team ?? o.G()?.team)) d.className = 'me'; if (r.dead) d.classList.add('out'); if (team === null) { b.title = 'Show the economy of this player'; b.onclick = () => o.watch(r.t.team); } d.append(i, b, s); list.append(d); }
  }
  // names over the commanders, on the overlay canvas
  const v3 = new THREE.Vector3();
  function names(c, cam) {
    const w = c.canvas.width, h = c.canvas.height, u = Math.min(2, devicePixelRatio || 1); c.save(); c.font = `700 ${12 * u}px Saira,system-ui,sans-serif`; c.textAlign = 'center'; c.lineWidth = 3 * u; c.strokeStyle = '#000c'; c.lineJoin = 'round';
    for (const t of sim.teams) { if (t.i === team) continue; const e = sim.get(t.commander); if (!e || o.view.vis(e) !== 2) continue; v3.set(e.x, (e.y || 0) + e.def.size * 1.5 + 5, e.z).project(cam); if (v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05) continue; const x = (v3.x * .5 + .5) * w, y = (-v3.y * .5 + .5) * h - 34 * u; c.strokeText(t.name, x, y); c.fillStyle = paint.bright(t.i); c.fillText(t.name, x, y); }
    c.restore();
  }
  // ---------- the end ----------
  function end(q) {
    if (ended || gone) return; ended = q; pend.clear(); const G = o.G(); o.input()?.dropDrag(); o.input()?.cancel(); G.over = true; open(false); o.closeMenu(); banner('');
    const st = sim.stats(), w = q.winner, won = w != null && w >= 0 && w === m.side, W = teams.filter(t => t.side === w), title = w == null ? 'The host ended the match' : w === -1 ? 'Draw' : team === null ? (W.length > 1 ? `Team ${w + 1} wins` : `${W[0]?.name || 'Computer'} wins`) : won ? 'Victory' : 'Defeat'; if (team !== null && w != null) o.voice?.(won);
    modal = el('pl-modal'); modal.innerHTML = `<div class="pl-card" role="dialog" aria-label="Game over" style="width:min(620px,94%)"><h2></h2><p style="color:#e6d3c3"></p><div class="pl-stats nt"><b>Player</b><b>Kills</b><b>Losses</b><b>Units</b><b>Buildings</b></div><button class="pl-btn pri" data-a="lobby">Back to the room</button><button class="pl-btn" data-a="look">Look around</button><button class="pl-btn" data-a="quit">Leave</button></div>`;
    modal.querySelector('h2').textContent = title; modal.querySelector('p').textContent = `${W.length && w != null ? `${W.length > 1 ? 'Winners' : 'Winner'}: ${W.map(t => t.name || 'Computer').join(', ')}. ` : ''}Game time ${o.fmt(sim.t)}.`; const s = modal.querySelector('.nt');
    for (const t of [...teams].sort((a, b) => (b.side === w) - (a.side === w) || a.side - b.side)) { const p = st.teams[t.team]; [t.name || `Computer ${t.team + 1}`, p.kills, p.losses, p.units, p.buildings].forEach((v, i) => { const d = document.createElement('span'); d.textContent = v; if (!i) d.style.color = paint.bright(t.team); s.append(d); }); }
    modal.onclick = e => { const a = e.target.closest('button')?.dataset.a; if (a === 'lobby') back(); else if (a === 'quit') quit(); else if (a === 'look') { modal.remove(); modal = null; G.over = false; o.view.setReveal(true); } }; modal.querySelector('button').focus();
  }
  // a friend asks to command this army together; an invite was copied
  let askEl = null; const answer = (id, ok) => { net.answer(id, ok); askEl?.remove(); askEl = null; }; on('ask', q => { if (gone || ended) return; askEl?.remove(); askEl = el('nt-ask'); const t = document.createElement('b'), y = document.createElement('button'), n = document.createElement('button'); t.textContent = `${q.name} wants to play this army together with you`; y.textContent = 'Yes, both command'; n.textContent = 'No'; y.onclick = () => answer(q.id, true); n.onclick = () => answer(q.id, false); askEl.append(t, y, n); o.sound?.('ping'); });
  on('invite', q => { if (!ended) hud.message(q.open ? 'Invite copied. Whoever gets the link can come into this match' : 'Invite copied. It only works inside your own network', 'good'); });
  let deadSig = ''; const fallen = () => { if (!net.isHost) return; const l = sim.teams.filter(t => !t.alive).map(t => t.i), s = l.join(); if (s !== deadSig) { deadSig = s; net.fallen(l); } };
  const back = () => { if (net.isHost && net.room?.phase === 'ended') net.backToLobby(); o.leave(); }, quit = () => { net.leaveRoom(); if (net.state !== 'online') net.close(); o.leave(); };
  on('over', q => end(q)); on('left', q => { if (gone) return; if (!ended) hud.message('The match was closed', 'warn'); if (!ended) o.leave(); });
  on('connection', c => { status(); if (c.state === 'closed' && !ended && c.code !== 'closed') hud.message(c.text || 'The connection is closed', 'warn'); });
  on('desync', d => { if (!d.me || ended) return; drift = true; status(); const again = () => { if (live() && drift) net.resync(); }; clearTimeout(resyncT); again(); resyncT = setTimeout(again, 21000); }); // the server sends the whole match again: 'match' comes, and play_tab.js starts it anew

  return {
    pend, get ended() { return !!ended; }, get modal() { return !!modal; }, team,
    step() { frameAt = performance.now(); run(45); if (team !== null && !ended && !wasOut && !sim.teams[team].alive) { wasOut = true; const all = !sim.teams.some(t => t.alive && t.side === m.side); hud.message(all ? 'You are out of the match. You can keep watching' : 'You are out, but your friends fight on', 'warn'); if (all) o.view.setReveal(true); } },
    save, get mayHost() { return net.isHost && !ended; },
    slow() { status(); players(); fallen(); const a = hud.minimapCanvas?.getBoundingClientRect(), b = root.getBoundingClientRect(), x = a && a.width && a.left - b.left < b.width * .3 && a.top - b.top < b.height * .6 ? Math.round(a.right - b.left + 24) : 14; if (chat.dataset.x !== String(x)) { chat.dataset.x = x; chat.style.left = x + 'px'; } }, // beside a minimap in the left column, never on it
    names, hash: () => sim.stateHash(),
    speed(v) { if (net.isHost) net.speed(v); else hud.message('Only the host can change the speed', 'info'); },
    pause() { if (net.paused) net.pause(false); else net.pause(true); },
    event(q) { return q.k === 'over' ? null : q; },
    // rows of the menu (Esc) that a network match has instead of pause and speed
    menu: () => { const p = net.play?.players.find(q => q.id === net.id), can = team !== null && !ended && sim.teams[team].alive; return `${team === null || ended ? '' : `<button class="pl-btn" data-n="pause">${net.paused ? 'Continue for everybody' : `Pause for everybody (${p?.pauses ?? 0} left)`}</button>`}${net.canInvite && !ended && net.room ? '<button class="pl-btn" data-n="invite">Invite a friend into this match</button>' : ''}${net.isHost && !ended ? '<button class="pl-btn" data-n="end">End the match for all</button>' : ''}${can ? '<button class="pl-btn" data-n="resign">Give up</button>' : ''}<button class="pl-btn" data-n="${ended ? 'back' : 'quit'}">${ended ? 'Back to the room' : 'Leave the match'}</button>`; },
    menuClick(a, b) { // give up, leave and end ask once more
      const ask = {resign: 'Really give up?', quit: team === null || !sim.teams[team].alive ? '' : 'Really leave? The computer plays on', end: 'Really end it for all?'}[a]; if (ask && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = ask; return false; }
      if (a === 'invite') net.askInvite(); else if (a === 'pause') this.pause(); else if (a === 'resign') net.resign(); else if (a === 'end') net.endMatch(); else if (a === 'back') back(); else if (a === 'quit') quit(); return true;
    },
    dispose() { gone = true; delete root.dataset.net; clearInterval(idle); clearTimeout(resyncT); for (const f of offs) f(); removeEventListener('keydown', key, true); ban.remove(); askEl?.remove(); chat.remove(); list.remove(); modal?.remove(); delete sim.cmd; }
  };
}
