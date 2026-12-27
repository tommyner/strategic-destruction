// The one table of keys. Buttons, tooltips, help, hints and the key handler (play_input.js) all read it. Change a key here and nowhere else.
export const ORDERS = {move: ['Move', 'M'], attack: ['Attack-move', 'F'], ground: ['Attack a place', 'C'], patrol: ['Patrol', 'P'], guard: ['Guard', 'G'], stop: ['Stop', 'X'], reclaim: ['Reclaim', 'R'], repair: ['Repair', 'T'], assist: ['Assist', 'V'], power: ['Power', 'O'], upgrade: ['Upgrade', 'U'], launch: ['Launch missile', 'L'], scan: ['Satellite scan', 'L'], super: ['Super attack', 'L'], land: ['Land', 'K'], form: ['Formation', 'N'], destroy: ['Destroy', 'Del'], dismantle: ['Dismantle', '']};
export const GLOBAL = {home: ['Commander', 'H'], idle: ['Next idle builder', 'I'], badges: ['Unit badges', 'J'], menu: ['Next build page', 'Tab']};
// camera keys by their place on the keyboard, so they hold on every layout and Shift or Caps Lock cannot make one hang
export const CAMKEY = {KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyQ: 'q', KeyE: 'e'};
// Keys for the build buttons, best first. The buttons of a page get them in this order, leaving out every key an order button is using,
// so one letter never means two things. Letters go by what is printed on the key, the signs beside Enter by their place.
const POOL = ['R', 'T', 'F', 'G', 'Z', 'V', 'B', 'N', 'K', 'Y', 'L', 'O', 'C', 'P', 'M', 'Comma', 'Period', 'Semicolon', 'Quote', 'BracketLeft', 'Backslash'];
const NORDIC = {Semicolon: 'Ø', Quote: 'Æ', BracketLeft: 'Å', Backslash: "'"}, face = {Comma: ',', Period: '.', Semicolon: ';', Quote: "'", BracketLeft: '[', Backslash: '\\'};
{ const l = (globalThis.navigator?.language || '').slice(0, 2); if (/^(nb|nn|no|da)$/.test(l)) Object.assign(face, NORDIC, l === 'da' ? {Semicolon: 'Æ', Quote: 'Ø'} : {}); else if (/^(sv|fi)$/.test(l)) Object.assign(face, NORDIC, {Semicolon: 'Ö', Quote: 'Ä'}); else if (l === 'de') Object.assign(face, {Semicolon: 'Ö', Quote: 'Ä', BracketLeft: 'Ü', Backslash: '#'}); }
let ver = 0; const learn = (code, ch) => { if (!face[code] || !ch || ch.length !== 1 || /\s/.test(ch) || face[code] === ch.toUpperCase()) return; face[code] = ch.toUpperCase(); ver++; };
try { globalThis.navigator?.keyboard?.getLayoutMap?.().then(m => { for (const c in face) learn(c, m.get(c)); }).catch(() => {}); } catch { /* not in this browser */ }
export const layoutVersion = () => ver;
export const label = k => face[k] || k; // what is printed on the key
// taken: letters of the order buttons on screen
export function buildKeys(taken = []) { const t = new Set([...taken, ...Object.values(GLOBAL).map(q => q[1])]); return POOL.filter(k => !t.has(k) && !(face[k] && /^[A-Z0-9+\-]$/.test(face[k]))); }
// the name of a pressed key in this table: a capital letter, or the place name of a sign
export function keyOf(e) {
  const k = e.key || ''; if (k === 'Delete' || k === 'Backspace') return ORDERS.destroy[1]; if (face[e.code]) { if (!e.shiftKey && !e.altKey) learn(e.code, k); if (!/^[a-z]$/i.test(k)) return e.code; }
  if (/^[a-z]$/i.test(k)) return k.toUpperCase(); if (k.length > 1 && k !== 'Unidentified' && k !== 'Dead' && k !== 'Process') return k;
  return /^Key[A-Z]$/.test(e.code || '') ? e.code[3] : k; // Greek, Cyrillic and other alphabets: by place
}
