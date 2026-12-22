// Weapon and battle sounds, all synthesized (Web Audio, no sound files). Owned by the combat agent.
// Short sounds are "baked" once into small sample banks by a tiny offline DSP kit (layered transients,
// bodies, tails, ground and terrain reflections), then played with random pitch/volume per round,
// distance attenuation (gain, air absorption, more reverb), stereo pan and a shared outdoor reverb.
// Long or continuous sounds (beams, whistles, jets, motors) are synthesized live.
//
// Every method takes an optional last argument `o`: {p: Vector3 (world position, uses setEar), d: distance,
// v: volume, delay: seconds}. Without it a sound plays close and centred (old behaviour).

const TAU = Math.PI * 2;
export function rng(seed) { let s = (seed >>> 0) || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

// ---------- offline DSP kit ----------
const lpv = sr => { let y = 0; return (x, fc) => { const w = TAU * fc / sr; return (y += w / (1 + w) * (x - y)); }; };
const hpv = sr => { const l = lpv(sr); return (x, fc) => x - l(x, fc); };
function bpf(sr, q) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, lf = -1, b0 = 0, a1 = 0, a2 = 0;
  return (x, f) => {
    if (f !== lf) { lf = f; const w = TAU * Math.min(f, sr * .45) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al; b0 = al / a0; a1 = -2 * Math.cos(w) / a0; a2 = (1 - al) / a0; }
    const y = b0 * x - b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y;
  };
}
const ex = (t, tau) => Math.exp(-t / tau), at = (t, a) => (t < a ? t / a : 1);
function layer(sr, dur, fn) {
  const n = Math.max(1, Math.ceil(sr * dur)), a = new Float32Array(n); let pk = 1e-9;
  for (let i = 0; i < n; i++) { const v = fn(i / sr, i); a[i] = v; const m = v < 0 ? -v : v; if (m > pk) pk = m; }
  const tp = Math.max(1, Math.min(n * .25, sr * .03)); // taper the end so a cut layer never clicks
  for (let i = 0; i < n; i++) a[i] = a[i] / pk * (i > n - tp ? (n - i) / tp : 1); return a;
}
function mix(out, a, g, off = 0) { off = Math.round(off); const n = Math.min(a.length, out.length - off); for (let i = Math.max(0, -off); i < n; i++) out[i + off] += a[i] * g; }
function echoes(out, sr, taps) {
  const src = out.slice();
  for (const [d, g, fc] of taps) { const f = lpv(sr), off = Math.round(d * sr); for (let i = off; i < out.length; i++) out[i] += f(src[i - off], fc) * g; }
}
function finish(out, sr, drive = 1.5) {
  const h = hpv(sr); let pk = 1e-9;
  for (let i = 0; i < out.length; i++) { out[i] = h(out[i], 28); const m = Math.abs(out[i]); if (m > pk) pk = m; }
  const k = Math.tanh(drive), n = out.length, fo = Math.min(n, Math.round(sr * .04));
  for (let i = 0; i < n; i++) { let v = Math.tanh(out[i] / pk * drive) / k; if (i > n - fo) v *= (n - i) / fo; out[i] = v * .95; }
  return out;
}
const ring = (fs, tau) => t => { let s = 0; for (let k = 0; k < fs.length; k++) s += Math.sin(TAU * fs[k] * t) / (k + 1) * ex(t, tau * (1 - k * .12)); return s; };

// gunshot family: supersonic crack (N-wave), muzzle blast, body thump, action clank, tail, ground/terrain reflections
function gun(sr, R, o) {
  const N = () => R() * 2 - 1, out = new Float32Array(Math.ceil(sr * o.len));
  const ct = o.ct * (.85 + .3 * R()), h1 = hpv(sr);
  mix(out, layer(sr, .014, t => (t < ct ? (1 - 2 * t / ct) * .8 : 0) + h1(N(), 3000) * ex(t, .0018 + ct)), o.crack);
  const l1 = lpv(sr), l2 = lpv(sr), bt = o.blast * (.85 + .3 * R());
  mix(out, layer(sr, bt * 8, t => { const fc = 450 + 7500 * ex(t, bt * .6); return l2(l1(N(), fc), fc) * at(t, .0004) * ex(t, bt); }), o.blastG ?? .9);
  const f0 = o.f * (.9 + .2 * R()); let ph = 0;
  mix(out, layer(sr, o.body * 6, t => { ph += TAU * f0 * (.5 + .5 * ex(t, o.body * .8)) / sr; return Math.sin(ph) * at(t, .0015) * ex(t, o.body); }), o.thump ?? .6);
  const l3 = lpv(sr);
  mix(out, layer(sr, o.body * 9, t => l3(N(), 260) * at(t, .002) * ex(t, o.body * 1.7)), o.rumble ?? .45);
  if (o.mech) {
    const fs = [2300, 3650, 5200].map(f => f * (.85 + .3 * R())), b = bpf(sr, 3), rg = ring(fs, .012);
    mix(out, layer(sr, .07, t => rg(t) + b(N(), 4200) * ex(t, .004) * 2), o.mech, sr * (.006 + .012 * R()));
  }
  if (o.clank) { const fs = [610, 1130, 1720, 2650].map(f => f * (.9 + .2 * R())), rg = ring(fs, .09), b = bpf(sr, 2); mix(out, layer(sr, .4, t => rg(t) + b(N(), 1500) * ex(t, .01) * 3), o.clankG ?? .05, sr * o.clank); }
  const l4 = lpv(sr), l5 = lpv(sr);
  mix(out, layer(sr, o.len, t => l5(l4(N(), 250 + 900 * ex(t, o.len * .5)), 900) * at(t, .012) * ex(t, o.tail)), o.tailG ?? .12, sr * .004);
  echoes(out, sr, o.echo ?? [[.0065, .35, 3500], [.075 + .03 * R(), .16, 1600], [.17 + .05 * R(), .08, 900]]);
  return finish(out, sr, o.drive ?? 1.6);
}
const GUNS = {
  mg: {len: .5, ct: .0008, crack: .75, blast: .016, f: 150, body: .03, tail: .11, mech: .1},
  mini: {len: .34, ct: .0006, crack: .6, blast: .011, f: 185, body: .02, tail: .07, mech: .05, tailG: .08},
  hmg: {len: .7, ct: .0012, crack: .9, blast: .024, f: 110, body: .045, tail: .16, mech: .12, thump: .75},
  sniper: {len: 1.7, ct: .0022, crack: 1, blast: .03, f: 95, body: .06, tail: .5, tailG: .2, mech: .08,
    echo: [[.006, .3, 3000], [.3, .22, 1400], [.62, .12, 900], [1.0, .06, 600]]},
  flakgun: {len: 1.1, ct: .0015, crack: .8, blast: .04, f: 105, body: .07, tail: .3, tailG: .18, thump: .8, mech: .1,
    echo: [[.007, .35, 2600], [.22, .2, 1100], [.5, .1, 700]], drive: 1.9},
  cannon: {len: 2.4, ct: .002, crack: .7, blast: .09, f: 70, body: .16, tail: .55, tailG: .25, thump: 1, rumble: .7, clank: .55,
    echo: [[.008, .35, 2500], [.33, .25, 900], [.8, .14, 600], [1.4, .07, 400]], drive: 2.2},
  arty: {len: 4.2, ct: .003, crack: .6, blast: .15, f: 52, body: .3, tail: 1.1, tailG: .32, thump: 1, rumble: .9, clank: 1.1, clankG: .035,
    echo: [[.01, .4, 2000], [.45, .3, 700], [1.0, .2, 500], [1.7, .12, 350], [2.6, .06, 250]], drive: 2.4}
};

// explosions, k: 0 small, 1 medium, 2 large, 3 huge, 4 strategic
function blast(sr, R, k) {
  const N = () => R() * 2 - 1, len = 1.5 + k * 1.1 + (k > 3 ? 3.5 : 0), out = new Float32Array(Math.ceil(sr * len));
  const h = hpv(sr);
  mix(out, layer(sr, .04, t => h(N(), 2500) * ex(t, .004 + k * .0015)), .5);
  const l1 = lpv(sr), l2 = lpv(sr), bt = .07 + k * .08;
  mix(out, layer(sr, bt * 7, t => { const fc = 150 + 4500 * ex(t, bt * .5) / (1 + k * .4); return l2(l1(N(), fc), fc) * at(t, .001) * ex(t, bt); }), 1);
  let ph = 0; const f0 = (75 - k * 9) * (.9 + .2 * R()), bt2 = .14 + k * .12;
  mix(out, layer(sr, bt2 * 6, t => { ph += TAU * f0 * (.4 + .6 * ex(t, bt2 * .7)) / sr; return Math.sin(ph) * at(t, .003) * ex(t, bt2); }), .9);
  const l3 = lpv(sr), l4 = lpv(sr), l5 = lpv(sr), rt = .5 + k * .55 + (k > 3 ? 1.6 : 0);
  mix(out, layer(sr, len, t => { const am = .55 + Math.min(1.2, Math.abs(l5(N(), 3)) * 30); return l4(l3(N(), 160 + 40 * k), 140) * am * at(t, .06 + k * .05) * ex(t, rt); }), .5 + .08 * k);
  const b = bpf(sr, 1.2), dens = 700 + 300 * k, ctau = .3 + .3 * k;
  mix(out, layer(sr, len, t => b(R() < dens * ex(t, ctau) / sr ? N() * (.3 + R()) * ex(t, ctau * 1.4) : 0, 1800 + 900 * R())), .2);
  const h2 = hpv(sr);
  mix(out, layer(sr, len, t => h2(N(), 3000) * at(t, .15 + k * .1) * ex(t, .5 + k * .4)), .05);
  if (k >= 4) { // strategic: a long swelling roar
    const l6 = lpv(sr), l7 = lpv(sr), l8 = lpv(sr);
    mix(out, layer(sr, len, t => { const am = .5 + Math.min(1.4, Math.abs(l8(N(), 2)) * 40); return l7(l6(N(), 420), 300) * am * at(t, 1.2) * ex(Math.max(0, t - 1.2), 2.6); }), .8, sr * .15);
  }
  echoes(out, sr, [[.2 + .12 * k, .22, 900], [.55 + .25 * k, .14, 600], [1.1 + .4 * k, .07, 400]]);
  return finish(out, sr, 2 + k * .3);
}
function launch(sr, R, o) { // rocket motor: ignition pop, crackling roar moving away, hiss
  const N = () => R() * 2 - 1, out = new Float32Array(Math.ceil(sr * o.len));
  const l1 = lpv(sr); let ph = 0;
  mix(out, layer(sr, .25, t => l1(N(), 900) * ex(t, .02) + Math.sin(ph += TAU * (60 + 70 * ex(t, .03)) / sr) * ex(t, .05) * .6), .7);
  const b = bpf(sr, .8), l2 = lpv(sr), am = lpv(sr);
  mix(out, layer(sr, o.len, t => { const a = .4 + Math.min(1.5, Math.abs(am(N(), 45)) * 9); return l2(b(N(), o.f * (.7 + .3 * ex(t, o.len * .4))), 4500 * ex(t, o.len * .5) + 700) * a * at(t, .03) * ex(t, o.tau); }), 1, sr * .01);
  const h = hpv(sr);
  mix(out, layer(sr, o.len, t => h(N(), 2500) * at(t, .02) * ex(t, o.tau * .6)), .25);
  echoes(out, sr, [[.18, .18, 1200], [.45, .1, 700]]);
  return finish(out, sr, 1.7);
}
function flakBurst(sr, R) {
  const N = () => R() * 2 - 1, out = new Float32Array(Math.ceil(sr * 1.5)), h = hpv(sr), l1 = lpv(sr), l2 = lpv(sr), l3 = lpv(sr);
  mix(out, layer(sr, .03, t => h(N(), 3500) * ex(t, .003)), 1);
  mix(out, layer(sr, .4, t => { const fc = 300 + 1500 * ex(t, .03); return l2(l1(N(), fc), fc) * at(t, .0008) * ex(t, .06); }), .9);
  let ph = 0; mix(out, layer(sr, .3, t => Math.sin(ph += TAU * (70 + 80 * ex(t, .04)) / sr) * ex(t, .06)), .5);
  mix(out, layer(sr, 1.4, t => l3(N(), 1400) * at(t, .02) * ex(t, .35)), .14);
  echoes(out, sr, [[.2, .22, 1200], [.5, .12, 700], [.9, .06, 500]]);
  return finish(out, sr, 2);
}
function bubbles(out, sr, R, n, t0, t1, g) {
  for (let i = 0; i < n; i++) {
    const f0 = 250 + R() * 1100, d = .012 + R() * .03, s = t0 + (t1 - t0) * R() ** 1.5; let ph = 0;
    mix(out, layer(sr, d * 5, t => Math.sin(ph += TAU * f0 * (1 + 2.5 * t / d * .2) / sr) * ex(t, d)), g * (.3 + R() * .7), sr * s);
  }
}
function torpLaunch(sr, R) {
  const N = () => R() * 2 - 1, out = new Float32Array(Math.ceil(sr * 1.3)), l1 = lpv(sr), b = bpf(sr, 1);
  let ph = 0; mix(out, layer(sr, .4, t => l1(N(), 220) * ex(t, .05) * 3 + Math.sin(ph += TAU * 62 / sr) * ex(t, .08)), 1);
  mix(out, layer(sr, .6, t => b(N(), 1100) * at(t, .01) * ex(t, .14)), .35);
  bubbles(out, sr, R, 38, .04, 1.1, .3);
  return finish(out, sr, 1.5);
}
function uwBlast(sr, R) { // muffled underwater detonation then the water column rushing up and falling
  const N = () => R() * 2 - 1, out = new Float32Array(Math.ceil(sr * 3.8)), l1 = lpv(sr), l2 = lpv(sr), l3 = lpv(sr), l4 = lpv(sr);
  mix(out, layer(sr, 1.2, t => l2(l1(N(), 160), 160) * at(t, .004) * ex(t, .25)), 1);
  let ph = 0; mix(out, layer(sr, 1.6, t => Math.sin(ph += TAU * (48 * (.45 + .55 * ex(t, .4))) / sr) * at(t, .006) * ex(t, .5)), 1);
  mix(out, layer(sr, .1, t => l3(N(), 650) * ex(t, .012)), .4);
  const b = bpf(sr, .7); mix(out, layer(sr, 3.2, t => b(l4(N(), 2400), 900) * at(t, .4) * ex(t, .9)), .45, sr * .3);
  const g = bpf(sr, 2); mix(out, layer(sr, 2.6, t => g(R() < 260 * at(t, .3) * ex(t, .8) / sr ? N() : 0, 2600 + 2000 * R())), .3, sr * .8);
  echoes(out, sr, [[.35, .18, 500], [.8, .1, 350]]);
  return finish(out, sr, 1.9);
}
function splashSnd(sr, R) {
  const N = () => R() * 2 - 1, out = new Float32Array(Math.ceil(sr * 2.2)), b = bpf(sr, .6), l1 = lpv(sr);
  mix(out, layer(sr, .3, t => l1(N(), 500) * ex(t, .05)), .5);
  mix(out, layer(sr, 2, t => b(N(), 600 + 2200 * ex(t, .4)) * at(t, .01) * ex(t, .45)), 1);
  const g = bpf(sr, 2.5); mix(out, layer(sr, 2, t => g(R() < 500 * at(t, .25) * ex(t, .6) / sr ? N() : 0, 2500 + 4000 * R())), .45, sr * .2);
  return finish(out, sr, 1.4);
}
function mortarPop(sr, R) {
  const N = () => R() * 2 - 1, out = new Float32Array(Math.ceil(sr * 1.2)), l1 = lpv(sr), b = bpf(sr, 6), l2 = lpv(sr);
  let ph = 0; mix(out, layer(sr, .2, t => Math.sin(ph += TAU * (90 + 120 * ex(t, .02)) / sr) * at(t, .001) * ex(t, .035)), 1);
  mix(out, layer(sr, .3, t => l1(N(), 800) * ex(t, .04)), .7);
  mix(out, layer(sr, .4, t => b(N(), 340) * ex(t, .08)), .35);
  mix(out, layer(sr, 1.1, t => l2(N(), 500) * at(t, .02) * ex(t, .3)), .12);
  echoes(out, sr, [[.25, .18, 900], [.6, .1, 600]]);
  return finish(out, sr, 1.6);
}
function railSnd(sr, R) {
  const N = () => R() * 2 - 1, out = new Float32Array(Math.ceil(sr * 1.8)), ch = .2;
  let p1 = 0; mix(out, layer(sr, ch, t => { const f = 300 * Math.pow(9, t / ch); p1 += TAU * f / sr; return (Math.sin(p1) + .3 * Math.sin(2 * p1)) * (t / ch) ** 2; }), .22);
  const h = hpv(sr); mix(out, layer(sr, .02, t => (t < .0025 ? 1 - 2 * t / .0025 : 0) + h(N(), 2500) * ex(t, .005)), 1, sr * ch);
  const fs = [1130, 1870, 2730, 4210, 6020].map(f => f * (.95 + .1 * R())), rg = ring(fs, .35);
  mix(out, layer(sr, 1.2, t => rg(t)), .22, sr * ch);
  let p2 = 0; mix(out, layer(sr, .5, t => Math.sin(p2 += TAU * 85 / sr) * ex(t, .09)), .6, sr * ch);
  const l = lpv(sr); let p3 = 0; mix(out, layer(sr, .6, t => l(Math.sign(Math.sin(p3 += TAU * 120 / sr)), 2500) * ex(t, .13)), .12, sr * ch);
  echoes(out, sr, [[.3, .2, 1500], [.7, .1, 900]]);
  return finish(out, sr, 1.5);
}
function plasmaSnd(sr, R) {
  const N = () => R() * 2 - 1, out = new Float32Array(Math.ceil(sr * 1)), h = hpv(sr), l = lpv(sr);
  let pc = 0, pm = 0;
  mix(out, layer(sr, .7, t => { const fc = 70 + 260 * ex(t, .12); pm += TAU * fc * 1.5 / sr; pc += TAU * fc / sr + 2.5 * ex(t, .1) * Math.sin(pm) * .05; return Math.sin(pc) * at(t, .003) * ex(t, .16); }), 1);
  mix(out, layer(sr, .8, t => h(N(), 3000) * (.6 + .4 * Math.sin(TAU * 60 * t)) * at(t, .005) * ex(t, .18)), .3);
  mix(out, layer(sr, .3, t => l(N(), 600) * ex(t, .05)), .4);
  return finish(out, sr, 1.6);
}
function plasmaHit(sr, R) {
  const N = () => R() * 2 - 1, out = new Float32Array(Math.ceil(sr * 1.6)), l = lpv(sr), h = hpv(sr);
  let p = 0; mix(out, layer(sr, .25, t => Math.sin(p += TAU * (200 + 1100 * ex(t, .03)) / sr) * ex(t, .07)), .6);
  mix(out, layer(sr, .6, t => l(N(), 300 + 2500 * ex(t, .05)) * ex(t, .12)), 1);
  mix(out, layer(sr, 1.4, t => h(N(), 4000) * (R() < .3 ? 1.6 : .4) * at(t, .02) * ex(t, .35)), .22);
  let q = 0; mix(out, layer(sr, .8, t => Math.sin(q += TAU * (55 + 30 * ex(t, .1)) / sr) * ex(t, .2)), .7);
  echoes(out, sr, [[.2, .2, 1000], [.5, .1, 600]]);
  return finish(out, sr, 1.8);
}
function zapSnd(sr, R) { // shield impact: resonant "bwomm", metallic ping, electric crackle
  const N = () => R() * 2 - 1, out = new Float32Array(Math.ceil(sr * 1.1)), b = bpf(sr, 3), h = hpv(sr);
  const rg = ring([1500, 2350, 3720].map(f => f * (.92 + .16 * R())), .18); mix(out, layer(sr, .8, rg), .35);
  mix(out, layer(sr, .35, t => b(R() < 1800 * ex(t, .08) / sr ? N() : 0, 3200)), .5);
  mix(out, layer(sr, .05, t => h(N(), 2000) * ex(t, .006)), .5);
  let p = 0; mix(out, layer(sr, 1, t => Math.sin(p += TAU * (120 + 70 * ex(t, .15)) / sr) * (1 + .3 * Math.sin(TAU * 9 * t)) * at(t, .01) * ex(t, .25)), .7);
  return finish(out, sr, 1.4);
}
function ricoSnd(sr, R) {
  const N = () => R() * 2 - 1, out = new Float32Array(Math.ceil(sr * .7)), h = hpv(sr), f0 = 2600 + R() * 1400, f1 = f0 * (.45 + .2 * R());
  mix(out, layer(sr, .02, t => h(N(), 2500) * ex(t, .002)), .8);
  let p = 0; mix(out, layer(sr, .6, t => Math.sin(p += TAU * (f1 + (f0 - f1) * ex(t, .12)) * (1 + .01 * Math.sin(TAU * 31 * t)) / sr) * at(t, .004) * ex(t, .13)), .55, sr * .004);
  const rg = ring([3100, 4700, 6900].map(f => f * (.9 + .2 * R())), .03); mix(out, layer(sr, .15, rg), .3);
  return finish(out, sr, 1.3);
}
function clangSnd(sr, R) { // heavy round hitting armour
  const N = () => R() * 2 - 1, out = new Float32Array(Math.ceil(sr * 1.2)), l = lpv(sr);
  const rg = ring([420, 760, 1210, 1830, 2770].map(f => f * (.9 + .2 * R())), .2); mix(out, layer(sr, 1, rg), .5);
  mix(out, layer(sr, .3, t => l(N(), 1500) * ex(t, .03)), 1);
  let p = 0; mix(out, layer(sr, .4, t => Math.sin(p += TAU * 90 / sr) * ex(t, .06)), .5);
  echoes(out, sr, [[.15, .2, 1200], [.4, .1, 700]]);
  return finish(out, sr, 1.8);
}
function collapseSnd(sr, R) { // building coming down: groaning steel, crunches, clanks, rubble roar
  const N = () => R() * 2 - 1, len = 4.5, out = new Float32Array(Math.ceil(sr * len)), l1 = lpv(sr), l2 = lpv(sr);
  let ph = 0; mix(out, layer(sr, 3, t => { ph += TAU * (55 + 18 * Math.sin(TAU * .7 * t) + 6 * Math.sin(TAU * 3.1 * t)) / sr; const s = (ph / TAU % 1) * 2 - 1; return l1(s, 500) * at(t, .5) * ex(t, 1.2); }), .35);
  for (let i = 0; i < 14; i++) { const l = lpv(sr), d = .04 + R() * .12, fc = 300 + R() * 900; mix(out, layer(sr, d * 6, t => l(N(), fc) * ex(t, d)), .4 + R() * .6, sr * R() * 3); }
  for (let i = 0; i < 7; i++) { const rg = ring([300 + R() * 600, 900 + R() * 900, 2000 + R() * 1500], .12 + R() * .2); mix(out, layer(sr, .8, rg), .1 + R() * .15, sr * (.2 + R() * 3)); }
  const am = lpv(sr); mix(out, layer(sr, len, t => l2(N(), 180) * (.5 + Math.min(1, Math.abs(am(N(), 4)) * 25)) * at(t, .3) * ex(t, 1.6)), .7);
  echoes(out, sr, [[.4, .2, 600], [1, .1, 400]]);
  return finish(out, sr, 1.8);
}
function siloSnd(sr, R) { // cold-launch pop, then a long thunderous motor roar climbing away
  const N = () => R() * 2 - 1, len = 7, out = new Float32Array(Math.ceil(sr * len)), l1 = lpv(sr), l2 = lpv(sr), l3 = lpv(sr), am = lpv(sr);
  let ph = 0; mix(out, layer(sr, .8, t => l1(N(), 300) * ex(t, .08) * 2 + Math.sin(ph += TAU * (40 + 50 * ex(t, .05)) / sr) * ex(t, .2)), .8);
  mix(out, layer(sr, len - .5, t => { const a = .45 + Math.min(1.4, Math.abs(am(N(), 25)) * 14); const fc = 250 + 1500 * ex(Math.max(0, t - 1.5), 2.2); return l3(l2(N(), fc), fc) * a * at(t, .5) * ex(Math.max(0, t - 1.8), 1.9); }), 1, sr * .45);
  const h = hpv(sr); mix(out, layer(sr, len - .5, t => h(N(), 2000) * at(t, .4) * ex(t, 1.2)), .12, sr * .45);
  echoes(out, sr, [[.6, .25, 500], [1.4, .15, 350], [2.4, .08, 250]]);
  return finish(out, sr, 2);
}
// sample-bank specs: [generator, variants, sample rate (0 = native)]
export const BANK = {
  mg: [(sr, R) => gun(sr, R, GUNS.mg), 6, 0], mini: [(sr, R) => gun(sr, R, GUNS.mini), 6, 0], hmg: [(sr, R) => gun(sr, R, GUNS.hmg), 5, 0],
  sniper: [(sr, R) => gun(sr, R, GUNS.sniper), 3, 0], flakgun: [(sr, R) => gun(sr, R, GUNS.flakgun), 4, 0],
  cannon: [(sr, R) => gun(sr, R, GUNS.cannon), 4, 0], arty: [(sr, R) => gun(sr, R, GUNS.arty), 3, 32000],
  ex0: [(sr, R) => blast(sr, R, 0), 4, 32000], ex1: [(sr, R) => blast(sr, R, 1), 3, 32000], ex2: [(sr, R) => blast(sr, R, 2), 3, 32000],
  ex3: [(sr, R) => blast(sr, R, 3), 2, 32000], nuke: [(sr, R) => blast(sr, R, 4), 1, 32000],
  launch: [(sr, R) => launch(sr, R, {len: 1.8, f: 900, tau: .6}), 3, 0], rocket: [(sr, R) => launch(sr, R, {len: .8, f: 1300, tau: .22}), 4, 0],
  flak: [flakBurst, 4, 0], torp: [torpLaunch, 2, 32000], uw: [uwBlast, 2, 32000], splash: [splashSnd, 3, 32000], mortar: [mortarPop, 3, 0],
  rail: [railSnd, 3, 0], plasma: [plasmaSnd, 3, 0], plasmahit: [plasmaHit, 3, 0], zap: [zapSnd, 3, 0], rico: [ricoSnd, 5, 0], clang: [clangSnd, 3, 0],
  collapse: [collapseSnd, 2, 32000], silo: [siloSnd, 1, 32000]
};
export function bakeSamples(key, sr, variant) { const [fn, , r] = BANK[key]; const s = r || sr; return {sr: s, data: fn(s, rng(variant * 7919 + key.length * 104729 + key.charCodeAt(0)))}; }

function impulse(c, dur = 2.6) { // outdoor reverb: sparse early reflections then a darkening diffuse tail
  const sr = c.sampleRate, n = Math.ceil(sr * dur), b = c.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch), R = rng(11 + ch * 31), l = lpv(sr);
    for (let i = 0; i < n; i++) { const t = i / sr, fc = 6000 * ex(t, .5) + 300; d[i] = l(R() * 2 - 1, fc) * at(t, .02) * ex(t, .62) * 1.6; }
    for (const [tt, g] of [[.017, .6], [.031, .45], [.052, .35], [.083, .3], [.12, .22], [.19, .15], [.27, .1]]) { const i = Math.round((tt + (R() - .5) * .006) * sr); d[i] += g * (R() < .5 ? -1 : 1); }
  }
  return b;
}

export class Snd {
  constructor() { this.on = true; this.ctx = null; this.vol = .55; this.voices = 0; this.banks = {}; this.ear = null; this.earR = null; this.sos = false; this.last = {}; }
  init(ctx) {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!ctx && !C) return;
    try {
      const c = this.ctx = ctx || new C();
      this.master = c.createGain(); this.master.gain.value = this.vol;
      const comp = c.createDynamicsCompressor(); Object.assign(comp, {}); comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 5; comp.attack.value = .002; comp.release.value = .3;
      const lim = c.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .1;
      this.master.connect(comp).connect(lim).connect(c.destination);
      this.dry = c.createGain(); this.dry.connect(this.master);
      this.verb = c.createConvolver(); this.verb.buffer = impulse(c); const vg = c.createGain(); vg.gain.value = .55; this.verb.connect(vg).connect(this.master);
      const n = c.sampleRate * 2; this.noise = c.createBuffer(1, n, c.sampleRate);
      const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      // bake the common banks a little at a time so the first shots do not stutter
      const warm = ['mg', 'cannon', 'ex1', 'ex0', 'flak', 'launch', 'rocket', 'mini', 'ex2', 'arty', 'splash', 'rico', 'hmg', 'sniper', 'rail', 'plasma', 'plasmahit', 'zap', 'mortar', 'flakgun', 'torp', 'uw', 'clang', 'ex3', 'collapse', 'silo', 'nuke'];
      const step = () => { while (warm.length && (this.banks[warm[0]]?.length ?? 0) >= BANK[warm[0]][1]) warm.shift(); if (!warm.length || !this.ctx) return; this.bank(warm[0]); setTimeout(step, 45); };
      setTimeout(step, 30);
    } catch (e) { console.warn('sound off:', e); this.ctx = null; }
  }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  setEar(p, right) { this.ear = p && p.clone ? p.clone() : p; this.earR = right && right.clone ? right.clone() : right; }
  // sample bank for a key; bakes one more variant per call until all are there (`all` bakes the rest at once)
  bank(key, all = false) {
    const out = this.banks[key] || (this.banks[key] = []), nv = BANK[key][1];
    while (out.length < nv) {
      const {sr, data} = bakeSamples(key, this.ctx.sampleRate, out.length), b = this.ctx.createBuffer(1, data.length, sr);
      b.copyToChannel(data, 0); out.push(b); if (!all) break;
    }
    return out;
  }
  // output chain for one voice: gain -> (air absorption) -> (pan) -> dry + reverb send. Returns {head, t}.
  bus(o = {}, send = .25) {
    const c = this.ctx; let g = o.v ?? 1, d = o.d, pan = 0;
    if (o.p && this.ear) {
      const dx = o.p.x - this.ear.x, dy = o.p.y - this.ear.y, dz = o.p.z - this.ear.z; if (d == null) d = Math.hypot(dx, dy, dz);
      if (this.earR) pan = Math.max(-1, Math.min(1, (dx * this.earR.x + dy * this.earR.y + dz * this.earR.z) / Math.max(1, d) * .75));
    }
    let wet = send, t = c.currentTime + (o.delay || 0);
    const head = c.createGain(); let node = head;
    if (d != null) {
      g *= 1 / (1 + Math.max(0, d - 30) / 140); wet += d / 520; if (this.sos) t += d / 343;
      const lp = 22000 / (1 + d / 110);
      if (lp < 15000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = .5; node.connect(f); node = f; }
    }
    head.gain.value = g;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; node.connect(p); node = p; }
    node.connect(this.dry);
    if (wet > 0) { const s = c.createGain(); s.gain.value = Math.min(.9, wet); node.connect(s); s.connect(this.verb); }
    return {head, t};
  }
  live() { return this.on && this.ctx && this.ctx.state !== 'closed'; }
  play(key, o = {}) {
    if (!this.live()) return;
    if (this.voices > (o.pri ? 96 : 64)) return;
    const now = this.ctx.currentTime + (o.delay || 0), gap = o.gap ?? .012;
    if (this.last[key] && Math.abs(now - this.last[key]) < gap) return; this.last[key] = now;
    const bufs = this.banks[key]?.length ? this.banks[key] : this.bank(key), b = bufs[Math.floor(Math.random() * bufs.length)], c = this.ctx;
    const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * (o.jit ?? .05));
    const {head, t} = this.bus(o, o.send ?? .25), g = c.createGain(); g.gain.value = (1 + (Math.random() * 2 - 1) * (o.vj ?? .12)) * (o.gain ?? 1);
    s.connect(g); g.connect(head); s.start(t); this.voices++; s.onended = () => { this.voices--; };
  }
  // live noise / tone helpers (o routes them through bus())
  nz(dur, f0, f1, q, vol, type = 'lowpass', delay = 0, o) {
    if (!this.live()) return; const c = this.ctx, {head, t: t0} = this.bus({...o, delay: (o?.delay || 0) + delay}, o?.send ?? .2), t = t0;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(f).connect(g).connect(head); s.start(t, Math.random()); s.stop(t + dur + .05);
  }
  tone(dur, f0, f1, vol, type = 'sine', delay = 0, o) {
    if (!this.live()) return; const c = this.ctx, {head, t} = this.bus({...o, delay: (o?.delay || 0) + delay}, o?.send ?? .2);
    const osc = c.createOscillator(); osc.type = type; osc.frequency.setValueAtTime(f0, t); osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    osc.connect(g).connect(head); osc.start(t); osc.stop(t + dur + .05);
  }
  // ---------- original API (kept) ----------
  boom(sc = 1, o) { this.play(sc < .8 ? 'ex0' : sc < 1.6 ? 'ex1' : sc < 2.7 ? 'ex2' : 'ex3', {send: .3, rate: 1.08 - Math.min(.2, sc * .04), pri: sc > 1.5, gap: .03, ...o}); }
  shot(o) { this.play('mg', {send: .3, ...o}); }
  cannon(o) { this.play('cannon', {send: .35, pri: true, ...o}); }
  arty(o) { this.play('arty', {send: .45, pri: true, jit: .03, ...o}); }
  whoosh(d = 1, o) {
    if (!this.live()) return; const c = this.ctx, {head, t} = this.bus(o, .25);
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.3;
    f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(2600, t + d * .55); f.frequency.exponentialRampToValueAtTime(700, t + d);
    const g = c.createGain(); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.24, t + d * .4); g.gain.exponentialRampToValueAtTime(.001, t + d);
    s.connect(f).connect(g).connect(head); s.start(t, Math.random()); s.stop(t + d + .05);
  }
  whistle(d = 1, o) { // falling shell / bomb: descending tone with a little wobble and wind noise, getting louder
    if (!this.live()) return; const c = this.ctx, {head, t} = this.bus(o, .2), f0 = (o?.f ?? 1700) * (1 + (Math.random() - .5) * .1);
    const osc = c.createOscillator(); osc.frequency.setValueAtTime(f0, t); osc.frequency.exponentialRampToValueAtTime(f0 * .28, t + d);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 6.5; lg.gain.value = f0 * .012; lfo.connect(lg).connect(osc.frequency);
    const g = c.createGain(); g.gain.setValueAtTime(.008, t); g.gain.exponentialRampToValueAtTime(.075, t + d * .92); g.gain.linearRampToValueAtTime(0, t + d);
    osc.connect(g).connect(head); osc.start(t); lfo.start(t); osc.stop(t + d + .05); lfo.stop(t + d + .05);
    this.nz(d, 3000, 1200, 1.5, .03, 'bandpass', 0, o);
  }
  splash(sc = 1, o) { this.play('splash', {send: .25, v: Math.min(1.4, .6 + sc * .3), rate: 1.15 - Math.min(.3, sc * .07), gap: .04, ...o}); }
  flak(o) { this.play('flak', {send: .4, gap: .03, ...o}); }
  jet(d = 3, o) { // fly-by with doppler: rising then falling roar plus a turbine whine
    if (!this.live()) return; const c = this.ctx, {head, t} = this.bus(o, .25);
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .9;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(1600, t + d * .45); f.frequency.exponentialRampToValueAtTime(380, t + d);
    const g = c.createGain(); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.32, t + d * .45); g.gain.exponentialRampToValueAtTime(.001, t + d);
    s.connect(f).connect(g).connect(head); s.start(t, Math.random()); s.stop(t + d + .05);
    const osc = c.createOscillator(); osc.type = 'sawtooth'; osc.frequency.setValueAtTime(2300, t); osc.frequency.setValueAtTime(2300, t + d * .4); osc.frequency.exponentialRampToValueAtTime(1250, t + d * .6);
    const lf = c.createBiquadFilter(); lf.type = 'lowpass'; lf.frequency.value = 2600;
    const g2 = c.createGain(); g2.gain.setValueAtTime(.001, t); g2.gain.exponentialRampToValueAtTime(.025, t + d * .45); g2.gain.exponentialRampToValueAtTime(.001, t + d);
    osc.connect(lf).connect(g2).connect(head); osc.start(t); osc.stop(t + d + .05);
  }
  // ---------- new ----------
  explosion(size = 1, o) { this.boom(size, o); }
  mg(o) { this.shot(o); }
  // a machine-gun burst scheduled at audio precision: n rounds at `rate` per second, tiny timing/pitch drift
  mgBurst(n = 12, rate = 11, o = {}) {
    const cal = o.cal || 'mg'; let t = o.delay || 0;
    for (let i = 0; i < n; i++) { this.play(cal, {send: .3, ...o, delay: t, gap: 0, pri: i === 0, jit: .045}); t += 1 / rate * (1 + (Math.random() - .5) * .1); }
  }
  hmg(o) { this.play('hmg', {send: .3, ...o}); }
  motor(dur = 1.5, o) { // rotary barrel spin-up, run, spin-down
    if (!this.live()) return; const c = this.ctx, {head, t} = this.bus(o, .15);
    const osc = c.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(30, t); osc.frequency.exponentialRampToValueAtTime(170, t + .3); osc.frequency.setValueAtTime(170, t + dur); osc.frequency.exponentialRampToValueAtTime(35, t + dur + .6);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.2;
    const g = c.createGain(); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.07, t + .25); g.gain.setValueAtTime(.07, t + dur); g.gain.exponentialRampToValueAtTime(.001, t + dur + .6);
    osc.connect(f).connect(g).connect(head); osc.start(t); osc.stop(t + dur + .7);
  }
  chaingun(dur = 1.5, o = {}) {
    this.motor(dur, o); const rate = o.rate || 26, n = Math.floor(dur * rate);
    for (let i = 0; i < n; i++) this.play(o.cal || 'mini', {send: .28, ...o, delay: (o.delay || 0) + .22 + i / rate, gap: 0, jit: .035, vj: .08, pri: i === 0});
  }
  minigun(dur, o) { this.chaingun(dur, o); }
  sniper(o) { this.play('sniper', {send: .45, pri: true, ...o}); }
  flakGun(o) { this.play('flakgun', {send: .35, gap: .03, ...o}); }
  missile(o) { this.play('launch', {send: .35, gap: .05, ...o}); }
  missileLaunch(o) { this.missile(o); }
  rocket(o) { this.play('rocket', {send: .3, gap: .02, jit: .1, ...o}); }
  mortar(o) { this.play('mortar', {send: .35, ...o}); }
  torpedoLaunch(o) { this.play('torp', {send: .2, pri: true, ...o}); }
  uwBoom(sc = 1, o) { this.play('uw', {send: .25, pri: true, v: Math.min(1.4, .7 + sc * .2), rate: 1.1 - Math.min(.25, sc * .06), ...o}); }
  depthCharge(o) { this.mortar({rate: .85, ...o}); }
  rail(o) { this.play('rail', {send: .4, pri: true, ...o}); }
  plasma(o) { this.play('plasma', {send: .3, jit: .08, ...o}); }
  plasmaHit(o) { this.play('plasmahit', {send: .35, ...o}); }
  zap(o) { this.play('zap', {send: .35, gap: .03, ...o}); }
  shieldHit(o) { this.zap(o); }
  ricochet(o) { this.play('rico', {send: .3, jit: .12, gap: .05, ...o}); }
  clang(o) { this.play('clang', {send: .3, gap: .04, ...o}); }
  armorHit(o) { this.clang(o); }
  collapse(o) { this.play('collapse', {send: .45, pri: true, ...o}); }
  siloLaunch(o) { this.play('silo', {send: .5, pri: true, jit: 0, ...o}); }
  nuke(o) { this.play('nuke', {send: .7, pri: true, jit: 0, vj: 0, ...o}); }
  laser(dur = 1.5, o) { // sustained beam: detuned buzz through a fluttering filter, shimmer, zap attack
    if (!this.live()) return; const c = this.ctx, {head, t} = this.bus(o, .25), e = t + dur;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1900; f.Q.value = 4;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 23; lg.gain.value = 700; lfo.connect(lg).connect(f.frequency);
    const g = c.createGain(); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.1, t + .03); g.gain.setValueAtTime(.1, e); g.gain.exponentialRampToValueAtTime(.001, e + .12);
    f.connect(g).connect(head);
    const oscs = [['sawtooth', 110], ['sawtooth', 165.4], ['square', 440.7]].map(([ty, fr]) => { const s = c.createOscillator(); s.type = ty; s.frequency.value = fr; s.connect(f); return s; });
    const sh = c.createOscillator(); sh.frequency.value = 1760; const sg = c.createGain(); sg.gain.value = .025; const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 7; vg.gain.value = 18;
    vib.connect(vg).connect(sh.frequency); sh.connect(sg).connect(g);
    for (const s of [...oscs, sh, vib, lfo]) { s.start(t); s.stop(e + .15); }
    this.tone(.09, 3200, 300, .12, 'sine', 0, o);
  }
  // ---------- round 3 ----------
  rumble(dur = 8, vol = .5, o) { // very low rolling thunder that swells and dies away
    if (!this.live()) return; const c = this.ctx, {head, t} = this.bus(o, .3), s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = .45;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(190, t); f.frequency.exponentialRampToValueAtTime(60, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(1.2, dur * .15)); g.gain.exponentialRampToValueAtTime(vol * .45, t + dur * .5); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    const lf = c.createOscillator(), lg = c.createGain(); lf.frequency.value = .9; lg.gain.value = 26; lf.connect(lg).connect(f.frequency); s.connect(f).connect(g).connect(head); s.start(t, Math.random()); s.stop(t + dur + .05); lf.start(t); lf.stop(t + dur + .05);
  }
  gatling(dur = 1.4, o = {}) { this.motor(dur + .25, o); const rate = 24, n = Math.floor(dur * rate); for (let i = 0; i < n; i++) this.play('mini', {send: .3, v: 1.1, ...o, rate: .82, delay: (o.delay || 0) + .28 + i / rate, gap: 0, jit: .03, vj: .08, pri: i === 0}); }
  interceptor(o) { this.play('launch', {send: .4, rate: 1.45, pri: true, gap: .04, ...o}); this.tone(.35, 700, 2600, .05, 'sine', 0, o); }
  interceptHit(o) { this.play('flak', {send: .5, rate: .7, pri: true, v: 1.3, ...o}); this.play('ex2', {send: .6, pri: true, rate: 1.15, ...o}); }
  mine(o = {}) { if (o.water) this.uwBoom(1.8, {...o, rate: 1.2}); else this.play('ex1', {send: .35, pri: true, rate: 1.1, ...o}); this.play('clang', {send: .3, rate: .7, v: .6, ...o}); }
  railArty(o) { this.play('rail', {send: .5, pri: true, rate: .68, v: 1.2, ...o}); this.play('arty', {send: .5, pri: true, rate: 1.35, v: .7, ...o}); }
  continental(o) { this.play('arty', {send: .6, pri: true, rate: .62, v: 1.5, jit: 0, ...o}); this.play('ex3', {send: .6, pri: true, rate: .7, ...o}); this.rumble(4, .3, o); }
  alarm(dur = 4, o) { // two-tone warning horn
    if (!this.live()) return; const c = this.ctx, {head, t} = this.bus(o, .4), a = c.createOscillator(), b = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); a.type = 'sawtooth'; b.type = 'square'; f.type = 'lowpass'; f.frequency.value = 1500;
    for (let k = 0; k < dur; k += .9) for (const [d, fr] of [[0, 392], [.45, 311]]) { a.frequency.setValueAtTime(fr, t + k + d); b.frequency.setValueAtTime(fr * .5, t + k + d); }
    g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.07, t + .1); g.gain.setValueAtTime(.07, t + dur - .2); g.gain.exponentialRampToValueAtTime(.001, t + dur); a.connect(f); b.connect(f); f.connect(g).connect(head); for (const s of [a, b]) { s.start(t); s.stop(t + dur + .05); }
  }
  doomsdayLaunch(o) { this.play('silo', {send: .6, pri: true, jit: 0, rate: .72, v: 1.5, ...o}); this.rumble(8, .45, o); }
  doomsdayImpact(o) { this.play('nuke', {send: .8, pri: true, jit: 0, vj: 0, rate: .7, v: 1.7, ...o}); this.play('nuke', {send: .8, pri: true, jit: 0, rate: .5, v: 1.1, gap: 0, ...o, delay: 1.6}); this.rumble(20, .7, o); this.rumble(9, .45, {...o, delay: 7}); }
  nano(dur = .6, o) { // soft construction shimmer, at most a few at a time
    if (!this.live()) return; const now = this.ctx.currentTime; if (now - (this.last.nano || -9) < .22) return; this.last.nano = now; this.nz(dur, 2600, 4200, 5, .035, 'bandpass', 0, o); this.tone(dur, 620 + Math.random() * 160, 900, .012, 'triangle', 0, o); this.tone(dur * .7, 1240, 1500, .007, 'sine', dur * .2, o);
  }
  shieldUp(o) { this.tone(.9, 90, 420, .14, 'sine', 0, o); this.tone(.9, 180, 850, .05, 'triangle', 0, o); this.nz(.8, 400, 3000, 2, .06, 'bandpass', 0, o); }
  shieldDown(o) { this.play('zap', {send: .5, rate: .55, pri: true, v: 1.3, ...o}); this.tone(.8, 420, 60, .16, 'sawtooth', 0, o); }
}
