// Steel Horizon in-game HUD. Owned by the UI agent.
// Framework-free DOM overlay: createHUD(root, styleId, opts) puts an absolutely positioned layer over `root`
// (any container that holds the game canvas). Only panels take pointer events; the battlefield stays clickable.
// API (SPEC.md): setResources, setSelection, setBuildMenu, setMinimap, message, setTime, setOrders, destroy.
// alert(text, seconds?, {kind: 'danger'|'warn'|'friendly', id, icon, sub, done}) -> {set(seconds), text(t), close()}: big warning banner with countdown.
//   Calling it again with the same id (default: the text) updates the banner instead of adding one. set() takes over the clock (use it with
//   game time); without set() it counts down in real time. At 0 it shows `done` and closes. dismissAlert(id) removes one, or all without an id.
// Extras: setStyle(id), setFaction('a'|'v'), onMinimap(fn), el, minimapCanvas.
// Conventions: setTime.dayFrac 0 = midnight, .25 sunrise, .5 noon, .75 sunset; sunElev in radians (optional,
// derived from dayFrac when missing); windDir in radians, compass bearing the wind blows TOWARD (0 = north/up on
// the minimap, clockwise); windStrength 0..1. Costs are {m, e} (a plain number means metal only).
import {svg, iconFor, catOf} from './ui_icons.js';
import {CSS} from './ui_styles.js';

export const STYLES = [
  {id: 'classic', name: 'Classic sidebar', blurb: 'One command column on the left with the minimap on top, orders and the build grid below, and a resource strip across the top. Bevelled gunmetal with amber readouts.'},
  {id: 'modern', name: 'Clean modern', blurb: 'Floating frosted-glass cards and thin type. Selection, orders and builds share one bottom-centre command card so the battlefield stays open.'},
  {id: 'tactical', name: 'Military tactical', blurb: 'Olive drab and khaki field kit: stencil capitals, hard edges, segmented gauges, map grid references and a full-width command strip.'},
  {id: 'holo', name: 'Sci-fi holographic', blurb: 'Dark translucent glass with glowing edge lines, cut corners, drifting scanlines and a radar sweep. Build column on the right, glow follows the faction.'},
  {id: 'cartoon', name: 'Cartoon chunky', blurb: 'Made to match the cel-shaded units: thick ink outlines, big rounded buttons, bright colours and hard drop shadows.'}
];

// which block goes in which dock, per style (docks are positioned by ui_styles.js)
const LAYOUT = {
  classic: {top: ['menu', 'res', 'env'], side: ['mini', 'sel', 'ord', 'build'], feed: ['feed']},
  modern: {top: ['res'], tr: ['env', 'menu'], bl: ['mini'], cmd: ['sel', 'ord', 'build'], feed: ['feed']},
  tactical: {top: ['menu', 'res', 'env'], strip: ['sel', 'ord', 'build', 'mini'], feed: ['feed']},
  holo: {tl: ['res'], tr: ['env', 'menu'], bl: ['sel', 'ord'], right: ['build', 'mini'], feed: ['feed']},
  cartoon: {tl: ['res'], tr: ['env', 'menu'], bl: ['mini'], bottom: ['build'], br: ['sel', 'ord'], feed: ['feed']}
};
const HEAD = { // panel headings (styles that show them use [data-h])
  classic: {},
  tactical: {sel: 'Unit status', ord: 'Orders', build: 'Construction', mini: 'Map grid', feed: 'Signals log'},
  holo: {sel: 'Selection', ord: 'Command', build: 'Fabrication', mini: 'Tactical scan', feed: 'Comms'},
  modern: {}, cartoon: {sel: 'Selected', ord: 'Orders', build: 'Build'}
};
const TABS = [['eco', 'Economy', 'Eco'], ['fac', 'Factories', 'Fact'], ['def', 'Defence', 'Def'], ['sen', 'Sensors', 'Sens']];
const KEYS = 'QWERTASDFGZXCVYUIOPHJKLNM'; // B is the build key itself
export const FACTIONS = {
  a: {name: 'Aegis Union', acc: '#4f7fc4', glow: '#7fe6ff', hi: '#d8dee6', dark: '#2c3340'},
  v: {name: 'Vex Collective', acc: '#c63c3c', glow: '#ff7a2e', hi: '#e9c46a', dark: '#34343c'}
};
export const DEFAULT_ORDERS = [
  {id: 'move', label: 'Move', key: 'M'}, {id: 'attack', label: 'Attack', key: 'A'}, {id: 'patrol', label: 'Patrol', key: 'P'},
  {id: 'guard', label: 'Guard', key: 'G'}, {id: 'stop', label: 'Stop', key: 'S'}, {id: 'reclaim', label: 'Reclaim', key: 'E'},
  {id: 'repair', label: 'Repair', key: 'R'}, {id: 'fire', label: 'Fire at will', key: 'F', group: 'fire', active: true},
  {id: 'hold', label: 'Hold fire', key: 'H', group: 'fire'}
];
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
let uid = 0;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = n => { n = +n || 0; const a = Math.abs(n); return a >= 1e5 ? (n / 1e3).toFixed(0) + 'k' : a >= 1e4 ? (n / 1e3).toFixed(1) + 'k' : Math.round(n).toLocaleString('en-US'); };
const fmtS = n => { n = +n || 0; return n >= 999500 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 9950 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(Math.round(n)); };
const fmtR = n => { n = +n || 0; if (Math.abs(n) < .05) return '0'; return Math.abs(n) >= 100 ? Math.round(n).toLocaleString('en-US') : n.toFixed(1); };
const costOf = c => typeof c === 'number' ? {m: c, e: 0} : {m: c?.m || 0, e: c?.e || 0};
const tierB = t => t ? `<span class="tb t${t}">T${t}</span>` : '';
function injectCSS() {
  if (document.getElementById('shh-css')) return;
  const s = document.createElement('style'); s.id = 'shh-css'; s.textContent = CSS; document.head.appendChild(s);
}

export function createHUD(root, styleId = 'classic', opts = {}) {
  injectCSS();
  if (getComputedStyle(root).position === 'static') root.style.position = 'relative';
  const id = ++uid, t0 = performance.now();
  const S = {style: LAYOUT[styleId] ? styleId : 'classic', faction: opts.faction || 'a', res: null, sel: [], selPick: null, selSig: null, alerts: [], buildHtml: null, scroll: {},
    build: [], buildPick: null, tab: 'eco', orders: DEFAULT_ORDERS.map(o => ({...o})), orderPick: null, time: null, feed: [],
    draw: null, mmFns: opts.onMinimap ? [opts.onMinimap] : [], armed: false, menuOpen: false};
  const el = document.createElement('div'); el.className = 'shh';
  root.appendChild(el);
  let R = {}; // element refs for the current style
  const q = s => el.querySelector(s);

  // ---------- blocks ----------
  const B = {
    menu() {
      const d = document.createElement('div'); d.className = 'pn b-menu';
      d.innerHTML = `<button class="mbtn" title="Menu (F10)" aria-label="Menu">${svg('menu')}<span>Menu</span></button>
        <div class="mdrop" hidden><button data-a="resume">${svg('pause')}Resume</button><button data-a="options">${svg('menu')}Options</button><button data-a="quit">${svg('stop')}Exit to menu</button></div>`;
      d.querySelector('.mbtn').onclick = () => toggleMenu();
      d.querySelector('.mdrop').onclick = e => { const b = e.target.closest('button'); if (!b) return; toggleMenu(false); opts.onMenu?.(b.dataset.a); };
      return d;
    },
    res() {
      const d = document.createElement('div'); d.className = 'pn b-res';
      d.innerHTML = [['m', 'Metal', 'metal'], ['e', 'Energy', 'energy']].map(([k, n, ic]) => `
        <div class="res" data-r="${k}"><div class="ri">${svg(ic)}</div>
          <div class="rb"><div class="rl"><b>${n}</b><span class="rv"><span class="rs">0</span><span class="rmx"> / 0</span></span></div>
          <div class="bar"><i class="fill"></i><s class="tick" style="left:25%"></s><s class="tick" style="left:50%"></s><s class="tick" style="left:75%"></s></div></div>
          <div class="rf"><span class="in">+0</span><span class="out">−0</span></div><em class="rw"></em></div>`).join('');
      return d;
    },
    env() {
      const d = document.createElement('div'); d.className = 'pn b-env';
      d.innerHTML = `<div class="sun"><svg class="dial" viewBox="0 0 64 34" aria-hidden="true"><defs><clipPath id="shhc${id}"><rect x="0" y="0" width="64" height="29"/></clipPath></defs>
          <path class="arc" d="M5 29a27 27 0 0 1 54 0"/><path class="hz" d="M1 29h62"/>
          <g clip-path="url(#shhc${id})"><g class="sb"><circle class="sd" r="4.2"/><path class="sr" d="M0-7v-2M0 7v2M-7 0h-2M7 0h2M-5-5l-1.4-1.4M5 5l1.4 1.4M-5 5l-1.4 1.4M5-5l1.4-1.4"/></g><g class="mb"><path class="md" d="M3.2 1.8A4.2 4.2 0 0 1-1.8-3.2a4.2 4.2 0 1 0 5 5z"/></g></g></svg>
          <div class="et"><b class="tday">Day</b><span class="tsol">Solar 0%</span></div></div>
        <div class="wnd"><svg class="comp" viewBox="-18 -18 36 36" aria-hidden="true"><circle class="ring" r="15"/><path class="nt" d="M0-15v3.5M15 0h-2.5M0 15v-2.5M-15 0h2.5"/><path class="nm" d="M0-18.5l2.2 3.2h-4.4z"/>
          <g class="wa"><path class="ar" d="M0-10.5l4.6 7.2H1.5V9h-3V-3.3h-3.1z"/></g></svg>
          <div class="et"><b>Wind <span class="tdir">N</span></b><span class="twl"><span class="twnd">0%</span><span class="wbars"><i></i><i></i><i></i><i></i><i></i></span></span></div></div>`;
      return d;
    },
    mini() {
      const d = document.createElement('div'); d.className = 'pn b-mini';
      const L = 'ABCDEFGH'.split('').map(c => `<span>${c}</span>`).join(''), N = [1, 2, 3, 4, 5, 6, 7, 8].map(c => `<span>${c}</span>`).join('');
      d.innerHTML = `<div class="mf"><canvas></canvas><div class="gx">${L}</div><div class="gy">${N}</div><i class="sweep"></i><i class="cb c1"></i><i class="cb c2"></i><i class="cb c3"></i><i class="cb c4"></i></div>`;
      const cv = d.querySelector('canvas'), mf = d.querySelector('.mf');
      let drag = false;
      const pick = e => { const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; if (x < 0 || y < 0 || x > 1 || y > 1) return; S.mmFns.forEach(f => f(x, y, e)); };
      mf.addEventListener('pointerdown', e => { drag = true; mf.setPointerCapture?.(e.pointerId); pick(e); });
      mf.addEventListener('pointermove', e => drag && pick(e));
      mf.addEventListener('pointerup', () => drag = false); mf.addEventListener('pointercancel', () => drag = false);
      return d;
    },
    sel() { const d = document.createElement('div'); d.className = 'pn b-sel'; d.innerHTML = '<div class="sc"></div>'; d.querySelector('.sc').onclick = e => { const b = e.target.closest('[data-id]'); if (b) S.selPick?.(b.dataset.id, e); }; return d; },
    ord() {
      const d = document.createElement('div'); d.className = 'pn b-ord'; d.innerHTML = '<div class="og"></div>';
      d.querySelector('.og').onclick = e => { const b = e.target.closest('button'); if (b) pickOrder(b.dataset.id); };
      return d;
    },
    build() {
      const d = document.createElement('div'); d.className = 'pn b-build';
      d.innerHTML = `<div class="tabs" role="tablist">${TABS.map(([k, n, sn]) => `<button role="tab" data-k="${k}" title="${n}"><span class="tn">${n}</span><span class="ts">${sn}</span><span class="tc"></span></button>`).join('')}</div><div class="bwrap"><div class="bgrid"></div><button class="bmore up" tabindex="-1" aria-label="Scroll up">${svg('chevron')}</button><button class="bmore dn" tabindex="-1" aria-label="Show more">${svg('chevron')}</button></div>`;
      d.querySelector('.tabs').onclick = e => { const b = e.target.closest('button'); if (b) { S.tab = b.dataset.k; renderBuild(); } };
      const g = d.querySelector('.bgrid');
      g.addEventListener('scroll', () => { S.scroll[S.tab] = g.scrollTop; hideTip(); moreHint(); }, {passive: true});
      d.querySelector('.bmore.up').onclick = () => g.scrollBy({top: -g.clientHeight * .85, behavior: 'smooth'});
      d.querySelector('.bmore.dn').onclick = () => g.scrollBy({top: g.clientHeight * .85, behavior: 'smooth'});
      g.onclick = e => { const b = e.target.closest('.bi'); if (b) pickBuild(b.dataset.id, e, false); };
      g.oncontextmenu = e => { const b = e.target.closest('.bi'); if (b) { e.preventDefault(); pickBuild(b.dataset.id, e, true); } };
      g.onpointerover = e => { const b = e.target.closest('.bi'); if (b) showTip(b); };
      g.onpointerout = e => { const b = e.target.closest('.bi'); if (b && !b.contains(e.relatedTarget)) hideTip(); };
      g.addEventListener('focusin', e => { const b = e.target.closest('.bi'); if (b) showTip(b); });
      g.addEventListener('focusout', hideTip);
      return d;
    },
    feed() { const d = document.createElement('div'); d.className = 'b-feed'; d.innerHTML = '<div class="fl" aria-live="polite"></div>'; return d; }
  };

  function mount() {
    el.dataset.style = S.style; el.dataset.f = S.faction; applyFaction();
    el.innerHTML = '';
    const lay = LAYOUT[S.style], heads = HEAD[S.style] || {};
    R = {};
    for (const [dock, blocks] of Object.entries(lay)) {
      const dk = document.createElement('div'); dk.className = 'dock d-' + dock; el.appendChild(dk);
      for (const b of blocks) { const n = B[b](); if (heads[b]) { const h = document.createElement('div'); h.className = 'ph'; h.textContent = heads[b]; n.prepend(h); } dk.appendChild(n); R[b] = n; }
    }
    const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; el.appendChild(tip); R.tip = tip;
    const pause = document.createElement('div'); pause.className = 'scrim'; pause.hidden = !S.menuOpen; el.appendChild(pause); R.scrim = pause;
    pause.onclick = () => toggleMenu(false);
    R.canvas = R.mini.querySelector('canvas'); R.ctx = R.canvas.getContext('2d');
    R.resEls = {m: R.res.querySelector('[data-r=m]'), e: R.res.querySelector('[data-r=e]')};
    { const a = document.createElement('div'); a.className = 'dock d-alert'; a.innerHTML = '<div class="al" role="alert"></div>'; el.appendChild(a); R.alerts = a.firstChild; }
    S.selSig = null; S.buildHtml = null;
    renderRes(); renderTime(); renderSel(); renderOrders(); renderBuild(); renderFeed(); renderAlerts(); fit(); sizeCanvas(); moreHint();
    if (S.menuOpen) toggleMenu(true);
  }
  function applyFaction() {
    const f = FACTIONS[S.faction] || FACTIONS.a;
    el.style.setProperty('--acc', f.acc); el.style.setProperty('--glow', f.glow); el.style.setProperty('--hi', f.hi); el.style.setProperty('--fdark', f.dark);
  }
  function toggleMenu(v = !S.menuOpen) {
    S.menuOpen = v; const dd = R.menu?.querySelector('.mdrop'); if (dd) dd.hidden = !v; if (R.scrim) R.scrim.hidden = !v;
    R.menu?.classList.toggle('open', v);
  }

  // ---------- resources ----------
  function renderRes() {
    const r = S.res; if (!r || !R.resEls) return;
    for (const k of ['m', 'e']) {
      const n = R.resEls[k], cur = r[k] || 0, max = r[k + 'Max'] || 1, inc = r[k + 'In'] || 0, out = r[k + 'Out'] || 0, f = Math.max(0, Math.min(1, cur / max)), net = inc - out;
      n.querySelector('.fill').style.width = (f * 100).toFixed(1) + '%';
      n.querySelector('.rs').textContent = fmt(cur); n.querySelector('.rmx').textContent = ' / ' + fmt(max);
      n.querySelector('.in').textContent = '+' + fmtR(inc); n.querySelector('.out').textContent = out < .05 ? '0' : '−' + fmtR(out);
      const st = f < .03 && net < 0 ? 'stall' : f < .15 && net < 0 ? 'low' : f > .985 && net > 0 ? 'full' : '';
      if (n.dataset.st !== st) { n.dataset.st = st; n.querySelector('.rw').textContent = st === 'stall' ? 'Stalling' : st === 'low' ? 'Low' : st === 'full' ? 'Overflow' : ''; }
      n.title = `${k === 'm' ? 'Metal' : 'Energy'}: ${fmt(cur)} of ${fmt(max)} stored, +${fmtR(inc)} income, −${fmtR(out)} use per second${st === 'stall' ? ' — production is slowed' : st === 'full' ? ' — storage full, income wasted' : ''}`;
    }
  }
  // ---------- time / wind ----------
  function renderTime() {
    const t = S.time; if (!t || !R.env) return;
    const df = ((t.dayFrac ?? .5) % 1 + 1) % 1, th = (df - .25) * Math.PI * 2;
    const elev = t.sunElev ?? Math.sin(th) * 1.1;
    const sx = 32 - 27 * Math.cos(th), sy = 29 - 27 * Math.sin(th);
    R.env.querySelector('.sb').setAttribute('transform', `translate(${sx.toFixed(2)} ${sy.toFixed(2)})`);
    R.env.querySelector('.mb').setAttribute('transform', `translate(${(64 - sx).toFixed(2)} ${(58 - sy).toFixed(2)})`);
    const solar = Math.max(0, Math.sin(elev)) * 100, hh = Math.floor(df * 24), mm = Math.floor((df * 24 - hh) * 60);
    const phase = elev > .25 ? 'Day' : elev > -.02 ? (df < .5 ? 'Dawn' : 'Dusk') : 'Night';
    R.env.querySelector('.tday').textContent = `${phase} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    R.env.querySelector('.tsol').textContent = `Solar ${solar.toFixed(0)}%`;
    R.env.dataset.night = elev <= -.02 ? '1' : '';
    const wd = t.windDir || 0, ws = Math.max(0, Math.min(1, t.windStrength ?? 0)), deg = wd * 180 / Math.PI;
    R.env.querySelector('.wa').setAttribute('transform', `rotate(${deg.toFixed(1)})`);
    R.env.querySelector('.tdir').textContent = COMPASS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
    R.env.querySelector('.twnd').textContent = `${(ws * 100).toFixed(0)}%`;
    R.env.querySelectorAll('.wbars i').forEach((b, i) => b.classList.toggle('on', ws * 5 > i + .15));
    R.env.title = `Sun ${(elev * 57.3).toFixed(0)}° above horizon (solar at ${solar.toFixed(0)}%). Wind blowing ${COMPASS[Math.round((((deg % 360) + 360) % 360) / 45) % 8]} at ${(ws * 100).toFixed(0)}% strength.`;
  }
  // ---------- selection ----------
  function renderSel() {
    const box = R.sel?.querySelector('.sc'); if (!box) return;
    const list = S.sel || [];
    const groups = [], gm = {}, u0 = list[0] || {};
    for (const u of list) { const k = u.id + '|' + (u.tier || ''); if (!gm[k]) { gm[k] = {id: u.id, u, n: 0, hp: 0, max: 0}; groups.push(gm[k]); } const g = gm[k]; g.n++; g.hp += u.hp ?? 1; g.max += u.maxHp ?? 1; }
    const sig = list.length === 1 ? ['one', u0.id, u0.label, u0.sub, u0.tier, u0.vet || 0, u0.info || '', u0.progress != null, S.faction, S.style].join('|') : groups.map(g => g.id + g.n).join(',');
    if (sig !== S.selSig) {
      S.selSig = sig; box.parentElement.dataset.n = list.length > 1 ? 'many' : list.length ? 'one' : 'none';
      if (!list.length) box.innerHTML = `<div class="none">${svg('move')}<b>Nothing selected</b><span>Click a unit or draw a box</span></div>`;
      else if (list.length === 1) {
        const u = list[0], v = Math.max(0, Math.min(3, u.vet || 0));
        box.innerHTML = `<div class="card"><div class="cp">${svg(u.icon || iconFor(u.id))}${tierB(u.tier)}</div>
          <div class="cd"><b class="cn">${esc(u.label || u.id)}</b><span class="cs">${esc(u.sub || (FACTIONS[u.faction || S.faction]?.name || ''))}</span>
          <div class="vet" title="Veterancy ${v} of 3">${[0, 1, 2].map(i => `<i class="${i < v ? 'on' : ''}">${svg(S.style === 'cartoon' ? 'star' : 'chevron')}</i>`).join('')}<em>${['Recruit', 'Veteran', 'Elite', 'Ace'][v]}</em></div>
          <div class="hp"><i></i></div><span class="hpn"></span>${u.info ? `<span class="cx">${esc(u.info)}</span>` : ''}${u.progress != null ? '<div class="pg"><i></i></div>' : ''}</div></div>`;
      } else {
        box.innerHTML = `<div class="mh"><b>${list.length} units</b><span>${groups.length} type${groups.length > 1 ? 's' : ''}</span></div><div class="mg">${groups.map(g =>
          `<button class="tile" data-id="${esc(g.id)}" title="${esc(g.u.label || g.id)} ×${g.n}">${svg(g.u.icon || iconFor(g.id))}${g.n > 1 ? `<span class="cnt">${g.n}</span>` : ''}${tierB(g.u.tier)}<i class="mhp"><i></i></i></button>`).join('')}</div>`;
      }
    }
    if (list.length === 1) {
      const u = list[0], f = Math.max(0, Math.min(1, (u.hp ?? 1) / (u.maxHp || 1)));
      const bar = box.querySelector('.hp i'); if (bar) { bar.style.width = (f * 100).toFixed(1) + '%'; bar.dataset.l = f < .3 ? 'low' : f < .6 ? 'mid' : ''; }
      const t = box.querySelector('.hpn'); if (t) t.textContent = `${fmt(u.hp ?? 0)} / ${fmt(u.maxHp ?? 0)}`;
      const p = box.querySelector('.pg i'); if (p) p.style.width = (Math.max(0, Math.min(1, u.progress)) * 100).toFixed(1) + '%';
    } else if (list.length > 1) {
      box.querySelectorAll('.tile').forEach((b, i) => { const g = groups[i]; if (!g) return; const f = g.hp / (g.max || 1); const m = b.querySelector('.mhp i'); m.style.width = (f * 100).toFixed(0) + '%'; m.dataset.l = f < .3 ? 'low' : f < .6 ? 'mid' : ''; });
    }
  }
  // ---------- orders ----------
  function renderOrders() {
    const g = R.ord?.querySelector('.og'); if (!g) return;
    g.innerHTML = S.orders.map(o => `<button data-id="${esc(o.id)}" class="ob${o.active ? ' on' : ''}${o.group ? ' tg' : ''}" ${o.disabled ? 'disabled' : ''} title="${esc(o.title || o.label)}${o.key ? ' (' + o.key + ')' : ''}" aria-pressed="${!!o.active}">${svg(o.icon || o.id)}<span class="ol">${esc(o.label)}</span>${o.key ? `<kbd>${esc(o.key)}</kbd>` : ''}</button>`).join('');
  }
  function pickOrder(oid) {
    const o = S.orders.find(x => x.id === oid); if (!o || o.disabled) return;
    if (o.group) { S.orders.forEach(x => { if (x.group === o.group) x.active = x === o; }); }
    else if (o.toggle) o.active = !o.active;
    else { S.orders.forEach(x => { if (!x.group && !x.toggle) x.active = x === o && !['stop'].includes(o.id); }); }
    renderOrders(); S.orderPick?.(oid, o);
  }
  // ---------- build ----------
  function itemsOf(cat) { return S.build.filter(it => (it.cat || catOf(it.id)) === cat); }
  function renderBuild() {
    if (!R.build) return;
    R.build.querySelectorAll('.tabs button').forEach(b => {
      const k = b.dataset.k, n = itemsOf(k), qn = n.reduce((a, it) => a + (it.queued || 0), 0);
      b.classList.toggle('on', k === S.tab); b.setAttribute('aria-selected', k === S.tab); b.disabled = !n.length;
      b.querySelector('.tc').textContent = qn ? qn : '';
    });
    const items = itemsOf(S.tab);
    const html = items.map((it, i) => {
      const c = costOf(it.cost);
      return `<button class="bi${it.locked ? ' lk' : ''}${it.queued ? ' qd' : ''}" data-id="${esc(it.id)}" data-i="${i}" aria-label="${esc(it.label)}${it.locked ? ' (locked)' : ''}">
        <span class="bic">${svg(it.icon || iconFor(it.id))}</span>${tierB(it.tier)}<kbd>${KEYS[i] || ''}</kbd>
        <span class="bl">${esc(it.label)}</span><span class="bc"><span class="cm">${fmtS(c.m)}</span><span class="ce">${fmtS(c.e)}</span></span>
        ${it.queued ? `<span class="qn">${it.queued}</span>` : ''}${it.locked ? `<span class="lki">${svg('lock')}</span>` : ''}</button>`;
    }).join('') || '<div class="empty">Select a builder to see what it can build</div>';
    // only touch the page when something changed, so hovering and clicking survive frequent updates
    const key = S.tab + '|' + html; if (key === S.buildHtml) return;
    const g = R.build.querySelector('.bgrid'); S.buildHtml = key; g.innerHTML = html; g.scrollTop = S.scroll[S.tab] || 0; moreHint();
    if (R.tip && !R.tip.hidden) { const b = S.tipId && g.querySelector(`.bi[data-id="${CSS_ESC(S.tipId)}"]`); b ? showTip(b) : hideTip(); }
  }
  function moreHint() {
    const g = R.build?.querySelector('.bgrid'); if (!g) return; const w = g.parentElement, up = g.scrollTop > 4, dn = g.scrollTop + g.clientHeight < g.scrollHeight - 4;
    w.classList.toggle('ms', g.scrollHeight > g.clientHeight + 4); w.classList.toggle('mu', up); w.classList.toggle('md', dn);
  }
  function pickBuild(bid, e, remove) {
    const it = S.build.find(x => x.id === bid); if (!it) return;
    const b = R.build.querySelector(`.bi[data-id="${CSS_ESC(bid)}"]`);
    if (it.locked) { b?.classList.remove('deny'); void b?.offsetWidth; b?.classList.add('deny'); return; }
    b?.classList.remove('pop'); void b?.offsetWidth; b?.classList.add('pop');
    S.buildPick?.(bid, it, {remove, shift: !!e?.shiftKey});
  }
  const CSS_ESC = s => (window.CSS?.escape ? window.CSS.escape(s) : s);
  function showTip(b) {
    const it = S.build.find(x => x.id === b.dataset.id); if (!it || !R.tip) return;
    const c = costOf(it.cost); S.tipId = it.id;
    R.tip.innerHTML = `<div class="th">${svg(it.icon || iconFor(it.id))}<b>${esc(it.label)}</b>${tierB(it.tier)}</div>
      ${it.desc ? `<p>${esc(it.desc)}</p>` : ''}
      <div class="tr"><span class="cm">${svg('metal')}${fmt(c.m)}</span><span class="ce">${svg('energy')}${fmt(c.e)}</span>${it.time ? `<span class="tt" title="Build time with the current builder">${svg('clock')}${it.time >= 60 ? Math.floor(it.time / 60) + 'm ' + String(Math.round(it.time % 60)).padStart(2, '0') + 's' : Math.round(it.time) + 's'}</span>` : ''}</div>
      ${it.locked ? `<div class="tl">${svg('lock')}${esc(it.lockedReason || 'Locked — needs a higher-tier builder')}</div>` : `<div class="tk">Click to place${KEYS[+b.dataset.i] ? ` · hotkey B then ${KEYS[+b.dataset.i]}` : ''}${it.queued ? ' · right-click removes one' : ''}</div>`}`;
    R.tip.hidden = false;
    const er = el.getBoundingClientRect(), br = b.getBoundingClientRect(), tr = R.tip.getBoundingClientRect();
    // beside a narrow column, above a wide bottom bar: never on top of the tabs, the orders or the buttons
    const dk = (R.build.closest('.dock') || R.build).getBoundingClientRect(); let x, y;
    if (dk.width < er.width * .45) { y = Math.min(er.height - tr.height - 4, br.top - er.top); x = dk.left - er.left < er.width / 2 ? dk.right - er.left + 8 : dk.left - er.left - tr.width - 8; }
    else { x = br.left - er.left + br.width / 2 - tr.width / 2; y = Math.min(dk.top, R.build.getBoundingClientRect().top) - er.top - tr.height - 8; }
    R.tip.style.left = Math.max(4, Math.min(er.width - tr.width - 4, x)) + 'px'; R.tip.style.top = Math.max(4, y) + 'px';
  }
  function hideTip() { if (R.tip) R.tip.hidden = true; }
  // ---------- feed ----------
  const ICK = {info: 'info', warn: 'warn', alert: 'alert', good: 'check', bad: 'alert', error: 'alert', success: 'check'};
  function renderFeed() {
    if (!R.feed) return;
    R.feed.querySelector('.fl').innerHTML = S.feed.map(m => `<div class="msg k-${m.kind}" data-k="${m.key}">${svg(ICK[m.kind] || 'info')}<time>${m.stamp}</time><p>${esc(m.text)}</p></div>`).join('');
  }
  function message(text, kind = 'info', at = null) { // at: game time in seconds for the stamp (default: time since the HUD opened)
    kind = ICK[kind] ? ({bad: 'alert', error: 'alert', success: 'good'}[kind] || kind) : 'info';
    const s = Math.floor((performance.now() - t0) / 1000), key = Math.random().toString(36).slice(2);
    S.feed.push({text, kind, key, stamp: `${Math.floor((at ?? s) / 60)}:${String(Math.floor((at ?? s) % 60)).padStart(2, '0')}`});
    if (S.feed.length > 5) S.feed.shift();
    renderFeed();
    setTimeout(() => { const n = R.feed?.querySelector(`[data-k="${key}"]`); n?.classList.add('out'); setTimeout(() => { S.feed = S.feed.filter(m => m.key !== key); n?.remove(); }, 600); }, 9000);
  }
  // ---------- alert banners ----------
  function renderAlerts() {
    if (!R.alerts) return;
    R.alerts.innerHTML = S.alerts.map((a, i) => `<div class="ab k-${a.kind}" data-i="${i}"><span class="abi">${svg(a.icon)}</span><div class="abt"><b>${esc(a.text)}</b>${a.sub ? `<span>${esc(a.sub)}</span>` : ''}</div>${a.left != null ? '<span class="abc"></span>' : ''}<i class="abp"><i></i></i></div>`).join('');
    el.classList.toggle('has-alert', S.alerts.length > 0); tickAlerts(0);
  }
  function tickAlerts(dt) {
    let gone = false;
    S.alerts.forEach((a, i) => {
      if (a.over != null) { a.over -= dt; if (a.over <= 0) { a.dead = gone = true; return; } }
      else if (a.left != null) { if (!a.manual) a.left = Math.max(0, a.left - dt); if (a.left <= 0) a.over = a.done ? 3 : 1.6; }
      const n = R.alerts?.children[i]; if (!n) return; const c = n.querySelector('.abc'), s = Math.ceil(a.left ?? 0);
      if (c) { const t = a.over != null ? (a.done || '0:00') : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (c.textContent !== t) c.textContent = t; }
      n.querySelector('.abp i').style.width = (a.left != null ? Math.min(1, a.left / (a.total || 1)) * 100 : 100).toFixed(1) + '%'; n.classList.toggle('hot', a.left != null && a.left <= 10);
    });
    if (gone) { S.alerts = S.alerts.filter(a => !a.dead); renderAlerts(); }
  }
  function alert(text, seconds = null, o = {}) {
    const id = o.id ?? text; let a = S.alerts.find(x => x.id === id && !x.dead);
    const kind = ['danger', 'warn', 'friendly'].includes(o.kind) ? o.kind : 'danger';
    if (!a) { a = {id, total: seconds}; S.alerts.push(a); if (S.alerts.length > 3) S.alerts.shift(); a.fresh = true; }
    const same = !a.fresh && a.text === text && a.kind === kind && a.sub === o.sub && (a.left != null) === (seconds != null); a.fresh = false;
    Object.assign(a, {text, kind, sub: o.sub, done: o.done, icon: o.icon || (kind === 'warn' ? 'warn' : kind === 'friendly' ? 'launch' : 'nuke')});
    if (seconds != null) { a.left = Math.max(0, seconds); a.total = Math.max(a.total || 0, seconds); if (a.left > 0) a.over = null; } else { a.left = null; a.over = o.hold ?? 8; }
    if (same) tickAlerts(0); else renderAlerts();
    return {set(s) { a.manual = true; a.left = Math.max(0, s); a.total = Math.max(a.total || 0, s); if (s > 0) a.over = null; tickAlerts(0); }, text(t) { a.text = t; renderAlerts(); }, close() { dismissAlert(id); }};
  }
  function dismissAlert(id) { S.alerts = id === undefined ? [] : S.alerts.filter(a => a.id !== id); renderAlerts(); }
  // ---------- minimap ----------
  function sizeCanvas() {
    const c = R.canvas; if (!c) return; const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  }
  let raf = 0, last = 0, lastA = performance.now();
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - lastA > 100) { const d = Math.min(1, (now - lastA) / 1000); lastA = now; if (S.alerts.length) tickAlerts(d); }
    if (now - last < 66 || !S.draw || !R.ctx) return; last = now;
    const c = R.canvas, d = c.width / Math.max(1, c.clientWidth);
    R.ctx.setTransform(d, 0, 0, d, 0, 0);
    try { S.draw(R.ctx, c.clientWidth, c.clientHeight, now / 1000); } catch (e) { console.error(e); S.draw = null; }
  }
  raf = requestAnimationFrame(loop);
  // ---------- sizing ----------
  function fit() {
    const w = el.clientWidth || 1280, h = el.clientHeight || 720;
    const s = Math.max(.86, Math.min(1.5, Math.min(w / 1280, h / 720)));
    el.style.fontSize = (13 * s).toFixed(2) + 'px';
    el.dataset.compact = w / (13 * s) < 92 ? '1' : '';
    el.dataset.short = h / (13 * s) < 56 ? '1' : '';
  }
  const ro = new ResizeObserver(() => { fit(); sizeCanvas(); hideTip(); moreHint(); }); ro.observe(el);
  // ---------- hotkeys (opt-in) ----------
  function onKey(e) {
    if (e.target.closest?.('input,textarea,select,[contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    if (k === 'F10') { e.preventDefault(); toggleMenu(); return; }
    if (k === 'Escape') { if (S.menuOpen) toggleMenu(false); setArmed(false); return; }
    if (k === 'B') { setArmed(!S.armed); return; }
    if (S.armed) {
      if (k === 'Tab') { e.preventDefault(); const i = TABS.findIndex(t => t[0] === S.tab), n = TABS.length; for (let j = 1; j <= n; j++) { const c = TABS[(i + (e.shiftKey ? -j : j) + n * 2) % n][0]; if (itemsOf(c).length) { S.tab = c; break; } } renderBuild(); return; }
      const i = KEYS.indexOf(k), it = itemsOf(S.tab)[i]; if (it) { e.preventDefault(); pickBuild(it.id, e, false); if (!it.locked) setArmed(false); } return;
    }
    const o = S.orders.find(x => (x.key || '').toUpperCase() === k); if (o) { e.preventDefault(); pickOrder(o.id); }
  }
  function setArmed(v) { S.armed = v; el.classList.toggle('armed', v); }
  if (opts.hotkeys) addEventListener('keydown', onKey);

  mount();
  const api = {
    el, get minimapCanvas() { return R.canvas; },
    setResources(r) { S.res = {...S.res, ...r}; renderRes(); },
    setSelection(list, onPick) { S.sel = Array.isArray(list) ? list : list ? [list] : []; if (onPick) S.selPick = onPick; renderSel(); },
    setBuildMenu(items, onPick) {
      S.build = items || []; if (onPick) S.buildPick = onPick;
      if (!itemsOf(S.tab).length) { const t = TABS.find(([k]) => itemsOf(k).length); if (t) S.tab = t[0]; }
      renderBuild();
    },
    setMinimap(fn) { S.draw = fn; last = 0; },
    onMinimap(fn) { S.mmFns.push(fn); },
    message, alert, dismissAlert,
    setTime(t) { S.time = {...S.time, ...t}; renderTime(); },
    setOrders(buttons, onPick) { if (buttons) S.orders = buttons.map(o => ({...o})); if (onPick) S.orderPick = onPick; renderOrders(); },
    setStyle(sid) { if (!LAYOUT[sid] || sid === S.style) return; S.style = sid; hideTip(); mount(); },
    setFaction(f) { if (!FACTIONS[f]) return; S.faction = f; el.dataset.f = f; applyFaction(); S.selSig = null; renderSel(); },
    get style() { return S.style; }, get faction() { return S.faction; },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', onKey); el.remove(); }
  };
  return api;
}
