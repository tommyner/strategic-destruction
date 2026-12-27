// Main menu and the screens before a match: main, single player (also used for the sandbox) and settings.
// Everything stands on a stage of 1920 x 1080 that is scaled to the window; the pictures are in ui/ (map previews in ui/maps/).
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c])), P = f => new URL('./ui/' + f, import.meta.url).href, DESK = location.protocol === 'game:';
const CSS = `
.pl-setup.mn{display:block;padding:0;overflow:auto;background:#120c0a}
.mn-bg{position:absolute;inset:0;background:center/cover url(${P('bg.jpg')})}.mn[data-at=setup] .mn-bg,.mn[data-at=settings] .mn-bg{background-image:url(${P('dim.jpg')})}
.mn-st{position:absolute;left:50%;top:50%;width:1920px;height:1080px;transform-origin:0 0;color:#ffeedd;font-family:Orbitron,system-ui,sans-serif}
.mn *{box-sizing:border-box}.mn button{font:800 20px/1.15 Orbitron,system-ui,sans-serif;letter-spacing:.04em;color:#ffeedd;background:none;border:0;padding:0;cursor:pointer;margin:0;min-width:0}
.mn .b,.mn .g,.mn .c{display:grid;place-items:center;text-align:center;border-style:solid;border-color:transparent;text-shadow:0 2px 3px #000d;filter:drop-shadow(0 6px 7px #000a);transition:filter .12s}
.mn .b{border-width:30px 46px;border-image:url(${P('btn.webp')}) 30 46 fill}.mn .b.hot,.mn .b:hover:not(:disabled){border-image-source:url(${P('hot.webp')});color:#ffb066}
.mn .g{border-width:46px 64px;border-image:url(${P('big.webp')}) 46 64 fill;font-size:38px;color:#ffb066}
.mn .c{border-width:18px 24px;border-image:url(${P('chip.webp')}) 20 26 fill;font-size:18px}.mn .c.on{border-image-source:url(${P('chipon.webp')});color:#ffb066}
.mn .b:hover:not(:disabled),.mn .g:hover:not(:disabled),.mn .c:hover{filter:brightness(1.3) drop-shadow(0 6px 7px #000a)}.mn button:active:not(:disabled){transform:translateY(2px)}
.mn .b>span,.mn .g>span,.mn .c>span{margin:-26px -36px;display:block}.mn .c>span{margin:-14px -20px}.mn small{display:block;font-weight:600;font-size:14px;letter-spacing:.02em;color:#d0bfb1}
.mn button:disabled{cursor:default;color:#a08f84}.mn button:focus-visible,.mn input:focus-visible{outline:3px solid #ffd9a8;outline-offset:2px}
.mn .p{position:absolute;border-style:solid;border-width:62px;border-image:url(${P('panel.webp')}) 62 fill;filter:drop-shadow(0 12px 18px #000b)}
.mn .in{position:absolute;inset:-26px -20px -24px;display:flex;flex-direction:column;gap:12px;min-height:0}.mn h2{margin:0;font-size:24px;line-height:1.2;font-weight:800;letter-spacing:.05em;color:#ffb066;text-shadow:0 2px 3px #000}
.mn p{margin:0;font-size:16px;line-height:1.4;color:#e9d8ca}.mn .row{display:grid;gap:10px;flex:1 1 0;min-height:0}.mn .row>.c{height:100%;max-height:66px;min-height:40px}
.mn .hd{position:absolute;left:30px;top:20px;width:1860px;height:104px;border-style:solid;border-width:34px 44px;border-image:url(${P('head.webp')}) 34 44 fill;filter:drop-shadow(0 8px 10px #000a)}
.mn h1{margin:0;font-weight:800;letter-spacing:.06em}.mn .fc{display:grid;grid-template-columns:1fr 1fr;gap:18px;flex:1;min-height:0}
.mn .fc button{position:relative;overflow:hidden;text-align:left;border:2px solid #7b6a5e;border-radius:4px}.mn .fc button.on{border:4px solid #ffb066;box-shadow:0 0 26px #ff9a4a66}.mn .fc button:not(.on){filter:brightness(.72) saturate(.8)}.mn .fc button:hover{filter:none}
.mn .fc img{position:absolute;right:4px;bottom:-14px;height:104%}.mn .fc svg{position:absolute;left:14px;top:14px}.mn .fc b{position:absolute;left:16px;bottom:32px;font-size:28px;color:#fff;text-shadow:0 2px 4px #000}.mn .fc i{position:absolute;left:16px;bottom:11px;font:600 15px Orbitron,sans-serif;color:#ffe3cc;text-shadow:0 1px 3px #000}
.mn .big{position:relative;flex:1;min-height:0;border:3px solid #ffb066;background:#0b0807 center/cover}.mn .big div{position:absolute;left:0;right:0;bottom:0;padding:10px 18px 12px;background:#0e0806d0}.mn .big b{display:block;font-size:26px;color:#fff}.mn .big span{font-size:15px;line-height:1.35;color:#ead9cb;display:block}
.mn .ml{display:grid;grid-template-columns:1fr 1fr;gap:10px;overflow:auto;align-content:start;padding:3px 8px 3px 3px;scrollbar-color:#a8653a #1a100c}.mn .ml button{position:relative;height:118px;border:2px solid #7b6a5e;background:#0b0807 center/cover;text-align:left}.mn .ml button.on{border:4px solid #ffb066}.mn .ml button:hover{border-color:#ffd9a8}
.mn .ml b{position:absolute;left:0;right:0;bottom:0;padding:5px 8px;font-size:14px;color:#fff;background:linear-gradient(#0000,#000d 45%)}
.mn label.ck{display:flex;gap:12px;align-items:center;margin:-3px 0;font-size:16px;font-weight:600;cursor:pointer}.mn .ck input{width:24px;height:24px;accent-color:#ff9a4a;flex:none}
.mn label.vl{display:grid;grid-template-columns:250px 1fr 60px;gap:16px;align-items:center;font-size:18px;font-weight:600}.mn .vl input{width:100%;height:28px;accent-color:#ff9a4a}
.mn .pnt{margin:0;gap:12px;font-size:16px}.mn .pnt legend{font-weight:600;margin-bottom:9px;color:#ffeedd}.mn .pnt legend b{color:#ffeedd}.mn .pnt .sw{gap:9px}.mn .pnt .sw button,.mn .pnt .sw input{width:44px;height:44px}.mn .pnt .sw label{height:44px;min-width:80px;font-size:14px;background:#2a1c15;box-shadow:inset 0 0 0 1px #8a6a52}.mn .pnt .sw button.rs{font-size:14px;width:auto}
.mn .ld{position:absolute;inset:0;display:grid;place-items:center;background:#0c0705b8;font-size:40px;font-weight:800;color:#ffb066;letter-spacing:.08em}
body.in-menu header{display:none}body.in-menu #panel{display:none}body.in-menu #view,body.in-menu #overlays,body.in-menu #pages,body.in-menu #load{top:0!important;left:0!important}
@media (prefers-reduced-motion:no-preference){.mn[data-at=main] .mn-bg::after{content:"";position:absolute;left:52%;top:58%;width:9%;aspect-ratio:1;border-radius:50%;background:radial-gradient(#ff7a2a66,#ff5a1000 65%);animation:mnf 2.3s infinite alternate ease-in-out}@keyframes mnf{0%{opacity:.35}40%{opacity:.9}60%{opacity:.55}100%{opacity:1}}}
`;
const EMB = {
  a: '<circle cx="50" cy="50" r="44" fill="none" stroke="#dfe9f6" stroke-width="8"/><path d="M24 72V46a26 26 0 0 1 52 0v26H63V46a13 13 0 0 0-26 0v26z" fill="#dfe9f6"/><circle cx="50" cy="50" r="8" fill="#5fd0ff"/>',
  v: '<path d="M48 97C4 78 3 50 7 6c12 36 24 50 34 54l7 13z" fill="#ff5a48"/><path d="M52 97c44-19 45-47 41-91-12 36-24 50-34 54l-7 13z" fill="#ff5a48"/><path d="M50 12l10 16-10 19-10-19z" fill="#ffc861"/>'};
// api: {cfg, FACTIONS, DIFFICULTY, MODES, CAPS, UNIT_CAP, STYLES, GFX, MAPS, SIZES, KINDS, METALS, sideOf(map, size), perks(f), paintBox(el), snd, set(k, v), volume(k, v), start({...})}
export function menu(el, api) {
  if (!document.getElementById('mn-css')) { const s = document.createElement('style'); s.id = 'mn-css'; s.textContent = CSS; document.head.appendChild(s); }
  const {cfg} = api; let at = 'main', sand = false, kind = 'all', scroll = 0; el.classList.add('mn');
  const btn = (k, v, t, on, o = '') => `<button class="pl-opt c ${on ? 'on' : ''}" data-k="${k}" data-v="${esc(v)}" aria-pressed="${!!on}" ${o}><span>${t}</span></button>`, pan = (x, y, w, h, t, body) => `<section class="p" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px" aria-label="${t}"><div class="in"><h2>${t}</h2>${body}</div></section>`;
  const head = t => `<div class="hd"></div><img src="${P('small.webp')}" alt="Strategic Destruction" style="position:absolute;left:84px;top:36px;width:328px;height:72px"><h1 style="position:absolute;left:560px;top:49px;font-size:36px">${t}</h1><button class="b" data-go="main" style="position:absolute;left:1610px;top:36px;width:236px;height:72px"><span>Back</span></button>`;
  const SHOWN = {main() {
    const B = [['setup', 'Single player', 1], ['net', 'Multiplayer<small>Coming later</small>', 0, 1], ['sandbox', 'Sandbox'], ['look', 'Maps and units'], ['settings', 'Settings'], ['exit', DESK ? 'Exit' : document.fullscreenElement ? 'Leave full screen' : 'Full screen']];
    return `<h1 style="position:absolute;left:59px;top:120px;width:1799px;height:394px"><img src="${P('title.webp')}" alt="Strategic Destruction" style="width:100%;height:100%;display:block"></h1>` + B.map(([g, t, hot, off], i) => `<button class="b ${hot ? 'hot' : ''}" data-go="${g}" ${off ? 'disabled' : ''} style="position:absolute;left:${66 + (i % 2) * 436}px;top:${770 + (i >> 1) * 88}px;width:420px;height:78px;font-size:25px"><span>${t}</span></button>`).join('');
  }, setup() {
    const m = api.MAPS.find(x => x.id === cfg.map) || api.MAPS[0], D = api.DIFFICULTY[cfg.difficulty], I = api.perks(cfg.faction), kindOf = x => x.kind || (x.metal === 'everywhere' ? 'metal' : 'coast'), pic = x => `background-image:url(${P('maps/' + x.id + '.jpg')})`;
    return head(sand ? 'Sandbox' : 'Single player') +
      pan(30, 140, 620, 470, 'Faction', `<div class="fc">${Object.entries(api.FACTIONS).map(([k, f]) => `<button class="pl-opt ${cfg.faction === k ? 'on' : ''}" data-k="faction" data-v="${k}" aria-pressed="${cfg.faction === k}" style="background:${k === 'a' ? 'linear-gradient(160deg,#2b5fae,#101e38)' : 'linear-gradient(160deg,#8a1a12,#1b0d0c)'}"><svg width="70" height="70" viewBox="0 0 100 100" aria-hidden="true">${EMB[k]}</svg><img src="${P(k + '_cmd.webp')}" alt=""><b>${f.name}</b><i>${cfg.faction === k ? 'Your side' : 'Choose'}</i></button>`).join('')}</div><p title="${esc((I?.perks || []).map(p => p.name + ': ' + p.text).join('\n'))}">${esc(I?.summary || '')}</p>`) +
      pan(30, 622, 620, 428, 'Colours', '<div data-paint></div>') +
      pan(664, 140, 1226, 520, 'Map', `<div style="display:grid;grid-template-columns:1fr 470px;gap:20px;flex:1;min-height:0"><div style="display:flex;flex-direction:column;gap:12px;min-height:0"><div class="big" style="${pic(m)}"><div><b>${esc(m.name)}</b><span>${esc(m.biome || '')} · ${esc(api.METALS[m.metal] || m.metal)}. ${esc(m.blurb || '')}</span></div></div>
        <div class="row" style="grid-template-columns:repeat(${Object.keys(api.SIZES).length},1fr);flex:none;height:62px">${Object.entries(api.SIZES).map(([k, q]) => btn('mapSize', k, `${esc(q.label)}<small>${api.sideOf(m, k)} m</small>`, cfg.mapSize === k)).join('')}</div></div>
        <div style="display:flex;flex-direction:column;gap:10px;min-height:0;margin-top:-44px"><div class="row" style="grid-template-columns:.7fr .9fr .9fr 1.1fr 1fr;gap:5px;flex:none;height:44px">${Object.entries(api.KINDS).map(([k, t]) => `<button class="c ${kind === k ? 'on' : ''}" data-mk="${k}" aria-pressed="${kind === k}" style="font-size:14px"><span>${k === 'sea' ? 'Sea' : k === 'metal' ? 'Metal' : t}</span></button>`).join('')}</div>
        <div class="ml">${api.MAPS.filter(x => kind === 'all' || (kind === 'sea' && x.seaWar) || kindOf(x) === kind).map(x => `<button class="pl-opt ${cfg.map === x.id ? 'on' : ''}" data-k="map" data-v="${esc(x.id)}" aria-pressed="${cfg.map === x.id}" style="${pic(x)}"><b>${esc(x.name)}</b></button>`).join('')}</div></div></div>`) +
      pan(664, 672, 600, 272, 'AI difficulty', `<div class="row" style="grid-template-columns:repeat(3,1fr)">${Object.entries(api.DIFFICULTY).map(([k, d]) => btn('difficulty', k, d.label, cfg.difficulty === k)).join('')}</div><p>${esc(D.info)}.${sand ? ' The enemy sleeps until you wake it.' : ''}</p>`) +
      pan(1278, 672, 612, 378, 'Unit limit and goal', `<div class="row" style="grid-template-columns:repeat(5,1fr);flex:none;height:94px;gap:8px 10px">${api.CAPS.map(n => btn('unitCap', n, n, cfg.unitCap === n)).join('')}</div><div class="row" style="grid-template-columns:1fr 1fr;flex:none;height:46px">${Object.keys(api.MODES).map(k => btn('mode', k, k === 'commander' ? 'Commander kill' : 'Last base standing', cfg.mode === k, 'style="font-size:16px"')).join('')}</div>
        <label class="ck"><input type="checkbox" data-c="friendlyFire" ${cfg.friendlyFire ? 'checked' : ''}>Friendly fire</label><label class="ck"><input type="checkbox" data-c="reveal" ${cfg.reveal ? 'checked' : ''}>Show the whole map</label><label class="ck"><input type="checkbox" data-c="autoplay" ${cfg.autoplay ? 'checked' : ''}>Watch: an AI plays your side too</label>`) +
      `<button class="g ${sand ? 'pl-sand' : 'pl-start'}" style="position:absolute;left:664px;top:950px;width:600px;height:100px"><span>${sand ? 'Start sandbox' : 'Start battle'}</span></button>`;
  }, settings() {
    return head('Settings') +
      pan(30, 140, 920, 330, 'Graphics', `<div class="row" style="grid-template-columns:repeat(${Object.keys(api.GFX).length},1fr);flex:none;height:66px">${Object.entries(api.GFX).map(([k, q]) => btn('gfx', k, q[0], cfg.gfx === k)).join('')}</div><p>Lower settings give a softer picture and more frames per second. In big battles the game also saves work by itself.</p>`) +
      pan(970, 140, 920, 330, 'Interface style', `<div class="row" style="grid-template-columns:repeat(${api.STYLES.length},1fr);flex:none;height:66px">${api.STYLES.map(s => btn('hud', s.id, esc(s.name), cfg.hud === s.id)).join('')}</div><p>${esc((api.STYLES.find(s => s.id === cfg.hud) || {}).blurb || '')}</p>`) +
      pan(30, 490, 1860, 420, 'Sound', [['master', 'Overall'], ['effects', 'Battle'], ['units', 'Units and engines'], ['interface', 'Interface'], ['ambience', 'Surroundings']].map(([k, n]) => { const v = api.volume(k); return `<label class="vl">${n}<input type="range" min="0" max="1" step=".05" data-vol="${k}" value="${v}"><span>${Math.round(v * 100)}%</span></label>`; }).join(''));
  }};
  const fit = () => { const w = el.clientWidth || 1, h = el.clientHeight || 1, k = Math.max(.42, Math.min(w / 1920, h / 1080)), st = el.querySelector('.mn-st'); if (st) { st.style.left = Math.max(0, (w - 1920 * k) / 2) + 'px'; st.style.top = Math.max(0, (h - 1080 * k) / 2) + 'px'; st.style.transform = `scale(${k})`; } };
  function draw() {
    const a = document.activeElement, key = el.contains(a) && a.dataset ? ['k', 'v', 'mk', 'c'].filter(q => a.dataset[q] !== undefined).map(q => `[data-${q}="${CSS_esc(a.dataset[q])}"]`).join('') : ''; scroll = el.querySelector('.ml')?.scrollTop ?? scroll;
    el.dataset.at = at; el.innerHTML = `<div class="mn-bg"></div><div class="mn-st" role="dialog" aria-label="${at === 'main' ? 'Main menu' : at === 'settings' ? 'Settings' : 'Match setup'}">${SHOWN[at]()}</div>`; fit(); const q = el.querySelector('.ml'); if (q) { q.scrollTop = scroll; if (!scroll) q.querySelector('.on')?.scrollIntoView({block: 'nearest'}); }
    const p = el.querySelector('[data-paint]'); if (p) api.paintBox(p); if (key) el.querySelector(key)?.focus({preventScroll: true});
  }
  const CSS_esc = s => String(s).replace(/["\\]/g, '\\$&');
  const go = (n, s = false) => { at = n; sand = s; scroll = 0; draw(); };
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const g = b.dataset.go;
    if (g === 'setup') go('setup'); else if (g === 'sandbox') go('setup', true); else if (g === 'settings' || g === 'main') go(g); else if (g === 'look') location.hash = 'units';
    else if (g === 'exit') { if (DESK) window.close(); else { const p = document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.(); p?.catch?.(() => {}); } }
    else if (b.dataset.mk) { kind = b.dataset.mk; scroll = 0; draw(); } else if (b.dataset.k) { api.set(b.dataset.k, b.dataset.k === 'unitCap' ? +b.dataset.v : b.dataset.v); draw(); }
    else if (b.matches('.pl-start')) api.start(false); else if (b.matches('.pl-sand')) api.start(true);
  });
  el.addEventListener('change', e => { const c = e.target.dataset.c; if (c) api.set(c, e.target.checked); });
  el.addEventListener('input', e => { const k = e.target.dataset.vol; if (k) { api.volume(k, +e.target.value); e.target.nextElementSibling.textContent = Math.round(e.target.value * 100) + '%'; } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !el.hidden && at !== 'main' && el.offsetParent) go('main'); }); document.addEventListener('fullscreenchange', () => { if (at === 'main' && !el.hidden) draw(); });
  new ResizeObserver(fit).observe(el);
  return {draw, go, fit, progress(k) { const q = el.querySelector('.ld'); if (q) q.textContent = `Preparing units and buildings… ${Math.round(k * 100)}%`; }, loading() { el.insertAdjacentHTML('beforeend', '<div class="ld" role="status">Loading map…</div>'); for (const b of el.querySelectorAll('button')) b.disabled = true; }, fail(t) { draw(); el.insertAdjacentHTML('beforeend', `<div class="ld" role="alert" style="font-size:22px;letter-spacing:0">${esc(t)}</div>`); setTimeout(() => el.querySelector('.ld')?.remove(), 5000); }};
}
