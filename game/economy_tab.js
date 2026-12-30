// Economy & tech tab. Owned by the economy agent. HTML only (kind 'html'); all numbers come from economy.js.
import * as E from './economy.js';
const T_ALL = E.TIERS;
export const kind = 'html';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmtR = n => n >= E.GLOBAL ? 'map' : fmt(n);
const fmt = (n, d = 0) => n == null || !isFinite(n) ? '—' : Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : Math.abs(n) >= 10000 ? (n / 1000).toFixed(0) + 'k' : Math.abs(n) >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : (+n).toFixed(d).replace(/\.0+$/, '');
const secs = s => s >= 90 ? `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s` : `${fmt(s, 1)} s`;
const DEG = Math.PI / 180;
const GROUPS = {
  commander: ['Commander', '#ffdb99'], builder: ['Builders', '#9be37a'], robot: ['Robots', '#7fb6ff'], vehicle: ['Vehicles', '#7fd0c8'], artillery: ['Artillery', '#ffcd9e'],
  aircraft: ['Aircraft', '#b9a3ff'], gunship: ['Gunships', '#e3a3ff'], ship: ['Ships', '#6fc3ff'], sub: ['Submarines', '#5fd6b2'],
  factory: ['Factories', '#e0c497'], defence: ['Defences', '#ff7f7f'], sensor: ['Sensors', '#9fe8ff'], eco: ['Economy', '#f2d397']
};
const GK = Object.keys(GROUPS);
const FAMILIES = [['commander', 'Commander'], ['bot_lab', 'Bot lab'], ['tank_factory', 'Tank factory'], ['airfield', 'Airfield'], ['seaplane_base', 'Seaplane base (water)'], ['sub_yard', 'Sub yard (water)'], ['naval_platform', 'Naval platform (water)']];
const TGT = {ground: 'G', sea: 'S', air: 'A', sub: 'U'};
const TGTN = {ground: 'ground', sea: 'sea', air: 'air', sub: 'submarine'};

const CSS = `
.eco{max-width:1320px;margin:0 auto;padding:22px 26px 60px;color:var(--ink)}
.eco h1{font-size:24px;margin:0 0 4px;letter-spacing:.2px}.eco .sub{color:var(--dim);margin:0 0 18px;max-width:820px}
.eco section{margin:0}.eco p{text-wrap:pretty}.eco section[hidden]{display:none}
.eco h2{font:700 25px/1.2 Orbitron,system-ui,sans-serif;margin:0 0 6px;color:var(--acc)}.eco h2+p{color:#c9ceda;margin:0 0 18px;max-width:860px;font-size:16px}
.eco h3{font-size:14px;margin:0 0 8px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:8px}
.kpi{background:#151618e6;border:1px solid var(--line);border-radius:8px;padding:10px 12px}.kpi b{display:block;font-size:20px}.kpi span{color:var(--dim);font-size:13.5px}
.tree{display:grid;grid-template-columns:96px repeat(4,minmax(158px,1fr));gap:8px 18px;align-items:stretch;min-width:800px}
.tree .th{border-top:4px solid var(--tc);background:#151618e6;border-radius:6px;padding:7px 10px;font-size:14px;font-weight:700;color:var(--tc)}.tree .th small{display:block;font-weight:400;font-size:13px;color:var(--dim)}
.tree .rl{font-weight:600;font-size:13.5px;padding-top:9px;color:#e6eeff}.tree .rl small{display:block;font-weight:400;font-size:13px;color:var(--dim);margin-top:2px}
.tree .band{grid-column:1/-1;font-size:13.5px;letter-spacing:.6px;color:var(--dim);border-bottom:1px solid var(--line);padding:12px 2px 4px}
.tc{position:relative;background:#151618e6;border:1px solid var(--line);border-left:3px solid var(--tc);border-radius:8px;padding:8px;min-height:44px}
.tc.empty{background:transparent;border:1px dashed var(--line);opacity:.35}
.tc.up::before{content:'';position:absolute;left:-23px;top:20px;width:14px;height:3px;background:#c0a07a}
.tc.up::after{content:'';position:absolute;left:-10px;top:15px;border:6px solid transparent;border-left:7px solid #c0a07a;border-right:0}
.node{display:block;width:100%;text-align:left;font:inherit;font-weight:700;font-size:13.5px;color:var(--ink);background:none;border:0;cursor:pointer;border-radius:5px;padding:2px 4px}
.node:hover,.chip:hover{background:#27282c}
.upc{font-size:13.5px;color:#c1c8dc;margin:1px 4px 7px;font-variant-numeric:tabular-nums}.upc em{font-style:normal;color:var(--acc)}.upc{overflow-wrap:normal}
.chips{display:flex;flex-wrap:wrap;gap:4px}
.chip{font:inherit;font-size:14px;color:var(--ink);background:#0c0d0e;border:1px solid var(--line);border-left:4px solid var(--g);border-radius:4px;padding:5px 9px;cursor:pointer;min-height:30px}
.chip.sel,.node.sel{outline:2px solid var(--acc);outline-offset:1px}
.tree.focus .tc:not(.on),.tree.focus .tc.on .chip:not(.on){opacity:.4}.tree.focus .tc.on{border-color:var(--acc)}.tree.focus .chip.on{border-color:var(--acc);opacity:1}
.path{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-height:34px;margin:0 0 12px;font-size:13px;color:#d8e0f6}.path i{font-style:normal;color:var(--dim)}.path b{color:var(--acc)}
.path button.clr{font:inherit;font-size:13.5px;color:var(--ink);background:#161719;border:1px solid var(--line);border-radius:5px;padding:4px 9px;cursor:pointer;min-height:28px;margin-left:auto}
.perks{display:grid;grid-template-columns:minmax(0,1fr) 108px minmax(0,1fr);gap:8px 12px;align-items:stretch}
.perks .ph{padding:12px 14px;border-radius:8px;background:#151618e6;border:1px solid var(--line);border-top:4px solid var(--fc)}.perks .ph b{font-size:17px;display:block}.perks .ph span{color:#cdd4ea;font-size:13px}
.perks .ar{align-self:center;text-align:center;font-weight:700;font-size:13.5px;color:#e6eeff}
.perks .pk{background:#151618e6;border:1px solid var(--line);border-radius:8px;padding:10px 14px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 14px;align-items:center}
.perks .pk.a{border-left:4px solid #4f7fc4}.perks .pk.v{border-right:4px solid #c63c3c}
.perks .pk b{font-size:14.5px}.perks .pk p{grid-column:1;margin:0;font-size:14px;color:#cdd4ea}.perks .pk em{grid-column:2;grid-row:1/3;font-style:normal;font-weight:700;font-size:19px;font-variant-numeric:tabular-nums;white-space:nowrap}
.treew{overflow-x:auto}
.guns{display:grid;gap:8px}.gun{display:grid;grid-template-columns:190px 24px minmax(120px,1fr) minmax(0,1.5fr);gap:4px 12px;align-items:center;background:#151618e6;border:1px solid var(--line);border-radius:8px;padding:8px 10px}.gun p{grid-column:3/5;margin:0;font-size:13.5px;color:var(--dim)}.gun .note{margin:0}
.gun .bx{height:16px;background:#0a0605;border-radius:3px;position:relative}.gun .bx i{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:#b8956d}.gun .bx span{position:absolute;left:6px;font-size:12px;line-height:16px;color:#fff}
.legend{display:flex;flex-wrap:wrap;gap:6px 14px;margin:10px 0 0;font-size:13.5px;color:var(--dim)}.legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;vertical-align:-1px}
.tw{overflow:auto;border:1px solid var(--line);border-radius:8px;max-height:calc(100vh - 215px)}
table.t{border-collapse:separate;border-spacing:0;width:100%;font-size:14px}
.t th{position:sticky;top:0;background:#242529;color:#d8e0f6;text-align:left;font-weight:600;padding:7px 8px;border-bottom:1px solid var(--line);cursor:pointer;white-space:nowrap;user-select:none;z-index:1}
.t th:hover{color:#fff}.t th.on::after{content:' ▾';color:var(--acc)}.t th.on.asc::after{content:' ▴'}
.t td{padding:6px 8px;border-bottom:1px solid #2a2c30;vertical-align:top}.t tr:hover td{background:#1c1d20}.t tr.sel td{background:#2b2c31}
.t td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.t th.n{text-align:right}
.t .nm{font-weight:600;cursor:pointer}.t .nm small{display:block;font-weight:400;color:var(--dim)}
.fa{color:#8fb4ea}.fv{color:#f08a8a}.dual{display:block;line-height:1.35}
@media(max-width:1600px){table.t th:last-child,table.t td:last-child{display:none}}
.wp{display:inline-block;background:#0c0d0e;border:1px solid var(--line);border-radius:4px;padding:0 5px;margin:0 3px 3px 0;font-size:12.5px;white-space:nowrap}
.wp b{color:var(--acc);font-weight:600}.tg{color:var(--dim);font-size:10.5px;letter-spacing:.5px}
.gtag{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:6px;background:var(--g)}
.calcs{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:14px}
.card{background:#151618e6;border:1px solid var(--line);border-radius:10px;padding:14px}
.card p.k{color:var(--dim);font-size:14px;margin:0 0 10px}
.row{display:grid;grid-template-columns:118px 1fr 64px;gap:8px;align-items:center;margin:6px 0;font-size:14px;color:#d8e0f6}
.row input[type=range]{width:100%;accent-color:#ffdb99}.row output{text-align:right;font-variant-numeric:tabular-nums;color:var(--ink)}
.row select{font:inherit;color:var(--ink);background:#0c0d0e;border:1px solid var(--line);border-radius:5px;padding:4px 6px;grid-column:2/4}
.res{display:flex;gap:18px;align-items:baseline;margin:10px 0 6px;flex-wrap:wrap}.res div b{font-size:22px;display:block}.res div span{font-size:13px;color:var(--dim)}
.meter{height:8px;background:#0a0605;border-radius:4px;overflow:hidden;margin:2px 0 8px}.meter i{display:block;height:100%;background:#ffdb99;border-radius:4px}
svg.ch{width:100%;height:auto;display:block;margin-top:6px}svg.ch text{fill:#8ea0b2;font-size:10px}
.note{font-size:13.5px;color:var(--dim);margin:6px 0 0}
.seg{display:flex;gap:4px;margin:4px 0 8px}.seg button{flex:1;font:inherit;font-size:14px;color:var(--ink);background:#161719;border:1px solid var(--line);border-radius:6px;padding:6px 8px;cursor:pointer;min-height:34px}
.seg button.on{border-color:var(--acc);background:#2b2c31}
.bal{display:grid;grid-template-columns:1fr 1fr;gap:14px}.bal ul{margin:6px 0;padding-left:18px}.bal li{margin:3px 0}
table.mul{border-collapse:collapse;width:100%;font-size:14px}.mul td,.mul th{padding:5px 8px;border-bottom:1px solid #2a2c30;text-align:left}.mul th.n{text-align:right}.mul td.n{text-align:right;font-variant-numeric:tabular-nums}
.bars .br{display:grid;grid-template-columns:120px 1fr 1fr;gap:8px;align-items:center;font-size:13.5px;margin:4px 0}
.bars .bx{height:16px;background:#0a0605;border-radius:3px;position:relative}.bars .bx i{position:absolute;left:0;top:0;bottom:0;border-radius:3px}.bars .bx span{position:absolute;right:4px;top:0;font-size:12px;line-height:16px;color:#fff}
.tip{position:fixed;pointer-events:none;background:#0c1117f2;border:1px solid var(--line);border-radius:6px;padding:6px 9px;font-size:13.5px;z-index:50;max-width:280px}
.pf input[type=search]{width:100%;font:inherit;color:var(--ink);background:#0c0d0e;border:1px solid var(--line);border-radius:6px;padding:7px 9px;min-height:36px}
.pf .fl{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}.pf .fl button{font:inherit;font-size:13.5px;color:var(--ink);background:#161719;border:1px solid var(--line);border-left:3px solid var(--g,#5e7891);border-radius:5px;padding:4px 8px;cursor:pointer;min-height:30px}
.pf .fl button.off{opacity:.38}.pf .jump{display:grid;gap:8px;margin-bottom:16px}.pf .jump button{text-align:left;font:inherit;color:var(--ink);background:#1d2027;border:2px solid #3b404b;border-radius:7px;padding:10px 13px;cursor:pointer}.pf .jump b{display:block;font-size:16px}.pf .jump span{font-size:13px;color:var(--dim)}.pf .jump button:hover{border-color:#a9b0bd}.pf .jump button.on{border-color:var(--acc);background:#33363d}.pf [hidden]{display:none!important}
.det{background:#161719;border:1px solid var(--line);border-radius:8px;padding:10px;font-size:14px}.det h4{margin:0 0 2px;font-size:15px}.det .dl{display:grid;grid-template-columns:96px 1fr;gap:3px 8px;margin:8px 0}.det .dl span{color:var(--dim)}
.det .chips{margin-top:4px}.det p{margin:6px 0;color:#cdd4ea}
@media(max-width:900px){.bal{grid-template-columns:1fr}.perks{grid-template-columns:1fr 1fr}.perks .ar{grid-column:1/-1;text-align:left;margin-top:8px}.perks .c0{display:none}}
`;

// scope every rule under .econ-tab so nothing leaks into other tabs (handles rules nested one level in @media)
const ROOT = 'econ-tab';
const scoped = css => css.replace(/([^{}]+)\{([^{}]*)\}/g, (all, sel, body) => sel.trim().startsWith('@') ? all :
  sel.split(',').map(s => `.${ROOT} ${s.trim()}`).join(',') + '{' + body + '}');

export default async function create(ctx) {
  const {panel, page} = ctx;
  page.classList.add(ROOT); panel.classList.add(ROOT);
  const S = {fac: 'a', q: '', tiers: new Set(T_ALL), groups: new Set(Object.keys(GROUPS)), sort: 'tier', asc: true, sel: null};
  let NAMES = {};
  const nm = (id, f = S.fac === 'v' ? 'v' : 'a') => NAMES[id]?.[f] || E.DEFS[id]?.label || id;
  const G = id => GROUPS[E.DEFS[id]?.group] || ['', '#5e7891'];
  const chip = id => `<button class="chip${S.sel === id ? ' sel' : ''}" data-id="${id}" style="--g:${G(id)[1]}" title="${esc(E.DEFS[id].label)} · T${E.DEFS[id].tier}">${esc(nm(id))}</button>`;
  const costTxt = (id, f) => { const d = E.stat(id, f); return `${fmt(d.cost.m)} m · ${fmt(d.cost.e)} e`; };

  // ---------- panel ----------
  const VIEWS = [['tree', 'Tech tree', 'What you unlock, step by step'], ['factions', 'Argan or Cavex', 'What makes the two sides different'], ['rules', 'Metal and energy', 'How to earn and spend them'], ['guns', 'Big guns', 'Artillery that reaches across the map'], ['table', 'All numbers', 'Every unit and building in one table']];
  panel.innerHTML = `<div class="pf"><div class="jump">${VIEWS.map(([k, n, d]) => `<button data-view="${k}"><b>${n}</b><span>${d}</span></button>`).join('')}</div>
    <h2 class="p-f">Show</h2><div class="seg p-f" data-k="fac"><button data-v="a">Argan</button><button data-v="v">Cavex</button><button data-v="both">Compare</button></div>
    <div class="p-t"><h2>Filter</h2><input type="search" placeholder="Search name or weapon" aria-label="Search">
    <div class="fl" data-k="tier">${T_ALL.map(t => `<button data-v="${t}">Tier ${t}</button>`).join('')}</div>
    <div class="fl" data-k="group">${Object.entries(GROUPS).map(([k, [n, c]]) => `<button data-v="${k}" style="--g:${c}">${n}</button>`).join('')}</div></div>
    <div class="p-d"><h2>Selected</h2><div class="det"><p>Click any unit or building to see its details here.</p></div></div></div>`;
  const det = panel.querySelector('.det');
  const open = k => { page.querySelectorAll('.eco section').forEach(s => { s.hidden = s.id !== 'eco-' + k; }); panel.querySelectorAll('[data-view]').forEach(b => { b.classList.toggle('on', b.dataset.view === k); b.setAttribute('aria-pressed', b.dataset.view === k); }); for (const [c, l] of [['.p-f', ['tree', 'guns', 'table', 'rules']], ['.p-t', ['table']], ['.p-d', ['tree', 'table']]]) panel.querySelectorAll(c).forEach(n => { n.hidden = !l.includes(k); }); document.getElementById('pages').scrollTop = 0; dispatchEvent(new Event('resize')); };
  panel.querySelector('.jump').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) open(b.dataset.view); });
  panel.querySelector('[data-k=fac]').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setFaction(b.dataset.v); });
  panel.querySelector('input[type=search]').addEventListener('input', e => { S.q = e.target.value.trim().toLowerCase(); renderTable(); });
  panel.querySelector('[data-k=tier]').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const t = +b.dataset.v; S.tiers.has(t) ? S.tiers.delete(t) : S.tiers.add(t); syncPanel(); renderTable(); });
  panel.querySelector('[data-k=group]').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const g = b.dataset.v; S.groups.has(g) ? S.groups.delete(g) : S.groups.add(g); syncPanel(); renderTable(); });
  det.addEventListener('click', e => { const c = e.target.closest('[data-id]'); if (c) select(c.dataset.id); });
  function syncPanel() {
    panel.querySelectorAll('[data-k=fac] button').forEach(b => b.classList.toggle('on', b.dataset.v === S.fac));
    panel.querySelectorAll('[data-k=tier] button').forEach(b => b.classList.toggle('off', !S.tiers.has(+b.dataset.v)));
    panel.querySelectorAll('[data-k=group] button').forEach(b => b.classList.toggle('off', !S.groups.has(b.dataset.v)));
  }

  // ---------- page skeleton ----------
  const st = E.START;
  page.innerHTML = `<style>${scoped(CSS)}</style><div class="eco">
  <template class="kp"><div class="kpis">
    <div class="kpi"><b>${fmt(st.m)} metal, ${fmt(st.e)} energy</b><span>What you start with. Build storage to hold more.</span></div>
    <div class="kpi"><b>+${E.DEFS.commander_t1.income.m} metal, +${E.DEFS.commander_t1.income.e} energy</b><span>Your commander makes this every second</span></div>
    <div class="kpi"><b>Commander builds fast</b><span>As fast as three builder robots together</span></div>
    <div class="kpi"><b>Upgrade your commander</b><span>Tier 2 earns twice as much, tier 3 four times, tier 4 eight times</span></div>
  </div></template></div>`;
  const root = page.querySelector('.eco');
  const sec = (id, title, intro) => { const s = document.createElement('section'); s.id = id; s.innerHTML = `<h2>${title}</h2><p>${intro}</p><div class="body"></div>`; root.append(s); return s.querySelector('.body'); };
  const treeEl = sec('eco-tree', 'Tech tree', 'Read from left to right. An arrow is an upgrade of the same building. Click anything to see all the steps that lead to it.');
  const balEl = sec('eco-factions', 'The two factions', 'Argan stands firm, Cavex keeps moving. Both sides are equally strong, in different ways.');
  const gunEl = sec('eco-guns', 'Big guns', 'The longer the range, the more metal and energy it costs. All of them need radar, or a unit nearby, to see the target.');
  const tableEl = sec('eco-table', 'All numbers', 'Click a column to sort it. Build time is for one builder robot (100 build power).');
  const rulesEl = sec('eco-rules', 'Metal and energy', 'You never pay in advance: metal and energy flow out while something is being built. More builders make it faster. When you run out, everything slows down.');

  { const k = page.querySelector('.kp'); rulesEl.before(k.content); k.remove(); } open('tree');

  // ---------- tech tree ----------
  const TC = {1: '#9be37a', 2: '#7fb6ff', 3: '#d3a3ff', 4: '#ffd399'};
  const TWHEN = {1: 'from the start', 2: 'usually 6–9 min in', 3: 'usually 15–20 min in', 4: 'usually 25–35 min in'};
  const lbl = id => E.DEFS[id].label;
  const tchip = (id, on) => `<button class="chip${S.sel === id ? ' sel' : ''}${on?.has(id) ? ' on' : ''}" data-id="${id}" style="--g:${G(id)[1]}" title="${esc(nm(id))}">${esc(lbl(id))}</button>`;
  // the steps that lead to an item: factory family up to the needed tier, or the builder's tech tier
  function pathTo(id) {
    const d = E.DEFS[id]; if (!d) return [];
    const chain = x => { const o = []; for (let i = x; i; i = E.DEFS[i].upgradeFrom) o.unshift(i); return o; };
    if (d.upgradeFrom || d.group === 'factory' || d.group === 'commander') return chain(id);
    const src = E.IDS.filter(i => E.DEFS[i].produces?.includes(id)).sort((a, b) => E.DEFS[a].tier - E.DEFS[b].tier || E.DEFS[a].cost.m - E.DEFS[b].cost.m)[0];
    return [...(src ? chain(src) : []), id];
  }
  function renderTree() {
    const f = S.fac === 'v' ? 'v' : 'a', way = S.sel ? pathTo(S.sel) : [], on = new Set(way), sd = S.sel && E.stat(S.sel, f);
    let h = '<div class="path">';
    if (S.sel) {
      const sum = way.reduce((a, i) => { const c = E.stat(i, f).cost; return {m: a.m + c.m, e: a.e + c.e}; }, {m: 0, e: 0}), builderMade = way.length === 1 && sd.tier > 1 && sd.group !== 'commander';
      h += '<i>Way to it:</i>' + (builderMade ? `<span>any tier ${sd.tier} factory or commander</span><i>→</i>` : '') + way.map(i => tchip(i)).join('<i>→</i>') + `<span>${way.length > 1 ? 'all steps' : 'price'} <b>${fmt(sum.m)} metal · ${fmt(sum.e)} energy</b></span><button class="clr" data-clear="1">Show all</button>`;
    } else h += '<i>Nothing selected. Click a factory, unit or building.</i>';
    h += `</div><div class="treew"><div class="tree${S.sel ? ' focus' : ''}"><div></div>` + T_ALL.map(t => `<div class="th" style="--tc:${TC[t]}">${E.TIER_NAMES[t]}<small>${TWHEN[t]}</small></div>`).join('');
    h += '<div class="band">Upgrade in place, and what each step adds</div>';
    for (const [fam, label] of FAMILIES) {
      const [n, where] = label.split(' (');
      h += `<div class="rl">${n}${where ? `<small>${where.replace(')', '')}</small>` : ''}</div>`;
      let prev = [];
      for (const t of T_ALL) {
        const id = `${fam}_t${t}`, d = E.DEFS[id]; if (!d) { h += '<div class="tc empty"></div>'; continue; }
        const s = E.stat(id, f), from = d.upgradeFrom && E.stat(d.upgradeFrom, f), list = fam === 'commander' ? [] : d.produces.filter(x => !prev.includes(x)); prev = d.produces || [];
        const price = d.cost.m ? `<em>${fmt(s.cost.m)} metal · ${fmt(s.cost.e)} energy</em>${from ? `<br>upgrade takes ${Math.floor(s.buildTime / from.buildPower / 60)}:${String(Math.round(s.buildTime / from.buildPower % 60)).padStart(2, '0')} min` : ''}` : 'your starting unit';
        h += `<div class="tc${from ? ' up' : ''}${on.has(id) ? ' on' : ''}" style="--tc:${TC[t]}"><button class="node${S.sel === id ? ' sel' : ''}" data-id="${id}">${esc(nm(id, f))}</button><div class="upc">${price}</div>` +
          (fam === 'commander' ? `<div class="upc">${fmt(s.hp)} hp<br>build power ${s.buildPower} · +${s.income.m} metal/s</div>` : `<div class="chips">${list.map(i => tchip(i, on)).join('') || '<span class="note">faster work, more hit points</span>'}</div>`) + '</div>';
      }
    }
    h += '<div class="band">Placed by builders and the commander once the tier is unlocked</div>';
    for (const [g, label] of [['eco', 'Economy'], ['defence', 'Defences'], ['sensor', 'Sensors']]) {
      h += `<div class="rl">${label}</div>`;
      for (const t of T_ALL) {
        const ids = E.IDS.filter(i => E.DEFS[i].group === g && E.stat(i, f).tier === t);
        h += `<div class="tc${ids.length ? '' : ' empty'}${ids.some(i => on.has(i)) ? ' on' : ''}" style="--tc:${TC[t]}"><div class="chips">${ids.map(i => tchip(i, on)).join('')}</div></div>`;
      }
    }
    treeEl.innerHTML = h + '</div></div><div class="legend">' + Object.values(GROUPS).filter(x => !['Commander', 'Factories'].includes(x[0])).map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('') + '</div>';
  }
  treeEl.addEventListener('click', e => {
    if (e.target.closest('[data-clear]')) { S.sel = null; renderTree(); renderTable(); det.innerHTML = '<p>Click any unit or building in the tree or the table.</p>'; return; }
    const c = e.target.closest('[data-id]'); if (!c) return; const w = treeEl.querySelector('.treew'), x = w.scrollLeft; select(c.dataset.id, true); treeEl.querySelector('.treew').scrollLeft = x;
  });

  // ---------- long guns ladder ----------
  const LONG = ['long_cannon', 'rapid_howitzer', 'lone_howitzer', 'rail_artillery', 'plasma_artillery', 'farreach_cannon', 'continental_cannon', 'highspan_cannon', 'worldspan_cannon', 'cataclysm_cannon'];
  function renderGuns() {
    const f = S.fac === 'v' ? 'v' : 'a', all = LONG.map(i => E.stat(i, f)), mx = E.maxRange(all[all.length - 1]);
    gunEl.innerHTML = '<div class="guns">' + all.map(d => { const w = d.weapons[0], n = w.salvo || 1;
      return `<div class="gun">${chip(d.id)}<small>T${d.tier}</small><div class="bx"><i style="width:${w.range / mx * 100}%"></i><span>${w.range} m</span></div><span class="note">${n > 1 ? n + ' × ' : ''}${fmt(w.dmg)} damage every ${w.reload} s · splash ${w.aoe} · ${fmt(w.energyPerShot || 0)} energy per ${n > 1 ? 'volley' : 'shot'} · costs ${fmt(d.cost.m)} metal</span><p>${esc(d.note || '')}</p></div>`; }).join('') + '</div>';
  }
  gunEl.addEventListener('click', e => { const c = e.target.closest('[data-id]'); if (c) select(c.dataset.id); });

  // ---------- table ----------
  const COLS = [
    ['name', 'Name', d => nm(d.id, d.faction)], ['tier', 'Tier', d => d.tier], ['group', 'Type', d => d.group],
    ['m', 'Metal', d => d.cost.m, 1], ['e', 'Energy', d => d.cost.e, 1], ['bt', 'Build s', d => d.buildTime / 100, 1], ['hp', 'HP', d => d.hp, 1],
    ['spd', 'Speed', d => d.speed || 0, 1], ['rng', 'Range', d => E.maxRange(d), 1], ['dps', 'DPS', d => E.dps(d), 1], ['w', 'Weapons', () => 0], ['x', 'Economy / sensors / notes', () => 0]
  ];
  const weap = d => d.weapons.map(w => `<span class="wp" title="${esc(w.type)} · ${w.dmg} dmg${w.salvo ? ' ×' + w.salvo : ''} every ${w.reload || w.stockpile?.buildTime / 100}s${w.aoe ? ' · splash ' + w.aoe : ''}${w.minRange ? ' · min range ' + w.minRange : ''}${w.energyPerShot ? ' · ' + w.energyPerShot + ' e per shot' : ''}"><b>${w.type}</b> ${fmt(w.dmg)}${w.salvo ? '×' + w.salvo : ''} · ${fmtR(w.range)} <span class="tg">${Object.keys(TGT).filter(k => w[k]).map(k => TGT[k]).join('')}</span></span>`).join('') || '<span class="note">—</span>';
  function notes(d) {
    const o = [];
    if (d.income && (d.income.m || d.income.e)) o.push(`+${d.income.m ? d.income.m + ' m' : ''}${d.income.m && d.income.e ? ' ' : ''}${d.income.e ? d.income.e + ' e' : ''}/s${d.rule && d.rule !== 'flat' ? ' (' + d.rule + ')' : ''}`);
    if (d.convert) o.push(`${d.convert.e} e → ${d.convert.m} m`);
    if (d.upkeep?.e) o.push(`−${d.upkeep.e} e/s`);
    if (d.storage && (d.storage.m || d.storage.e)) o.push(`cap +${d.storage.m ? fmt(d.storage.m) + ' m ' : ''}${d.storage.e ? fmt(d.storage.e) + ' e' : ''}`);
    if (d.buildPower) o.push(`build power ${d.buildPower}`);
    if (d.radar) o.push(`radar ${fmtR(d.radar)}`); if (d.sonar) o.push(`sonar ${fmtR(d.sonar)}`);
    if (d.placement && d.placement !== 'land') o.push(d.placement === 'any' ? 'place anywhere' : 'on ' + d.placement);
    if (d.footprint) o.push(`${d.footprint[0]}×${d.footprint[1]}`);
    if (d.domain === 'hover') o.push('hover: land and water'); if (d.domain === 'amphib') o.push('amphibious: land and sea floor');
    if (d.jammer) o.push(`jams radar r ${d.jammer.radius}`); if (d.visionSweep) o.push(`vision sweep r ${d.visionSweep.radius} every ${d.visionSweep.period} s`); if (d.repairPower) o.push('parks and repairs aircraft');
    if (d.stealth) o.push(`stealth ${Math.round(d.stealth * 100)}%`);
    if (d.shield) o.push(`shield ${fmt(d.shield.hp)} hp · r ${d.shield.radius} · +${d.shield.regen}/s`);
    if (d.blocksMovement) o.push('blocks movement');
    for (const w of d.weapons) { if (w.intercepts) o.push('intercepts strategic missiles'); if (w.charges) o.push(`${w.charges} mines`); if (w.stockpile) o.push(`stockpile ${fmt(w.stockpile.m)} m · ${fmt(w.stockpile.e)} e, ${secs(w.stockpile.buildTime / 100)} each`); if (w.interceptsNeeded) o.push(`takes ${w.interceptsNeeded} interceptors to stop`); }
    return o.join(' · ');
  }
  const matches = id => {
    const d = E.DEFS[id];
    if (!S.tiers.has(d.tier) || !S.groups.has(d.group)) return false;
    if (!S.q) return true;
    const hay = [id, d.label, NAMES[id]?.a, NAMES[id]?.v, d.group, ...d.weapons.map(w => w.type)].join(' ').toLowerCase();
    return hay.includes(S.q);
  };
  function renderTable() {
    const f0 = S.fac === 'v' ? 'v' : 'a', both = S.fac === 'both';
    const col = COLS.find(c => c[0] === S.sort) || COLS[1];
    const ids = E.IDS.filter(matches).sort((x, y) => {
      const a = col[2](E.stat(x, f0)), b = col[2](E.stat(y, f0));
      const c = typeof a === 'string' ? a.localeCompare(b) : a - b;
      return (S.asc ? c : -c) || E.DEFS[x].tier - E.DEFS[y].tier || GK.indexOf(E.DEFS[x].group) - GK.indexOf(E.DEFS[y].group) || x.localeCompare(y);
    });
    const cell = (id, fn, n, rng) => {
      if (!both) { const v = fn(E.stat(id, f0)); return rng && v >= E.GLOBAL ? 'map' : n ? fmt(v, v < 10 ? 1 : 0) : v; }
      const a = fn(E.stat(id, 'a')), v = fn(E.stat(id, 'v'));
      const F = x => rng && x >= E.GLOBAL ? 'map' : n ? fmt(x, x < 10 ? 1 : 0) : x;
      return `<span class="dual fa">${F(a)}</span><span class="dual fv">${F(v)}</span>`;
    };
    let h = `<div class="tw"><table class="t"><thead><tr>${COLS.map(c => `<th data-c="${c[0]}" class="${c[3] ? 'n ' : ''}${S.sort === c[0] ? 'on' + (S.asc ? ' asc' : '') : ''}">${c[1]}</th>`).join('')}</tr></thead><tbody>`;
    for (const id of ids) {
      const d = E.stat(id, f0), g = G(id);
      const name = both ? `<span class="dual fa">${esc(nm(id, 'a'))}</span><span class="dual fv">${esc(nm(id, 'v'))}</span>` : esc(nm(id, f0));
      h += `<tr data-id="${id}" class="${S.sel === id ? 'sel' : ''}"><td class="nm" style="--g:${g[1]}"><span class="gtag"></span>${name}<small>${esc(d.label)}</small></td><td class="n">T${d.tier}</td><td>${g[0]}</td>` +
        `<td class="n">${cell(id, x => x.cost.m, 1)}</td><td class="n">${cell(id, x => x.cost.e, 1)}</td><td class="n">${d.buildTime ? cell(id, x => x.buildTime / 100, 1) : '—'}</td><td class="n">${cell(id, x => x.hp, 1)}</td>` +
        `<td class="n">${d.speed ? cell(id, x => x.speed, 1) : '—'}</td><td class="n">${E.maxRange(d) ? cell(id, x => E.maxRange(x), 1, true) : '—'}</td><td class="n">${E.dps(d) ? cell(id, x => E.dps(x), 1) : '—'}</td>` +
        `<td>${weap(d)}</td><td class="note">${esc(notes(d))}</td></tr>`;
    }
    h += `</tbody></table></div><p class="note">${ids.length} of ${E.IDS.length} shown. Targets: G ground, S sea, A air, U submarine. Factory and commander upgrade rows show the upgrade price.</p>`;
    tableEl.innerHTML = h;
  }
  tableEl.addEventListener('click', e => {
    const th = e.target.closest('th'); if (th) { const c = th.dataset.c; if (c === 'w' || c === 'x') return; if (S.sort === c) S.asc = !S.asc; else { S.sort = c; S.asc = c === 'name' || c === 'tier' || c === 'group'; } renderTable(); return; }
    const tr = e.target.closest('tr[data-id]'); if (tr) select(tr.dataset.id, true);
  });

  // ---------- details ----------
  function renderDetail() {
    const id = S.sel; if (!id) return;
    const fs = S.fac === 'both' ? ['a', 'v'] : [S.fac];
    let h = '';
    for (const f of fs) {
      const d = E.stat(id, f), g = G(id);
      h += `<h4 class="${f === 'a' ? 'fa' : 'fv'}">${esc(nm(id, f))}</h4><span class="note">${E.FACTION[f].name} · ${esc(d.label)} · Tier ${d.tier} · ${g[0]}</span><div class="dl">` +
        `<span>Cost</span><b>${fmt(d.cost.m)} metal · ${fmt(d.cost.e)} energy</b>` +
        (d.buildTime ? `<span>Build time</span><b>${[[100, 300], [250, 600], [500, 1500], [1000, 2000]][d.tier - 1].map(b => `${secs(d.buildTime / b)} with ${b} build power`).join(' · ')}</b>` : '') +
        `<span>Hit points</span><b>${fmt(d.hp)}</b>` + (d.speed ? `<span>Speed / turn</span><b>${d.speed} m/s · ${d.turn} rad/s</b>` : '') +
        `<span>Sight</span><b>${d.sight}${d.radar ? ' · radar ' + fmtR(d.radar) : ''}${d.sonar ? ' · sonar ' + fmtR(d.sonar) : ''}</b>` +
        (d.weapons.length ? `<span>Weapons</span><span>${weap(d)}<br>${fmt(E.dps(d))} dps total</span>` : '') +
        (notes(d) ? `<span>Notes</span><span>${esc(notes(d))}</span>` : '') + '</div>';
    }
    const d = E.DEFS[id];
    if (d.note) h += `<p>${esc(d.note)}</p>`;
    if (d.upgradeFrom) h += `<p>Upgrades from ${chip(d.upgradeFrom)}</p>`;
    if (d.upgradeTo) h += `<p>Upgrades to ${chip(d.upgradeTo)}</p>`;
    if (d.produces) h += `<h3>Produces</h3><div class="chips">${d.produces.map(chip).join('')}</div>`;
    if (d.builds) h += `<h3>Builds</h3><div class="chips">${d.builds.map(chip).join('')}</div>`;
    const by = E.IDS.filter(i => (E.DEFS[i].produces || E.DEFS[i].builds || []).includes(id));
    if (by.length) h += `<h3>Made by</h3><div class="chips">${by.map(chip).join('')}</div>`;
    det.innerHTML = h;
  }
  function select(id, fromTable) {
    if (!E.DEFS[id]) return; S.sel = id;
    renderDetail(); renderTree(); renderTable();
    if (!fromTable) tableEl.querySelector(`tr[data-id="${id}"]`)?.scrollIntoView({block: 'nearest'});
  }
  function setFaction(f) { S.fac = ['a', 'v', 'both'].includes(f) ? f : 'a'; syncPanel(); renderTree(); renderGuns(); renderTable(); renderDetail(); renderBalance(); calc(); srcTable(); }

  // ---------- charts ----------
  const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; page.append(tip);
  // simple line chart: series [{name, color, pts:[[x,y]]}], marker {x,y}
  function lineChart(svg, series, o) {
    const W = 340, H = 150, L = 34, R = 10, T = 10, B = 24;
    const X = x => L + (x - o.x0) / (o.x1 - o.x0) * (W - L - R), Y = y => H - B - (y - o.y0) / (o.y1 - o.y0) * (H - T - B);
    let h = '';
    for (const t of o.yt) h += `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" stroke="#1f2c39"/><text x="${L - 5}" y="${Y(t) + 3}" text-anchor="end">${o.yf ? o.yf(t) : t}</text>`;
    for (const t of o.xt) h += `<text x="${X(t)}" y="${H - 8}" text-anchor="middle">${o.xf ? o.xf(t) : t}</text>`;
    if (o.band) h += `<rect x="${X(o.band[0])}" y="${T}" width="${X(o.band[1]) - X(o.band[0])}" height="${H - T - B}" fill="#ff7f7f14"/>`;
    for (const s of series) h += `<path d="${s.pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round"/>` +
      (s.label ? `<text x="${X(s.pts[s.lx ?? s.pts.length - 1][0]) - 4}" y="${Y(s.pts[s.lx ?? s.pts.length - 1][1]) - 6}" text-anchor="end" style="fill:#d8e0f6">${s.label}</text>` : '');
    if (o.marker) h += `<line x1="${X(o.marker.x)}" x2="${X(o.marker.x)}" y1="${T}" y2="${H - B}" stroke="#ffdb9955" stroke-dasharray="3 3"/>` + o.marker.ys.map((y, i) => `<circle cx="${X(o.marker.x)}" cy="${Y(y)}" r="4.5" fill="${series[i].color}" stroke="#151618e6" stroke-width="2"/>`).join('');
    h += `<line class="hx" x1="0" x2="0" y1="${T}" y2="${H - B}" stroke="#8ea0b2" opacity="0"/><rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent"/>`;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = h;
    const hx = svg.querySelector('.hx');
    svg.onpointermove = e => {
      const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W;
      if (px < L || px > W - R) { tip.hidden = true; hx.setAttribute('opacity', 0); return; }
      const x = o.x0 + (px - L) / (W - L - R) * (o.x1 - o.x0);
      hx.setAttribute('x1', px); hx.setAttribute('x2', px); hx.setAttribute('opacity', .6);
      tip.hidden = false; tip.style.left = e.clientX + 14 + 'px'; tip.style.top = e.clientY - 10 + 'px';
      tip.innerHTML = `<b>${o.xf ? o.xf(x, true) : x.toFixed(2)}</b><br>` + series.map(s => `<span style="color:${s.color}">■</span> ${s.name}: ${o.vf(o.fn(s, x))}`).join('<br>');
    };
    svg.onpointerleave = () => { tip.hidden = true; hx.setAttribute('opacity', 0); };
  }

  // ---------- rules + calculators ----------
  const range = (k, label, min, max, step, val) => `<label class="row"><span>${label}</span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${val}"><output data-o="${k}"></output></label>`;
  rulesEl.innerHTML = `<div class="calcs">
   <div class="card" data-c="metal"><h3>Metal</h3><p class="k">Put extractors on the metal deposits; beside a deposit they give almost nothing. On maps where the whole ground is metal you can place them anywhere, also under water.</p>
    <label class="row"><span>Map type</span><select data-k="map">${Object.entries(E.MAP_METAL).map(([k, v]) => `<option value="${k}"${k === 'nodes' ? ' selected' : ''}>${v.label.replace('nodes', 'deposits')}</option>`).join('')}</select></label>
    ${range('ma', 'On the deposit', 0, 1, .01, 1)}
    <div class="res"><div><b data-r="m1"></b><span>T1 extractor, metal/s</span></div><div><b data-r="m2"></b><span>T2, metal/s</span></div><div><b data-r="m3"></b><span>T3 apex, metal/s</span></div><div><b data-r="mp"></b><span>of full output</span></div></div>
    <div class="meter"><i data-r="mbar"></i></div><p class="note" data-r="mblurb"></p></div>
   <div class="card" data-c="solar"><h3>Solar power</h3><p class="k">Best at noon, weak in the morning and evening. At night a solar tracker still gives a quarter. Trackers follow the sun by themselves.</p>
    ${range('hr', 'Time of day', 0, 24, .1, 10)}${range('mis', 'Turned away', 0, 90, 1, 0)}${range('cl', 'Cloud cover', 0, 1, .05, 0)}
    <div class="res"><div><b data-r="se"></b><span>sun height</span></div><div><b data-r="so"></b><span>energy/s from a tracker</span></div><div><b data-r="sf"></b><span>panel that does not turn</span></div></div>
    <svg class="ch" data-r="sch" role="img" aria-label="Solar output over one day"></svg><p class="note">Energy through one day: yellow is a tracker, white a panel that does not turn.</p></div>
   <div class="card" data-c="wind"><h3>Wind power</h3><p class="k">The wind changes all the time. Higher ground gets more wind. In a storm the turbines stop to protect themselves.</p>
    ${range('ws', 'Wind strength', 0, 1.2, .01, .6)}${range('yaw', 'Turned away', 0, 90, 1, 0)}${range('ht', 'Ground height', 0, 80, 1, 0)}
    <div class="res"><div><b data-r="wv"></b><span>wind at the top</span></div><div><b data-r="wo"></b><span>energy/s from a turbine</span></div><div><b data-r="wp"></b><span>of the most it can give</span></div></div>
    <svg class="ch" data-r="wch" role="img" aria-label="Wind power curve"></svg><p class="note">The dot is the wind now. In the red part the turbine stands still.</p></div>
   <div class="card" data-c="build"><h3>How long does it take to build?</h3><p class="k">More builders finish sooner, but use more metal and energy each second. If you run short, everything slows down together.</p>
    <label class="row"><span>Item</span><select data-k="item">${E.IDS.filter(i => E.DEFS[i].buildTime).map(i => `<option value="${i}"${i === 'fusion_reactor' ? ' selected' : ''}>${esc(E.DEFS[i].label)} (T${E.DEFS[i].tier})</option>`).join('')}</select></label>
    ${range('bp', 'Build power', 70, 6000, 10, 300)}
    <div class="res"><div><b data-r="bt"></b><span>time</span></div><div><b data-r="bm"></b><span>metal used per second</span></div><div><b data-r="be"></b><span>energy used per second</span></div></div>
    <p class="note" data-r="bn"></p></div>
  </div>
  <div class="card" style="margin-top:14px"><h3>Energy sources at a glance</h3><p class="k">Scalability: cheap sources are weather-dependent and small; late sources are steady and huge but cost a lot and take long to build. Metal per energy/s = how much metal one unit of steady output costs.</p><div data-r="srcs"></div></div>`;
  const $r = k => rulesEl.querySelector(`[data-r="${k}"]`), $k = k => rulesEl.querySelector(`[data-k="${k}"]`), $o = k => rulesEl.querySelector(`[data-o="${k}"]`);
  function calc() {
    const f = S.fac === 'v' ? 'v' : 'a';
    // metal
    const map = $k('map').value, ma = +$k('ma').value, y = E.metalYield(map, ma);
    $o('ma').textContent = ma >= .7 ? 'node' : ma <= .25 ? 'off' : ma.toFixed(2);
    $r('m1').textContent = (E.DEFS.metal_extractor.income.m * y).toFixed(2); $r('m2').textContent = (E.DEFS.adv_metal_extractor.income.m * y).toFixed(2);
    $r('m3').textContent = (E.DEFS.apex_extractor.income.m * y).toFixed(1);
    $r('mp').textContent = Math.round(y * 100) + '%'; $r('mbar').style.width = Math.min(100, y / 1.3 * 100) + '%'; $r('mblurb').textContent = ({everywhere: 'The whole map is metal: extractors work anywhere.', rich: 'Many deposits. Beside one you get 15%.', nodes: 'Beside a deposit you get only 10%.', scarce: 'Few deposits, but each gives 30% more.'})[map];
    // solar
    const hr = +$k('hr').value, mis = +$k('mis').value * DEG, cl = +$k('cl').value, sun = E.sunAt(hr / 24);
    const peak = E.DEFS.solar_tracker.income.e, so = E.solarOutput(sun.elev, Math.cos(mis), cl), sf = E.solarOutput(sun.elev, Math.max(0, Math.sin(sun.elev)), cl);
    $o('hr').textContent = `${String(Math.floor(hr)).padStart(2, '0')}:${String(Math.round(hr % 1 * 60) % 60).padStart(2, '0')}`; $o('mis').textContent = Math.round(mis / DEG) + '°'; $o('cl').textContent = Math.round(cl * 100) + '%';
    $r('se').textContent = sun.elev > 0 ? Math.round(sun.elev / DEG) + '°' : 'night'; $r('so').textContent = (peak * so).toFixed(1); $r('sf').textContent = (peak * sf).toFixed(1) + ' e/s';
    const hrs = Array.from({length: 97}, (_, i) => i / 4);
    const sv = (s, x) => { const u = E.sunAt(x / 24); return peak * E.solarOutput(u.elev, s.flat ? Math.max(0, Math.sin(u.elev)) : 1, cl); };
    const ss = [{name: 'Tracker', color: '#ffdb99', label: 'tracker', lx: 44}, {name: 'Flat panel', color: '#d3dbf1', flat: true, label: 'flat', lx: 62}];
    ss.forEach(s => s.pts = hrs.map(x => [x, sv(s, x)]));
    lineChart($r('sch'), ss, {x0: 0, x1: 24, y0: 0, y1: peak * 1.15, xt: [0, 6, 12, 18, 24], yt: [0, 10, 20, 30, 40], xf: (x, l) => l ? `${String(Math.floor(x)).padStart(2, '0')}:${String(Math.floor(x % 1 * 60)).padStart(2, '0')}` : x + 'h', fn: sv, vf: v => v.toFixed(1) + ' e/s', marker: {x: hr, ys: ss.map(s => sv(s, hr))}});
    // wind
    const ws = +$k('ws').value, yaw = +$k('yaw').value * DEG, ht = +$k('ht').value, rated = E.DEFS.wind_turbine.income.e;
    const wo = E.windOutput(ws, Math.cos(yaw), ht), wv = E.windSpeedAt(ws, ht);
    $o('ws').textContent = ws.toFixed(2); $o('yaw').textContent = Math.round(yaw / DEG) + '°'; $o('ht').textContent = ht + ' m';
    $r('wv').textContent = wv.toFixed(2) + (wv > E.WIND.cutOut ? ' storm' : ''); $r('wo').textContent = (rated * wo).toFixed(1); $r('wp').textContent = Math.round(wo * 100) + '%';
    const wfn = (s, x) => rated * E.windOutput(x, Math.cos(yaw), ht);
    const wser = [{name: 'Output', color: '#ffdb99'}]; wser[0].pts = Array.from({length: 121}, (_, i) => [i / 100, wfn(0, i / 100)]);
    const cutS = E.WIND.cutOut / Math.pow((E.WIND.hub + ht) / E.WIND.hub, E.WIND.shear);
    lineChart($r('wch'), wser, {x0: 0, x1: 1.2, y0: 0, y1: rated * 1.1, xt: [0, .3, .6, .9, 1.2], yt: [0, 12, 24, 36], xf: (x, l) => l ? 'strength ' + x.toFixed(2) : x, fn: wfn, vf: v => v.toFixed(1) + ' e/s', band: cutS < 1.2 ? [cutS, 1.2] : null, marker: {x: ws, ys: [rated * wo]}});
    // build
    const item = $k('item').value, bp = +$k('bp').value, q = E.buildRate(item, f, bp);
    $o('bp').textContent = bp; $r('bt').textContent = secs(q.seconds); $r('bm').textContent = q.m.toFixed(1); $r('be').textContent = fmt(q.e, 1);
    const mex = q.m / E.DEFS.metal_extractor.income.m, sol = q.e / E.DEFS.solar_tracker.income.e;
    $r('bn').textContent = `To build this without running short you need about ${Math.ceil(mex)} extractors on deposits and ${Math.ceil(sol)} solar trackers at noon. One builder robot has 100 build power, a first factory 120, your commander 300.`;
  }
  rulesEl.addEventListener('input', calc);
  function srcTable() {
    const rows = [['solar_tracker', '25–100% (sun)', .55], ['adv_solar', '25–100% (sun)', .55], ['solar_tower', '25–100% (sun)', .55], ['wind_turbine', '0–100% (wind, height)', .6], ['adv_wind_turbine', '0–100% (wind, height)', .6], ['giant_wind_turbine', '0–100% (wind, height)', .6], ['tidal_generator', '80–100% (tide)', .9],
      ['steam_generator', '100% (steam vent)', 1], ['geothermal_plant', '100% (steam vent)', 1], ['fusion_reactor', '100% anywhere', 1], ['adv_fusion', '100% anywhere', 1], ['apex_reactor', '100% anywhere', 1]];
    let h = '<table class="mul"><tr><th>Source</th><th>Tier</th><th class="n">Energy/s at best</th><th>Availability</th><th class="n">Metal</th><th class="n">Build time, commander</th><th class="n">Metal per energy/s</th></tr>';
    for (const [id, av, avg] of rows) { const d = E.DEFS[id]; h += `<tr><td>${chip(id)}</td><td>T${d.tier}</td><td class="n">${fmt(d.income.e)}</td><td>${av}</td><td class="n">${fmt(d.cost.m)}</td><td class="n">${fmt(d.buildTime / 300)}</td><td class="n">${(d.cost.m / (d.income.e * avg)).toFixed(1)}</td></tr>`; }
    const mm = E.DEFS.metal_maker, am = E.DEFS.adv_metal_maker;
    h += `</table><p class="note">“Steady” assumes a day average of about 55% for solar and 60% for wind on open ground. Metal maker: ${mm.convert.e} energy/s → ${mm.convert.m} metal/s; advanced: ${am.convert.e} → ${am.convert.m} (switches off below 20% stored energy). Storage: energy storage +${fmt(E.DEFS.energy_storage.storage.e)} e, metal storage +${fmt(E.DEFS.metal_storage.storage.m)} m (advanced: +${fmt(E.DEFS.adv_energy_storage.storage.e)} e, +${fmt(E.DEFS.adv_metal_storage.storage.m)} m); fusion reactors also store energy.</p>`;
    $r('srcs').innerHTML = h;
  }
  $r('srcs').addEventListener('click', e => { const c = e.target.closest('[data-id]'); if (c) select(c.dataset.id); });

  // ---------- factions ----------
  const pc = x => Math.round(x * 100) + '%', up = x => (x >= 1 ? '+' : '−') + Math.abs(Math.round((x - 1) * 100)) + '%';
  const BIG = { // the one number that says most about each perk
    dug_in: p => '−' + pc(p.reduction), steady_aim: p => up(p.rangeMult), deep_veins: p => '+' + pc(p.maxBonus), masonry: p => +(p.regenFrac * 100).toFixed(2) + '%/s', long_watch: p => up(p.radarMult), early_dome: p => '+' + pc(p.shieldHpMult - 1),
    slipstream: p => '−' + pc(p.reduction), first_blood: p => up(p.dmgMult), scavengers: p => up(p.reclaimMult), quick_rise: p => up(p.factoryPowerMult), low_signature: p => up(p.detectMult), skimmers: p => up(p.boostMult)
  };
  function renderBalance() {
    const A = E.FACTION.a, V = E.FACTION.v;
    const head = (F, c) => `<div class="ph" style="--fc:${F.color}"><b class="${c}">${esc(F.name)}</b><span>${esc(F.summary)}</span></div>`;
    const card = (f, area) => { const p = E.perk(f, area); return p ? `<div class="pk ${f}"><b>${esc(p.name)}</b><em class="f${f}">${esc(BIG[p.id]?.(p) ?? '')}</em><p>${esc(p.text)}</p></div>` : '<div></div>'; };
    const row = (k, n) => `<tr><td>${n}</td><td class="n fa">${A[k] === 1 ? 'same' : up(A[k])}</td><td class="n fv">${V[k] === 1 ? 'same' : up(V[k])}</td></tr>`;
    balEl.innerHTML = `<div class="perks">${head(A, 'fa')}<div class="c0"></div>${head(V, 'fv')}${Object.entries(E.AREAS).map(([k, n]) => card('a', k) + `<div class="ar">${n}</div>` + card('v', k)).join('')}</div>
      <div class="card" style="margin-top:14px"><h3>Basic differences</h3><table class="mul"><tr><th>Compared with the shared base</th><th class="n fa">Argan</th><th class="n fv">Cavex</th></tr>${row('hp', 'Hit points')}${row('speed', 'Speed')}${row('turn', 'Turn rate')}${row('range', 'Weapon range')}${row('cost', 'Price of units and defences')}${row('buildTime', 'Build time of units and defences')}</table>
      <p class="note">Damage per shot, factory prices and the base output of economy buildings are the same on both sides.</p></div>`;
  }

  // ---------- names from the unit/structure catalogs (when available) ----------
  async function loadNames() {
    for (const p of ['./units_catalog.js', './structures_catalog.js']) {
      try { const m = await import(p); for (const it of m.CATALOG || []) NAMES[it.id] = {a: it.a?.name, v: it.v?.name}; } catch (e) { console.warn('economy tab: names from', p, 'unavailable', e?.message); }
    }
  }

  syncPanel(); renderTree(); renderGuns(); renderTable(); calc(); srcTable(); renderBalance();
  loadNames().then(() => { renderTree(); renderGuns(); renderTable(); renderDetail(); srcTable(); });
  return {
    api: {select, setFaction, filter: q => { S.q = String(q || '').toLowerCase(); panel.querySelector('input[type=search]').value = S.q; renderTable(); }, scroll: id => page.querySelector('#eco-' + id)?.scrollIntoView()},
    frame() {}, hide() { tip.hidden = true; }
  };
}
