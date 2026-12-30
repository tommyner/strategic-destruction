// Strategic Destruction in-game HUD. Owned by the UI agent.
// Framework-free DOM overlay: createHUD(root, styleId, opts) puts an absolutely positioned layer over `root`
// (any container that holds the game canvas). Only panels take pointer events; the battlefield stays clickable.
// API (SPEC.md): setResources, setSelection, setBuildMenu, setMinimap, message, setTime, setOrders, destroy.
// alert(text, seconds?, {kind: 'danger'|'warn'|'friendly', id, icon, sub, done}) -> {set(seconds), text(t), close()}: big warning banner with countdown.
//   Calling it again with the same id (default: the text) updates the banner instead of adding one. set() takes over the clock (use it with
//   game time); without set() it counts down in real time. At 0 it shows `done` and closes. dismissAlert(id) removes one, or all without an id.
// Pictures: opts {renderer, bank} (or portraits: an object from ui_portraits.js) puts rendered unit pictures on every button; line icons stand in until one is ready.
//   repaint() draws all pictures again (team colour changes do it by themselves), setAccent({acc, glow, hi}) overrides the accent.
//   Selection items may carry faction, queue: [ids], prod: id (factory queue row) next to progress.
// Extras: setStyle(id), setFaction('a'|'v'), onMinimap(fn), el, minimapCanvas.
// Conventions: setTime.dayFrac 0 = midnight, .25 sunrise, .5 noon, .75 sunset; sunElev in radians (optional,
// derived from dayFrac when missing); windDir in radians, compass bearing the wind blows TOWARD (0 = north/up on
// the minimap, clockwise); windStrength 0..1. Costs are {m, e} (a plain number means metal only).
import {svg, iconFor, catOf} from './ui_icons.js';
import {CSS} from './ui_styles.js';
import {createPortraits} from './ui_portraits.js';
import {infoOf, softName} from './ui_info.js';
import {ORDERS as OK, GLOBAL as GK, buildKeys, keyOf, label as keyLabel} from './keys.js';

import {strikeBar} from './ui_strike.js';
export const STYLES = [
  {id: 'classic', name: 'Classic sidebar', blurb: 'One command column on the left with the minimap on top, orders and the build grid below, and a resource strip across the top. Bevelled gunmetal with amber readouts.'},
  {id: 'modern', name: 'Clean modern', blurb: 'Floating frosted-glass cards and thin type. Selection, orders and builds share one bottom-centre command card so the battlefield stays open.'}
];

// which block goes in which dock, per style (docks are positioned by ui_styles.js)
const LAYOUT = {
  classic: {top: ['menu', 'res', 'strike', 'env'], side: ['mini', 'sel', 'ord', 'build'], feed: ['feed']},
  modern: {top: ['res'], tr: ['strike', 'env', 'menu'], bl: ['mini'], cmd: ['sel', 'ord', 'build'], feed: ['feed']}
};
// the build menu in groups: by kind of building or unit, or by tier when the player prefers that. The choice stays on this device
const KINDS = ['Metal', 'Energy', 'Storage', 'Land', 'Air', 'Sea', 'Builders', 'Main force', 'Guns', 'Long range', 'Artillery', 'Anti-air', 'Against ships', 'Missiles', 'Walls', 'Shields', 'Radar', 'Sonar', 'Jamming', 'Satellites', 'Support'];
function kindOf(id, d, cat) {
  if (!d) return 'Support'; const w = d.weapons || [], far = Math.max(0, ...w.map(q => q.range || 0));
  if (d.kind === 'unit') return d.builder ? 'Builders' : d.group === 'artillery' || /artillery/.test(id) ? 'Artillery' : !w.length || /^(radar|sonar|jammer)_/.test(id) ? 'Support' : w.some(q => q.air) && !w.some(q => q.ground || q.sea) && !d.air ? 'Anti-air' : 'Main force';
  if (cat === 'eco') return d.extractor || d.converter ? 'Metal' : d.income?.e > 0 || d.solar || d.wind || d.tidal ? 'Energy' : 'Storage';
  if (cat === 'fac') return /airfield|seaplane/.test(id) ? 'Air' : /naval|sub_yard/.test(id) ? 'Sea' : 'Land';
  if (cat === 'sen') return /jammer/.test(id) ? 'Jamming' : /satellite|orbital/.test(id) ? 'Satellites' : /sonar/.test(id) ? 'Sonar' : 'Radar';
  if (/mine|wall/.test(id)) return 'Walls'; if (d.shield || d.antiMissile || /air_pad/.test(id)) return 'Shields'; if (/silo/.test(id)) return 'Missiles';
  if (/torpedo|depth|coastal/.test(id)) return 'Against ships'; if (w.length && !w.some(q => q.ground)) return 'Anti-air'; return far > 520 || /howitzer|artillery|mortar/.test(id) ? 'Long range' : 'Guns';
}
const view = {by: 'kind', tier: 0}; try { const o = JSON.parse(localStorage.getItem('sh-build') || '{}'); if (o.by === 'tier') view.by = 'tier'; } catch (e) { /* no storage */ }
const HEAD = {};
const TABS = [['eco', 'Economy', 'Eco'], ['fac', 'Factories', 'Fact'], ['def', 'Defence', 'Def'], ['sen', 'Sensors', 'Sens']];
const PAGED = {}; // styles that show the build menu in pages, with the number of columns
export const FACTIONS = {
  a: {name: 'Argan', acc: '#4f7fc4', glow: '#7fe6ff', hi: '#d8dee6', dark: '#2c3340'},
  v: {name: 'Cavex', acc: '#c63c3c', glow: '#ff7a2e', hi: '#e9c46a', dark: '#34343c'}
};
export const DEFAULT_ORDERS = [
  {id: 'move', label: 'Move', key: OK.move[1]}, {id: 'attack', label: 'Attack', key: OK.attack[1]}, {id: 'patrol', label: 'Patrol', key: OK.patrol[1]},
  {id: 'guard', label: 'Guard', key: OK.guard[1]}, {id: 'stop', label: 'Stop', key: OK.stop[1]}, {id: 'reclaim', label: 'Reclaim', key: OK.reclaim[1]},
  {id: 'repair', label: 'Repair', key: OK.repair[1]}, {id: 'fire', label: 'Fire at will', key: '', group: 'fire', active: true},
  {id: 'hold', label: 'Hold fire', key: '', group: 'fire'}
];
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
let uid = 0;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = n => { n = +n || 0; const a = Math.abs(n); return a >= 1e5 ? (n / 1e3).toFixed(0) + 'k' : a >= 1e4 ? (n / 1e3).toFixed(1) + 'k' : Math.round(n).toLocaleString('en-US'); };
const fmtS = n => { n = +n || 0; return n >= 999500 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 9950 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(Math.round(n)); };
const fmtR = n => { n = +n || 0; if (Math.abs(n) < .05) return '0'; return Math.abs(n) >= 100 ? Math.round(n).toLocaleString('en-US') : n.toFixed(1); };
const costOf = c => typeof c === 'number' ? {m: c, e: 0} : {m: c?.m || 0, e: c?.e || 0};
const badge = s => s ? `<span class="sb sb-${s}" title="${{up: 'Upgrading', off: 'Switched off', assist: 'Assisting'}[s] || ''}">${svg({up: 'upgrading', off: 'power', assist: 'assist'}[s])}</span>` : '';
const tierB = t => t ? `<span class="tb t${t}">T${t}</span>` : '';
function injectCSS() {
  if (document.getElementById('shh-css')) return;
  const s = document.createElement('style'); s.id = 'shh-css'; s.textContent = CSS; document.head.appendChild(s);
}

export function createHUD(root, styleId = 'classic', opts = {}) {
  injectCSS();
  if (getComputedStyle(root).position === 'static') root.style.position = 'relative';
  const id = ++uid, t0 = performance.now();
  const S = {style: LAYOUT[styleId] ? styleId : 'classic', faction: opts.faction || 'a', res: null, sel: [], selPick: null, selSig: null, selNote: '', alerts: [], buildHtml: null, ordHtml: null, qHtml: null, scroll: {}, page: {}, accent: null,
    build: [], buildPick: null, tab: 'eco', orders: DEFAULT_ORDERS.map(o => ({...o})), orderPick: null, time: null, feed: [],
    about: (() => { try { return localStorage.getItem('sh-about2') === 'on'; } catch (e) { return false; } })(), peek: false, draw: null, mmFns: opts.onMinimap ? [opts.onMinimap] : [], menuOpen: false};
  const el = document.createElement('div'); el.className = 'shh';
  root.appendChild(el);
  // ---------- pictures ----------
  const own = !opts.portraits, pics = opts.portraits || (opts.renderer && opts.bank ? createPortraits({renderer: opts.renderer, bank: opts.bank}) : null);
  const facOf = u => FACTIONS[u.faction] ? u.faction : Object.keys(FACTIONS).find(k => (u.sub || '').includes(FACTIONS[k].name)) || S.faction;
  const kept = new Map(); // decoded pictures stay in memory: a rebuilt button shows its picture in the same frame
  const keep = url => { if (!kept.has(url)) { const i = new Image(); i.src = url; i.decode?.().catch(() => {}); kept.set(url, i); if (kept.size > 400) kept.delete(kept.keys().next().value); } return url; };
  const pic = (id, f = S.faction, icon) => { const u = pics?.get(id, f); return u ? `<span class="pi ok" data-pic="${esc(id)}|${f}"><img alt="" draggable="false" decoding="sync" src="${keep(u)}"></span>` : pic0(id, f, icon); };
  const pic0 = (id, f, icon) => `<span class="pi" data-pic="${esc(id)}|${f}">${svg(icon || iconFor(id))}</span>`;
  const putPic = (n, url) => { const i = new Image(); i.alt = ''; i.draggable = false; i.decoding = 'sync'; i.src = keep(url); n.replaceChildren(i); n.classList.add('ok'); };
  function fillPics(box) { if (pics && box) for (const n of [...box.querySelectorAll('[data-pic]:not(.ok)')].reverse()) { const [id, f] = n.dataset.pic.split('|'), u = pics.get(id, f); if (u) putPic(n, u); } } // the last one asked for is drawn first
  const offPics = pics?.onReady((id, f, url) => { for (const n of el.querySelectorAll(`[data-pic="${id}|${f}"]`)) putPic(n, url); });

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
      const cv = d.querySelector('canvas'), mf = d.querySelector('.mf'); mf.title = 'Click: look there. Right-click: send the selection, or set where a factory sends its units. Shift + right-click: more waypoints. Ctrl + right-click: patrol';
      let drag = false;
      const pick = e => { const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; if (x < 0 || y < 0 || x > 1 || y > 1) { if (e.type !== 'pointerup') return; } S.mmFns.forEach(f => f(x, y, e)); };
      mf.addEventListener('pointerdown', e => { drag = true; mf.setPointerCapture?.(e.pointerId); pick(e); });
      mf.addEventListener('pointermove', e => drag && pick(e));
      mf.addEventListener('pointerup', e => { if (drag) pick(e); drag = false; }); mf.addEventListener('contextmenu', e => e.preventDefault()); mf.addEventListener('pointercancel', () => drag = false);
      return d;
    },
    sel() { const d = document.createElement('div'); d.className = 'pn b-sel'; d.innerHTML = '<div class="sc"></div>'; d.querySelector('.sc').onclick = e => { const b = e.target.closest('[data-id]'); if (b) S.selPick?.(b.dataset.id, e); else if (e.target.closest('.ib')) { S.about = !S.about; if (!S.about) S.peek = false; try { localStorage.setItem('sh-about2', S.about ? 'on' : 'off'); } catch (x) { /* private mode */ } renderAbout(); } }; const over = e => { const p = e.type === 'pointerover' && e.pointerType !== 'touch' && !!e.target.closest?.('.cp'); if (p !== S.peek) { S.peek = p; renderAbout(); } }; d.addEventListener('pointerover', over); d.addEventListener('pointerleave', over); return d; }, // the text shows while the pointer is on the picture; the i keeps it open
    ord() {
      const d = document.createElement('div'); d.className = 'pn b-ord'; d.innerHTML = '<div class="og"></div>';
      d.querySelector('.og').onclick = e => { const b = e.target.closest('button'); if (b) pickOrder(b.dataset.id); };
      return d;
    },
    build() {
      const d = document.createElement('div'); d.className = 'pn b-build';
      d.innerHTML = `<div class="tabs" role="tablist">${TABS.map(([k, n, sn]) => `<button role="tab" data-k="${k}" title="${n}"><span class="tn">${n}</span><span class="ts">${sn}</span><span class="tc"></span></button>`).join('')}</div><div class="tf" role="group" aria-label="Tiers" hidden></div><div class="bwrap"><div class="bgrid"></div><button class="bmore up" tabindex="-1" aria-label="Scroll up">${svg('chevron')}</button><button class="bmore dn" tabindex="-1" aria-label="Show more">${svg('chevron')}</button></div><div class="bf"><span class="bft"></span><span class="bpg"></span></div><div class="bq" hidden></div>`;
      // a click on the open tab turns the page (so does Tab after B when there is only one tab)
      d.querySelector('.tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.k === S.tab) turnPage(1, true); S.tab = b.dataset.k; renderBuild(); };
      d.querySelector('.tf').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.t) view.tier = +b.dataset.t; else { view.by = view.by === 'tier' ? 'kind' : 'tier'; try { localStorage.setItem('sh-build', JSON.stringify({by: view.by})); } catch (err) { /* no storage */ } } S.scroll[S.tab] = 0; S.page[S.tab] = 0; b.blur(); renderBuild(); };
      d.querySelector('.bpg').onclick = e => { const b = e.target.closest('button'); if (b) { S.page[S.tab] = +b.dataset.p; renderBuild(); } };
      d.querySelector('.bwrap').addEventListener('wheel', e => { if (PAGED[S.style]) { e.preventDefault(); const n = performance.now(); if (n - (S.wheelT || 0) > 160) { S.wheelT = n; turnPage(e.deltaY > 0 ? 1 : -1); } } }, {passive: false});
      d.querySelector('.bq').onclick = e => { const b = e.target.closest('[data-q]'); if (b) pickBuild(b.dataset.q, e, true); };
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
    strike() { const d = document.createElement('div'); d.className = 'pn b-strike'; S.strike = strikeBar(d); return d; },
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
    const ab = document.createElement('div'); ab.className = 'tip about'; ab.hidden = true; el.appendChild(ab); R.about = ab; S.abSig = '';
    const pause = document.createElement('div'); pause.className = 'scrim'; pause.hidden = !S.menuOpen; el.appendChild(pause); R.scrim = pause;
    pause.onclick = () => toggleMenu(false);
    R.canvas = R.mini.querySelector('canvas'); R.ctx = R.canvas.getContext('2d');
    R.resEls = {m: R.res.querySelector('[data-r=m]'), e: R.res.querySelector('[data-r=e]')};
    { const a = document.createElement('div'); a.className = 'dock d-alert'; a.innerHTML = '<div class="al" role="alert"></div>'; el.appendChild(a); R.alerts = a.firstChild; }
    S.selSig = S.buildHtml = S.ordHtml = S.qHtml = null;
    fit(); renderRes(); renderTime(); renderSel(); renderOrders(); renderQueue(); renderBuild(); renderFeed(); renderAlerts(); sizeCanvas(); moreHint(); renderAbout();
    if (S.menuOpen) toggleMenu(true);
  }
  function applyFaction() {
    const f = {...(FACTIONS[S.faction] || FACTIONS.a), ...S.accent};
    el.style.setProperty('--acc', f.acc); el.style.setProperty('--glow', f.glow); el.style.setProperty('--hi', f.hi); el.style.setProperty('--fdark', f.dark);
  }
  function toggleMenu(v = !S.menuOpen) {
    S.menuOpen = v; const dd = R.menu?.querySelector('.mdrop'); if (dd) dd.hidden = !v; if (R.scrim) R.scrim.hidden = !v;
    R.menu?.classList.toggle('open', v); el.classList.toggle('menu-open', v);
  }

  // ---------- resources ----------
  function renderRes() {
    const r = S.res; if (!r || !R.resEls) return;
    for (const k of ['m', 'e']) {
      const n = R.resEls[k], cur = r[k] || 0, max = r[k + 'Max'] || 1, inc = r[k + 'In'] || 0, out = r[k + 'Out'] || 0, f = Math.max(0, Math.min(1, cur / max)), net = inc - out;
      n.querySelector('.fill').style.width = (f * 100).toFixed(1) + '%';
      n.querySelector('.rs').textContent = max >= 9e6 ? '∞' : fmt(cur); n.querySelector('.rmx').textContent = max >= 9e6 ? '' : ' / ' + fmt(max);
      n.querySelector('.in').textContent = '+' + fmtR(inc); n.querySelector('.out').textContent = out < .05 ? '0' : '−' + fmtR(out);
      const st = f < .03 && net < 0 ? 'stall' : f < .15 && net < 0 ? 'low' : f > .985 && net > 0 ? 'full' : '';
      const gap = st === 'stall' ? fmtR(-net) : ''; if (n.dataset.st !== st || n.dataset.gap !== gap) { n.dataset.st = st; n.dataset.gap = gap; n.querySelector('.rw').textContent = st === 'stall' ? `Missing ${gap} ${k === 'm' ? 'metal' : 'energy'} per second` : st === 'low' ? 'Running low' : st === 'full' && max < 9e6 ? 'Storage full' : ''; }
      n.title = `${k === 'm' ? 'Metal' : 'Energy'}: ${fmt(cur)} of ${fmt(max)} stored, +${fmtR(inc)} income, −${fmtR(out)} ${st === 'stall' ? 'needed' : 'use'} per second${st === 'stall' ? `. ${fmtR(-net)} is missing: building and production are slower` : st === 'full' ? '. Storage is full, new income is lost' : ''}`;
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
    const solar = (t.solar ?? Math.max(0, Math.sin(elev))) * 100, hh = Math.floor(df * 24), mm = Math.floor((df * 24 - hh) * 60);
    const phase = elev > .25 ? 'Day' : elev > -.02 ? (df < .5 ? 'Dawn' : 'Dusk') : 'Night';
    R.env.querySelector('.tday').textContent = `${phase} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    R.env.querySelector('.tsol').textContent = `${elev > 0 ? 'Solar' : 'Moon'} ${solar.toFixed(0)}%`;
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
    for (const u of list) { const k = u.id + '|' + (u.tier || ''); if (!gm[k]) { gm[k] = {id: u.id, u, n: 0, hp: 0, max: 0, st: ''}; groups.push(gm[k]); } const g = gm[k]; g.n++; if (u.state && g.st !== 'up') g.st = u.state; g.hp += u.hp ?? 1; g.max += u.maxHp ?? 1; }
    const sig = list.length === 1 ? ['one', u0.id, u0.label, u0.sub, u0.tier, u0.vet || 0, u0.progress != null, u0.state || '', S.faction, S.style].join('|') : groups.map(g => g.id + g.n + g.st).join(',') + S.selNote;
    if (sig !== S.selSig) {
      S.selSig = sig; box.parentElement.dataset.n = list.length > 1 ? 'many' : list.length ? 'one' : 'none';
      if (!list.length) box.innerHTML = `<div class="none">${svg('move')}<b>Nothing selected</b><span>Click a unit or draw a box</span></div>`;
      else if (list.length === 1) {
        const u = list[0], v = Math.max(0, Math.min(3, u.vet || 0));
        box.innerHTML = `<div class="card"><div class="cp">${pic(u.id, facOf(u), u.icon)}${tierB(u.tier)}${badge(u.state)}<button class="ib" title="Keep the description open" aria-label="What it does">i</button></div>
          <div class="cd"><b class="cn">${esc(u.label || u.id)}</b><span class="cs">${esc(u.sub || (FACTIONS[u.faction || S.faction]?.name || ''))}</span>
          ${u.noVet ? '' : `<div class="vet" title="Veterancy ${v} of 3">${[0, 1, 2].map(i => `<i class="${i < v ? 'on' : ''}">${svg('chevron')}</i>`).join('')}<em>${['Recruit', 'Veteran', 'Elite', 'Ace'][v]}</em></div>`}
          <div class="hp"><i></i></div><span class="hpn"></span><span class="cx"></span>${u.progress != null ? '<div class="pg"><i></i><b></b></div>' : ''}</div></div>`;
      } else {
        box.innerHTML = `<div class="mh"><b>${list.length} selected</b><span>${esc(S.selNote || `${groups.length} type${groups.length > 1 ? 's' : ''}`)}</span></div><div class="mg">${groups.map(g =>
          `<button class="tile" data-id="${esc(g.id)}" title="${esc(g.u.label || g.id)} ×${g.n}">${pic(g.id, facOf(g.u), g.u.icon)}${g.n > 1 ? `<span class="cnt">${g.n}</span>` : ''}${tierB(g.u.tier)}${badge(g.st)}<i class="mhp"><i></i></i></button>`).join('')}</div>`;
      }
      fillPics(box);
    }
    if (list.length === 1) {
      const u = list[0], f = Math.max(0, Math.min(1, (u.hp ?? 1) / (u.maxHp || 1)));
      const bar = box.querySelector('.hp i'); if (bar) { bar.style.width = (f * 100).toFixed(1) + '%'; bar.dataset.l = f < .3 ? 'low' : f < .6 ? 'mid' : ''; }
      const t = box.querySelector('.hpn'); if (t) t.textContent = `${fmt(u.hp ?? 0)} / ${fmt(u.maxHp ?? 0)}`;
      const x = box.querySelector('.cx'); if (x && x.textContent !== (u.info || '')) { x.textContent = u.info || ''; x.title = u.info || ''; }
      const p = box.querySelector('.pg i'); if (p) { const k = Math.max(0, Math.min(1, u.progress)) * 100; p.style.width = k.toFixed(1) + '%'; p.nextSibling.textContent = Math.floor(k) + '%'; }
    } else if (list.length > 1) {
      box.querySelectorAll('.tile').forEach((b, i) => { const g = groups[i]; if (!g) return; const f = g.hp / (g.max || 1); const m = b.querySelector('.mhp i'); m.style.width = (f * 100).toFixed(0) + '%'; m.dataset.l = f < .3 ? 'low' : f < .6 ? 'mid' : ''; });
    }
  }
  // ---------- what the selected gun, building or unit does ----------
  const facts = I => `${I.use.length ? `<div class="us">${I.use.map(t => { const m = /^(\S{1,3}): (.*)$/.exec(t); return `<span>${m ? `<kbd>${esc(m[1])}</kbd>${esc(m[2])}` : esc(t)}</span>`; }).join('')}</div>` : ''}
      ${I.rows.length ? `<dl>${I.rows.map(([k, x]) => `<div><dt>${esc(k)}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>` : ''}
      ${I.hits ? `<div class="th2"><em>Can hit</em>${esc(I.hits)}</div>` : ''}${I.good ? `<div class="tg2"><em>Good against</em>${esc(I.good)}</div>` : ''}${I.bad ? `<div class="tb2"><em>Weak against</em>${esc(I.bad)}</div>` : ''}`;
  function renderAbout() {
    const n = R.about; if (!n) return; const u = S.sel[0], one = u && S.sel.every(x => x.id === u.id && x.faction === u.faction), I = one && (S.about || S.peek) ? infoOf(u.id, facOf(u)) : null, own = !String(u?.sub || '').startsWith('Enemy');
    R.sel?.querySelector('.ib')?.classList.toggle('on', S.about); if (!I || R.tip && !R.tip.hidden) { n.hidden = true; return; }
    const sig = [u.id, facOf(u), own, S.style, el.clientWidth, el.clientHeight, R.sel.offsetTop, R.sel.offsetHeight, R.sel.closest('.dock')?.offsetTop, R.build?.offsetHeight, S.feed.length > 0, S.alerts.length].join('|'); if (sig === S.abSig) { n.hidden = +n.dataset.over > 40; return; } S.abSig = sig;
    n.innerHTML = `<div class="th"><b>${esc(u.label || I.d.label)}</b>${tierB(u.tier)}</div><p>${esc(I.what)}</p>${facts(own ? I : {...I, use: []})}`; n.hidden = false; placeAbout(n);
  }
  // beside or above the panel of the selection, where it covers no other part of the interface; in a small window without the table, then with the sentences alone
  function placeAbout(n) {
    const er = el.getBoundingClientRect(), root = el.closest('.pl-root') || el, box = q => { const r = q.getBoundingClientRect(); return r.width && r.height ? {x: r.left - er.left, y: r.top - er.top, w: r.width, h: r.height} : null; };
    const taken = [...el.querySelectorAll('.pn'), ...el.querySelectorAll('.msg,.ab'), ...root.querySelectorAll('.pl-hint,.pl-speed')].map(box).filter(Boolean), s = box(R.sel), d = box(R.sel.closest('.dock') || R.sel); if (!s) { n.hidden = true; return; }
    let best = null;
    for (const k of ['', 'mid', 'min']) {
      n.dataset.k = k; const w = n.offsetWidth, h = n.offsetHeight, X = v => Math.max(4, Math.min(er.width - w - 4, v)), Y = v => Math.max(4, Math.min(er.height - h - 4, v)), c = [];
      const xs = [s.x, s.x + s.w - w, d.x - w - 8, d.x + d.w + 8, s.x - w - 8, s.x + s.w + 8], ys = [s.y, s.y + s.h - h, d.y - h - 8, s.y - h - 8, er.height - h - 8]; for (const t of taken) ys.push(t.y - h - 8, t.y + t.h + 8);
      for (const x of xs) for (const y of ys) { const q = {k, x: X(x), y: Y(y)}; q.o = taken.reduce((a, t) => a + Math.max(0, Math.min(q.x + w, t.x + t.w) - Math.max(q.x, t.x)) * Math.max(0, Math.min(q.y + h, t.y + t.h) - Math.max(q.y, t.y)), 0); q.c = q.o * 100 + Math.hypot(q.x + w / 2 - s.x - s.w / 2, q.y + h / 2 - s.y - s.h / 2); c.push(q); }
      const q = c.reduce((a, b) => b.c < a.c ? b : a); if (!best || q.o < best.o - 1) best = q; if (best.o < 1) break;
    }
    n.dataset.k = best.k; n.dataset.over = Math.round(best.o); n.style.left = best.x + 'px'; n.style.top = best.y + 'px'; if (best.o > 40) n.hidden = true; // no free place in a very small window: orders come first
  }
  // a button that is pressed right now is not replaced under the finger, or the click would be lost; the panel is drawn again after the release
  function held(k) { if (!S.held?.isConnected || !R[k]?.contains(S.held)) return false; S.heldLate = true; return true; }
  const onHold = e => { S.held = e.target.closest?.('button') || null; }, onFree = () => { if (S.held) setTimeout(() => { S.held = null; if (S.heldLate) { S.heldLate = false; renderOrders(); renderBuild(); } }, 0); };
  el.addEventListener('pointerdown', onHold); addEventListener('pointerup', onFree); addEventListener('pointercancel', onFree);
  // ---------- orders ----------
  function renderOrders() {
    const g = R.ord?.querySelector('.og'); if (!g) return;
    const n = S.orders.length, html = S.orders.map(o => `<button data-id="${esc(o.id)}" class="ob${o.active ? ' on' : ''}${o.group ? ' tg' : ''}" ${o.disabled ? 'disabled' : ''} title="${esc(o.title || o.label)}${o.key ? ' (' + o.key + ')' : ''}" aria-pressed="${!!o.active}">${svg(o.icon || o.id)}<span class="ol">${esc(o.label)}</span>${o.key ? `<kbd>${esc(o.key)}</kbd>` : ''}</button>`).join('');
    if (html === S.ordHtml || held('ord')) return; const ks = S.orders.map(o => o.key).join(); if (ks !== S.ordKeys) { S.ordKeys = ks; if (R.build) queueMicrotask(renderBuild); } S.ordHtml = html; g.innerHTML = html; // untouched buttons keep a click that is under way
    g.dataset.n = n; R.ord.dataset.w = n > 12 ? 5 : n > 9 ? 4 : 3; g.style.setProperty('--on', n > 5 ? 5 : Math.max(1, n)); if (PAGED[S.style] && R.build && pageSize() !== S.per) renderBuild();
  }
  function pickOrder(oid) {
    const o = S.orders.find(x => x.id === oid); if (!o || o.disabled) return;
    if (o.group) { S.orders.forEach(x => { if (x.group === o.group) x.active = x === o; }); }
    else if (o.toggle) o.active = !o.active;
    else { S.orders.forEach(x => { if (!x.group && !x.toggle) x.active = x === o && !['stop'].includes(o.id); }); }
    renderOrders(); S.orderPick?.(oid, o);
  }
  // ---------- build ----------
  const bkeys = () => buildKeys(S.orders.map(o => (o.key || '').toUpperCase()).filter(Boolean)); // keys of the buttons on the page, in their order
  function itemsOf(cat) { return S.build.filter(it => (it.cat || catOf(it.id)) === cat); }
  // in the order of the groups; inside a group by tier, then as the builder lists them. Every item gets g, the name of its group
  function sorted(L, cat) {
    const q = L.map((it, i) => ({it, i, g: view.by === 'tier' ? it.tier || 1 : KINDS.indexOf(it.g = kindOf(it.id, infoOf(it.id, S.faction)?.d, cat))}));
    if (view.by === 'tier') for (const o of q) o.it.g = 'Tier ' + (o.it.tier || 1); return q.sort((a, b) => a.g - b.g || (a.it.tier || 1) - (b.it.tier || 1) || a.i - b.i).map(o => o.it);
  }
  // how many buttons fit on one page (paged styles only)
  function pageSize() {
    const cols = PAGED[S.style], w = R.build?.querySelector('.bwrap'); if (!cols || !w) return 999; const fs = parseFloat(el.style.fontSize) || 13, gap = fs * .3, h = w.clientHeight - fs * .5 - 1;
    const rows = Math.max(1, Math.floor((h + gap) / (fs * 6.7 + gap))); R.build.style.setProperty('--ch', Math.min(fs * 9.2, Math.floor((h - gap * (rows - 1)) / rows)) + 'px'); return cols * Math.max(1, Math.min(rows, Math.floor(bkeys().length / cols)));
  }
  function turnPage(d, wrap) { const n = Math.ceil((S.count ?? itemsOf(S.tab).length) / (S.per || 999)), p = (S.page[S.tab] || 0) + d; if (n < 2) return; S.page[S.tab] = wrap ? (p + n) % n : Math.max(0, Math.min(n - 1, p)); renderBuild(); }
  function renderBuild() {
    if (!R.build) return;
    R.build.classList.toggle('mt', !S.build.length);
    R.build.querySelectorAll('.tabs button').forEach(b => {
      const k = b.dataset.k, n = itemsOf(k), qn = n.reduce((a, it) => a + (it.queued || 0), 0);
      b.classList.toggle('on', k === S.tab && n.length > 0); b.setAttribute('aria-selected', k === S.tab); if (b.disabled !== !n.length) { b.disabled = !n.length; b.title = TABS.find(t => t[0] === k)[1] + (n.length ? '' : ': the selection cannot build any of these'); }
      const c = b.querySelector('.tc'), t = qn ? String(qn) : ''; if (c.textContent !== t) c.textContent = t;
    });
    const base = itemsOf(S.tab), tiers = [...new Set(base.map(it => it.tier || 1))].sort(), only = tiers.includes(view.tier) ? view.tier : 0, all = sorted(base, S.tab).filter(it => !only || (it.tier || 1) === only), heads = new Set(all.map(it => it.g)).size > 1;
    { const n = R.build.querySelector('.tf'), h = tiers.length < 2 ? '' : `<button data-t="0" aria-pressed="${!only}" title="Show every tier">All</button>${tiers.map(t => `<button data-t="${t}" class="t${t}" aria-pressed="${only === t}" title="Show only tier ${t}">T${t}</button>`).join('')}<button data-by class="by" aria-pressed="${view.by === 'tier'}" title="Sort the list by tier or by kind">${view.by === 'tier' ? 'By tier' : 'By kind'}</button>`; if (n.dataset.h !== h) { n.dataset.h = h; n.innerHTML = h; n.hidden = !h; } }
    const per = S.per = pageSize(), pages = Math.max(1, Math.ceil(all.length / per)), pg = S.page[S.tab] = Math.min(S.page[S.tab] || 0, pages - 1), items = S.shown = all.slice(pg * per, pg * per + per); S.count = all.length;
    const ks = bkeys(), html = items.map((it, i) => {
      const c = costOf(it.cost);
      const first = heads && it.g !== items[i - 1]?.g; return `${first ? `<div class="bg1"><h4 class="bh">${esc(it.g)}</h4>` : ''}<button class="bi${it.locked ? ' lk' : ''}" data-id="${esc(it.id)}" data-i="${i}" aria-label="${esc(it.label)}, ${fmt(c.m)} metal, ${fmt(c.e)} energy${it.locked ? ' (locked)' : ''}">
        <span class="bic">${pic(it.id, S.faction, it.icon)}<i class="bsw"></i></span>${tierB(it.tier)}<kbd>${esc(ks[i] ? keyLabel(ks[i]) : '')}</kbd>
        <span class="bl">${esc(softName(it.id, it.label))}</span><span class="bc"><span class="cm">${fmtS(c.m)}</span><span class="ce">${fmtS(c.e)}</span></span>
        <span class="qn" hidden></span>${it.locked ? `<span class="lki">${svg('lock')}<em>Needs tier ${it.tier || ''}</em></span>` : ''}</button>${first ? '</div>' : ''}`;
    }).join('') || `<div class="empty">${svg('builder')}<b>Nothing to build here</b><span>Select a builder or a factory</span><ul><li><kbd>${GK.home[1]}</kbd>${GK.home[0]}</li><li><kbd>${GK.idle[1]}</kbd>${GK.idle[0]}</li></ul></div>`;
    const g = R.build.querySelector('.bgrid'), key = S.tab + '|' + pg + '|' + S.faction + '|' + html;
    // only touch the page when something changed, so hovering and clicking survive frequent updates
    if (key !== S.buildHtml && !held('build')) {
      S.buildHtml = key; g.innerHTML = html; g.scrollTop = S.scroll[S.tab] || 0; moreHint();
      if (pics) for (const it of all) pics.get(it.id, S.faction); fillPics(g);
      const f = R.build.querySelector('.bpg'); f.innerHTML = pages > 1 ? Array.from({length: pages}, (_, i) => `<button data-p="${i}" class="${i === pg ? 'on' : ''}" aria-label="Page ${i + 1}" title="Page ${i + 1} (mouse wheel, or click the tab again)">${i + 1}</button>`).join('') : '';
      R.build.querySelector('.bft').textContent = !all.length ? '' : pages > 1 ? `Page ${pg + 1} of ${pages} · ${GK.menu[1]}: next` : `Press the letter to build · ${GK.menu[1]}: next page`;
      if (R.tip && !R.tip.hidden) { const b = S.tipId && g.querySelector(`.bi[data-id="${CSS_ESC(S.tipId)}"]`); b ? showTip(b) : hideTip(); }
    }
    patchBuild(items);
  }
  // the parts of the buttons that change all the time: queue numbers, progress, what the store can pay
  function patchBuild(items) {
    const g = R.build?.querySelector('.bgrid'); if (!g) return; const bs = g.querySelectorAll('.bi'), run = S.sel.find(u => u.prod), r = S.res;
    bs.forEach(b => {
      const it = items ? items[+b.dataset.i] : S.build.find(x => x.id === b.dataset.id); if (!it || it.id !== b.dataset.id) return;
      const c = costOf(it.cost), q = it.queued || 0, n = b.querySelector('.qn'), nm = !!r && c.m > r.m, ne = !!r && c.e > r.e, on = run?.prod === it.id;
      if (n.textContent !== String(q || '')) { n.textContent = q || ''; n.hidden = !q; } b.classList.toggle('qd', q > 0); b.classList.toggle('poor', !it.locked && (nm || ne)); b.classList.toggle('run', on);
      b.querySelector('.cm').classList.toggle('no', nm); b.querySelector('.ce').classList.toggle('no', ne); if (on) b.style.setProperty('--p', (Math.max(0, Math.min(1, run.progress || 0)) * 100).toFixed(1) + '%');
    });
  }
  // factory queue: the unit under construction and what comes after it, as pictures
  function renderQueue() {
    const box = R.build?.querySelector('.bq'); if (!box) return; const u = S.sel.find(x => x.prod) || S.sel.find(x => x.queue?.length), runs = [];
    for (const id of u?.queue || []) { const l = runs[runs.length - 1]; l?.id === id ? l.n++ : runs.push({id, n: 1}); }
    const name = id => S.build.find(x => x.id === id)?.label || id.replace(/_/g, ' '), f = u ? facOf(u) : S.faction, max = 5;
    const html = !u || (!u.prod && !runs.length) ? '' : `${u.prod ? `<button class="bqi now" data-q="${esc(u.prod)}" title="Now building: ${esc(name(u.prod))}. Click removes one">${pic(u.prod, f)}<i class="bsw"></i><b></b></button>` : ''}${runs.slice(0, max).map(q => `<button class="bqi" data-q="${esc(q.id)}" title="${esc(name(q.id))} ×${q.n}. Click removes one">${pic(q.id, f)}${q.n > 1 ? `<b>${q.n}</b>` : ''}</button>`).join('')}${runs.length > max ? `<span class="bqm">+${runs.slice(max).reduce((a, q) => a + q.n, 0)}</span>` : ''}`;
    if (html !== S.qHtml) { const was = box.hidden; S.qHtml = html; box.hidden = !html; box.innerHTML = html; fillPics(box); if (was !== box.hidden && PAGED[S.style]) renderBuild(); }
    const now = box.querySelector('.now'); if (now) { const k = Math.max(0, Math.min(1, u.progress || 0)) * 100; now.style.setProperty('--p', k.toFixed(1) + '%'); now.querySelector('b').textContent = Math.floor(k) + '%'; }
  }
  function moreHint() {
    const g = R.build?.querySelector('.bgrid'); if (!g) return; const w = g.parentElement, up = g.scrollTop > 4, dn = g.scrollTop + g.clientHeight < g.scrollHeight - 4;
    w.classList.toggle('ms', g.scrollHeight > g.clientHeight + 4); w.classList.toggle('mu', up); w.classList.toggle('md', dn);
  }
  function pickBuild(bid, e, remove) {
    const it = S.build.find(x => x.id === bid); if (!it) return;
    const b = R.build.querySelector(`.bi[data-id="${CSS_ESC(bid)}"]`);
    if (it.locked) { b?.classList.remove('deny'); void b?.offsetWidth; b?.classList.add('deny'); message(`${it.label}: ${(it.lockedReason || 'needs a higher tier').replace(/^N/, 'n')}`, 'warn'); return; }
    b?.classList.remove('pop'); void b?.offsetWidth; b?.classList.add('pop');
    S.buildPick?.(bid, it, {remove, shift: !!e?.shiftKey});
  }
  const CSS_ESC = s => (window.CSS?.escape ? window.CSS.escape(s) : s);
  function showTip(b) {
    const it = S.build.find(x => x.id === b.dataset.id); if (!it || !R.tip) return;
    const c = costOf(it.cost); S.tipId = it.id;
    const I = infoOf(it.id, S.faction), nm = S.res && c.m > S.res.m, ne = S.res && c.e > S.res.e, key = keyLabel(bkeys()[+b.dataset.i] || ''), unit = I?.d.kind === 'unit';
    R.tip.innerHTML = `<div class="th"><b>${esc(it.label)}</b>${tierB(it.tier)}</div>
      ${I?.what ? `<p>${esc(I.what)}</p>` : it.desc ? `<p>${esc(it.desc)}</p>` : ''}
      <div class="tr"><span class="cm${nm ? ' no' : ''}">${svg('metal')}${fmt(c.m)}</span><span class="ce${ne ? ' no' : ''}">${svg('energy')}${fmt(c.e)}</span>${it.time ? `<span class="tt" title="Build time with the current builder">${svg('clock')}${it.time >= 60 ? Math.floor(it.time / 60) + 'm ' + String(Math.round(it.time % 60)).padStart(2, '0') + 's' : Math.round(it.time) + 's'}</span>` : ''}</div>
      ${I ? facts({...I, use: []}) : ''}
      ${it.locked ? `<div class="tl">${svg('lock')}${esc(it.lockedReason || 'Locked: needs a higher tier')}</div>` : `${nm || ne ? `<div class="tl">${svg('warn')}Costs more ${nm && ne ? 'metal and energy' : nm ? 'metal' : 'energy'} than you have stored: work may slow down</div>` : ''}<div class="tk">${unit ? 'Click to queue, Shift for five, right-click removes' : 'Click, then pick a place'}${key ? ` · key ${esc(key)} · ${GK.menu[1]}: next page` : ''}</div>`}`;
    R.tip.hidden = false; if (R.about) R.about.hidden = true;
    const er = el.getBoundingClientRect(), br = b.getBoundingClientRect(), tr = R.tip.getBoundingClientRect();
    // beside a narrow column, above a wide bottom bar: never on top of the tabs, the orders or the buttons
    const dk = (R.build.closest('.dock') || R.build).getBoundingClientRect(); let x, y;
    if (dk.width < er.width * .45) { y = Math.min(er.height - tr.height - 4, br.top - er.top); x = dk.left - er.left < er.width / 2 ? dk.right - er.left + 8 : dk.left - er.left - tr.width - 8; }
    else { x = br.left - er.left + br.width / 2 - tr.width / 2; y = Math.min(dk.top, R.build.getBoundingClientRect().top) - er.top - tr.height - 8; }
    R.tip.style.left = Math.max(4, Math.min(er.width - tr.width - 4, x)) + 'px'; R.tip.style.top = Math.max(4, y) + 'px';
  }
  function hideTip() { if (R.tip && !R.tip.hidden) { R.tip.hidden = true; renderAbout(); } }
  // ---------- feed ----------
  const ICK = {info: 'info', warn: 'warn', alert: 'alert', good: 'check', bad: 'alert', error: 'alert', success: 'check'};
  function renderFeed() {
    if (!R.feed) return;
    R.feed.querySelector('.fl').innerHTML = S.feed.map(m => `<div class="msg k-${m.kind}" data-k="${m.key}">${svg(ICK[m.kind] || 'info')}<time>${m.stamp}</time><p>${esc(m.text)}</p></div>`).join('');
  }
  function message(text, kind = 'info', at = null) { // at: game time in seconds for the stamp (default: time since the HUD opened)
    kind = ICK[kind] ? ({bad: 'alert', error: 'alert', success: 'good'}[kind] || kind) : 'info';
    const s = Math.floor((performance.now() - t0) / 1000), key = Math.random().toString(36).slice(2), old = S.feed.find(m => m.base === text && performance.now() - m.at < 6000);
    if (old) { old.n++; old.at = performance.now(); old.text = `${text} ×${old.n}`; renderFeed(); return; } // the same line again: count it
    S.feed.push({text, base: text, n: 1, at: performance.now(), kind, key, stamp: `${Math.floor((at ?? s) / 60)}:${String(Math.floor((at ?? s) % 60)).padStart(2, '0')}`});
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
    raf = requestAnimationFrame(loop); if (el.offsetWidth) pics?.tick(now);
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
    el.dataset.short = h / (13 * s) < 56 ? '1' : ''; el.dataset.low = h / (13 * s) < 44 ? '1' : ''; // low: a small window or a large browser zoom
    el.closest('.pl-root')?.style.setProperty('--hud-fs', el.style.fontSize); // the speed bar and hints of play_tab.js follow the size
  }
  const ro = new ResizeObserver(() => { fit(); sizeCanvas(); hideTip(); if (PAGED[S.style]) renderBuild(); moreHint(); S.abSig = ''; renderAbout(); }); ro.observe(el);
  // ---------- hotkeys (opt-in) ----------
  function onKey(e) {
    if (e.target.closest?.('input,textarea,select,[contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    if (k === 'F10') { e.preventDefault(); toggleMenu(); return; }
    if (k === 'Escape') { if (S.menuOpen) toggleMenu(false); return; }
    if (k === 'Tab') { e.preventDefault(); nextPage(e.shiftKey ? -1 : 1); return; }
    const o = S.orders.find(x => (x.key || '').toUpperCase() === k); if (o) { e.preventDefault(); pickOrder(o.id); } else pressBuild(keyOf(e), e);
  }
  // the build button that carries this key; false when no button has it
  function pressBuild(k, e) { const i = bkeys().indexOf(k), it = i < 0 || i >= S.per ? null : S.shown?.[i]; /* what the button shows, in the order it is drawn */ if (!it) return false; pickBuild(it.id, e, false); return true; }
  // next page of the build menu, then the next tab; false when there is nothing to turn
  function nextPage(d) {
    if (!S.build.length) return false; const n = Math.ceil((S.count ?? itemsOf(S.tab).length) / (S.per || 999)), p = (S.page[S.tab] || 0) + d; if (p >= 0 && p < n) { S.page[S.tab] = p; renderBuild(); return true; }
    const l = TABS.map(t => t[0]).filter(c => itemsOf(c).length), c = l[(l.indexOf(S.tab) + d + l.length) % l.length]; S.tab = c; S.page[c] = d > 0 ? 0 : Math.ceil(itemsOf(c).length / (S.per || 999)) - 1; renderBuild(); return true;
  }
  // the menu button by keyboard: F10 opens and closes it, Escape closes it before anything else hears the key
  function onMenuKey(e) { if (!el.offsetWidth || el.closest('.pl-root')?.querySelector('.pl-modal') || !(e.key === 'F10' || e.key === 'Escape' && S.menuOpen)) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; toggleMenu(); if (S.menuOpen) R.menu?.querySelector('.mdrop button')?.focus(); }
  if (opts.hotkeys) addEventListener('keydown', onKey); else addEventListener('keydown', onMenuKey, true);

  mount();
  const api = {
    el, get minimapCanvas() { return R.canvas; },
    setResources(r) { S.res = {...S.res, ...r}; renderRes(); patchBuild(); },
    setSelection(list, onPick, note = '') { S.selNote = note; S.sel = Array.isArray(list) ? list : list ? [list] : []; if (onPick) S.selPick = onPick; renderSel(); renderQueue(); patchBuild(); renderAbout(); },
    setBuildMenu(items, onPick) {
      S.build = items || []; if (onPick) S.buildPick = onPick;
      if (!itemsOf(S.tab).length) { const t = TABS.find(([k]) => itemsOf(k).length); if (t) S.tab = t[0]; }
      renderBuild(); renderAbout();
    },
    pressBuild, nextPage, relabel() { renderBuild(); },
    setMinimap(fn) { S.draw = fn; last = 0; },
    onMinimap(fn) { S.mmFns.push(fn); },
    message, alert, dismissAlert, setStrikes(d) { S.strike?.set(d, performance.now() / 1000); },
    setTime(t) { S.time = {...S.time, ...t}; renderTime(); },
    setOrders(buttons, onPick) { if (buttons) S.orders = buttons.map(o => ({...o})); if (onPick) S.orderPick = onPick; renderOrders(); renderAbout(); },
    setStyle(sid) { if (!LAYOUT[sid] || sid === S.style) return; S.style = sid; hideTip(); mount(); },
    setFaction(f) { if (!FACTIONS[f]) return; S.faction = f; el.dataset.f = f; applyFaction(); S.selSig = S.qHtml = null; renderSel(); renderQueue(); renderBuild(); },
    setAccent(a) { S.accent = a || null; applyFaction(); },
    preload: (list, onStep) => pics?.preload ? pics.preload(list, onStep) : Promise.resolve(),
    repaint() { pics?.refresh(); }, get pictures() { return pics?.stats() || null; },
    get style() { return S.style; }, get faction() { return S.faction; },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', onKey); removeEventListener('keydown', onMenuKey, true); removeEventListener('pointerup', onFree); removeEventListener('pointercancel', onFree); offPics?.(); if (own) pics?.dispose(); el.remove(); }
  };
  return api;
}
