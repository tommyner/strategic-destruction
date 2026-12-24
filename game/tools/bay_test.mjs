// MOVE: every factory, tier and side builds its largest unit inside and lets it out; also with close neighbours, front closed, cancelled, destroyed.
// node tools/simtest.mjs --script tools/bay_test.mjs
const {D, make} = T, STEP = T.S.STEP; let fail = 0, n = 0, worst = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL', m); } };
const open = map => { const s = make(map, 7, {mode: 'annihilation'}); s.checkWin = () => {}; for (const e of s.list) s.kill(e, true); s.list = []; const ec = s.economy.bind(s); s.economy = dt => { for (const t of s.teams) { t.m = 9e5; t.e = 9e6; } ec(dt); }; return s; };
const run = (s, sec, f) => { for (let i = 0; i < sec / STEP; i++) { s.step(STEP); s.events = []; if (f?.()) return s.t; } };
const put = (s, id, x, z, yaw = 0) => { const b = s.spawn(0, id, x, z, 1); s.markBuilding(b, -1); b.yaw = yaw; s.markBuilding(b, 1); s.level(b); return b; };
const FAM = {bot_lab: 'greenvale', tank_factory: 'greenvale', airfield: 'greenvale', sub_yard: 'twin_shores', naval_platform: 'twin_shores', seaplane_base: 'twin_shores'}; const ONLY = process.env.FAMS?.split(','); if (ONLY) for (const k in FAM) if (!ONLY.includes(k)) delete FAM[k];
function site(s, id) { const c = s.w.starts[0], d = D.getDef(id, s.teams[0].faction); let r = null; if (d.placement !== 'water') r = s.findSpot(0, id, c.x, c.z, 600); if (!r) for (let j = 2; j < 14 && !r; j++) for (let i = 2; i < 14 && !r; i++) { const x = s.w.x0 + i / 16 * s.w.size, z = s.w.z0 + j / 16 * s.w.size; if (s.ground(x, z) < -6) r = s.findSpot(0, id, x, z, 120); } return r; }
const clean = s => { for (const e of s.list) s.kill(e, true); s.list = []; };
for (const f of ['a', 'v']) for (const [fam, map] of Object.entries(FAM)) {
  const s = open(map); s.teams[0].faction = f; for (const t of [1, 2, 3, 4]) { if (!T.E.DEFS[`${fam}_t${t}`]) continue;
    const id = `${fam}_t${t}`, d = D.getDef(id, f), units = [...new Set(d.produces)].sort((a, b) => D.getDef(b, f).size - D.getDef(a, f).size).slice(0, 2), r = site(s, id); if (!r) { ok(false, `${f} ${id}: no site`); continue; }
    for (const mode of ['free', 'neighbours', 'front', 'cancel', 'destroy']) {
      clean(s); const b = put(s, id, r.x, r.z, r.yaw || 0); s.step(STEP); if (d.placement === 'land' && (mode === 'neighbours' || mode === 'front')) { const w = b.def.footprint[0], fw = s.fwd(b); for (const [a, c] of mode === 'front' ? [[0, 1], [1, 0]] : [[1, 0], [-1, 0], [0, -1]]) { const nb = 'solar_tracker', nd = D.getDef(nb, f).footprint, q = w / 2 + nd[0] / 2; for (let k = -w / 2 + nd[0] / 2; k < w / 2; k += nd[0]) s.spawn(0, nb, b.x + fw[1] * a * q + fw[0] * c * q + (c ? fw[1] : fw[0]) * k, b.z - fw[0] * a * q + fw[1] * c * q + (c ? -fw[0] : fw[1]) * k, 1); } } else if (mode === 'front') continue;
      b.rally = null; for (const u of units) {
        const name = `${f} ${id} ${mode} ${u}`; b.queue = [u, u]; run(s, 12, () => b.prod); const p = s.get(b.prod); if (!p) { ok(false, name + ': does not start'); continue; }
        const y = s.bayOf(b, p.def); ok(Math.hypot(p.x - y.x, p.z - y.z) < .1, name + ': starts in the bay'); p.built = .5; run(s, .5); ok(Math.hypot(p.x - y.x, p.z - y.z) < .1, name + ': stays in the bay');
        if (mode === 'cancel') { b.queue = []; s.scrapProd(b); run(s, .2); ok(!p.alive && !b.prod, name + ': cancelled'); b.queue = [u]; run(s, 3, () => b.prod); ok(!!b.prod, name + ': next starts after cancel'); s.scrapProd(b); continue; }
        p.built = .99999; let two = false, jump = 0, t0 = s.t; const out = run(s, 60, () => { jump = Math.max(jump, Math.hypot(p.x - p.px, p.z - p.pz) / STEP / p.def.speed); if (p.leave && b.prod) two = true; if (mode === 'destroy' && p.leave && Math.hypot(p.x - y.x, p.z - y.z) > 3 && b.alive) { b.def = {...b.def, deathBoom: 0, deathAoe: 0}; s.kill(b, true); } return p.built >= 1 && !p.leave; });
        ok(out, `${name}: leaves (at ${Math.hypot(p.x - b.x, p.z - b.z).toFixed(0)})`); if (out) worst = Math.max(worst, out - t0); ok(!two, name + ': bay empty before the next starts'); ok(jump < 1.9, `${name}: no jump (${jump.toFixed(1)}x)`); if (mode === 'destroy') { ok(p.alive, name + ': survives the factory'); break; }
        run(s, 8); ok(p.alive && !s.insideBuilding(p) && (p.def.air || s.nav.okAt(s.navLayer(p.def), p.x, p.z)), `${name}: stands free outside`); s.kill(p, true); b.queue = []; if (b.prod) s.scrapProd(b); run(s, .2);
      }
    }
  }
}
console.log(`${n - fail}/${n} bay checks passed, slowest exit ${worst.toFixed(1)} s`); process.exitCode = fail ? 1 : 0;
