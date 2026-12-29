// Sound synthesis kit for Strategic Destruction: pure functions that render every sample of the game (no Web Audio, no files), so the
// same code runs in the page, in snd_worker.js and in node for measurements. Owned by the sound designer.
// BANK lists all sounds; bakeSamples(key, sampleRate, variant) renders one. Playback and mixing live in fx_sound.js.

export const TAU = Math.PI * 2;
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

// gunshot family: supersonic crack (N-wave), muzzle blast, punch (audible on small speakers), body thump, action, tail,
// ground/terrain reflections. o.fac adds the faction voice: 'a' a heavy breech and recoil thud, 'v' an electric discharge.
function gun(sr, R, o) {
  const N = () => R() * 2 - 1, out = new Float32Array(Math.ceil(sr * o.len)), v = o.fac === 'v';
  const ct = o.ct * (.85 + .3 * R()) * (v ? .8 : 1.1), h1 = hpv(sr), sn = bpf(sr, 1.4), sf = (v ? 4200 : 2700) * (.9 + .2 * R());
  mix(out, layer(sr, .014, t => (t < ct ? (1 - 2 * t / ct) * .8 : 0) + h1(N(), 3000) * ex(t, .0012 + ct) * .7 + sn(N(), sf) * ex(t, .0025 + ct) * 1.6), o.crack);
  const l1 = lpv(sr), l2 = lpv(sr), bt = o.blast * (.85 + .3 * R()) * (v ? .8 : 1.1);
  mix(out, layer(sr, bt * 8, t => { const fc = 420 + 6500 * ex(t, bt * .45); return l2(l1(N(), fc), fc) * at(t, .0004) * ex(t, bt); }), (o.blastG ?? .9) * (v ? .75 : 1));
  const f0 = o.f * (.92 + .16 * R()) * (v ? 1.18 : .92); let ph = 0;
  mix(out, layer(sr, o.body * 6, t => { ph += TAU * f0 * (.5 + .5 * ex(t, o.body * .8)) / sr; return (Math.sin(ph) + .45 * Math.sin(2.02 * ph) * ex(t, o.body * .7)) * at(t, .0015) * ex(t, o.body); }), (o.thump ?? .6) * (v ? .95 : 1));
  const pb = bpf(sr, .9), pf = Math.max(170, f0 * 3.2);
  mix(out, layer(sr, o.body * 6, t => pb(N(), pf) * at(t, .001) * ex(t, o.body * .8)), o.punch ?? .5);
  const l3 = lpv(sr);
  mix(out, layer(sr, o.body * 9, t => l3(N(), v ? 420 : 230) * at(t, .002) * ex(t, o.body * (v ? 1.1 : 1.9))), o.rumble ?? .4);
  if (o.mech) {
    const fs = (v ? [2900, 4350, 5900] : [1500, 2350, 3600]).map(f => f * (.88 + .24 * R())), b = bpf(sr, 3), rg = ring(fs, v ? .008 : .014);
    mix(out, layer(sr, .07, t => rg(t) + b(N(), v ? 4200 : 2600) * ex(t, .004) * 2), o.mech, sr * (.006 + .012 * R()));
  }
  if (o.fac === 'a' && o.recoil) { // steel recoil: a low clunk right after the shot, breech ring a little later
    const fs = [184, 311, 498, 742].map(f => f * (.93 + .14 * R())), rg = ring(fs, .05 + o.body * .5), l = lpv(sr);
    mix(out, layer(sr, .2 + o.body * 3, t => rg(t) * at(t, .002) + l(N(), 600) * ex(t, .012) * 1.5), .8 * o.recoil, sr * (.022 + o.body * .15));
  }
  if (v && o.arc) { // capacitor discharge: falling FM chirp with a hard buzz
    let p1 = 0, p2 = 0; const fa = o.arcF * (.9 + .2 * R()), l = lpv(sr), tau = o.arcT ?? .05;
    mix(out, layer(sr, tau * 6, t => { const f = fa * (.22 + .78 * ex(t, tau * .7)); p2 += TAU * f * 1.41 / sr; p1 += TAU * f / sr; return l(Math.sin(p1 + 2.2 * ex(t, tau) * Math.sin(p2)) * (.7 + .3 * Math.sign(Math.sin(TAU * 118 * t))), 6500) * at(t, .0008) * ex(t, tau); }), 2.4 * o.arc);
  }
  if (o.clank) { const fs = (v ? [980, 1730, 2650, 3900] : [610, 1130, 1720, 2650]).map(f => f * (.9 + .2 * R())), rg = ring(fs, v ? .05 : .09), b = bpf(sr, 2); mix(out, layer(sr, .4, t => rg(t) + b(N(), 1500) * ex(t, .01) * 3), o.clankG ?? .05, sr * o.clank * (v ? .7 : 1)); }
  const l4 = lpv(sr), l5 = lpv(sr);
  mix(out, layer(sr, o.len, t => l5(l4(N(), 220 + 800 * ex(t, o.len * .35)), 800) * at(t, .012) * ex(t, o.tail)), o.tailG ?? .12, sr * .004);
  echoes(out, sr, o.echo ?? [[.0065, .35, 3500], [.075 + .03 * R(), .16, 1600], [.17 + .05 * R(), .08, 900]]);
  return finish(out, sr, o.drive ?? 1.6);
}
const ECHO_BIG = [[.01, .4, 2000], [.45, .3, 700], [1.0, .2, 500], [1.7, .12, 350], [2.6, .06, 250]], ECHO_MID = [[.008, .35, 2500], [.33, .22, 900], [.8, .12, 600], [1.4, .06, 400]];
const GUNS = {
  mini: {recoil: .35, len: .3, ct: .0006, crack: .6, blast: .009, f: 210, body: .016, tail: .06, mech: .06, tailG: .05, punch: .4, arc: .5, arcF: 3400, arcT: .02},
  mg: {recoil: .4, len: .45, ct: .0008, crack: .75, blast: .015, f: 160, body: .028, tail: .1, mech: .1, tailG: .08, punch: .55, arc: .5, arcF: 2900, arcT: .032},
  hmg: {len: .7, ct: .0012, crack: .85, blast: .024, f: 112, body: .045, tail: .16, mech: .12, thump: .75, punch: .7, recoil: .5, arc: .5, arcF: 2300, arcT: .045},
  sniper: {len: 1.7, ct: .0022, crack: 1, blast: .03, f: 95, body: .06, tail: .5, tailG: .2, mech: .08, recoil: .5, arc: .7, arcF: 3000, arcT: .06, echo: [[.006, .3, 3000], [.3, .22, 1400], [.62, .12, 900], [1.0, .06, 600]]},
  flakgun: {len: 1.0, ct: .0015, crack: .8, blast: .034, f: 118, body: .06, tail: .25, tailG: .14, thump: .8, punch: .7, mech: .1, recoil: .6, arc: .5, arcF: 1900, arcT: .06, echo: [[.007, .35, 2600], [.22, .18, 1100], [.5, .08, 700]], drive: 1.9},
  cannonS: {len: 1.4, ct: .0016, crack: .8, blast: .05, f: 105, body: .085, tail: .32, tailG: .16, thump: .9, punch: .8, rumble: .5, clank: .4, clankG: .04, recoil: .7, arc: .55, arcF: 1700, arcT: .085, echo: [[.007, .35, 2600], [.26, .2, 1000], [.6, .1, 650]], drive: 2},
  cannon: {len: 2.3, ct: .002, crack: .72, blast: .085, f: 78, body: .15, tail: .5, tailG: .22, thump: .85, punch: .95, rumble: .65, clank: .55, recoil: 1, arc: .6, arcF: 1300, arcT: .13, echo: ECHO_MID, drive: 2.3},
  cannonL: {len: 3.2, ct: .0026, crack: .62, blast: .13, f: 62, body: .22, tail: .85, tailG: .28, thump: .8, punch: 1.05, rumble: .8, clank: .75, recoil: 1.1, arc: .6, arcF: 900, arcT: .2, echo: ECHO_BIG, drive: 2.6},
  arty: {len: 3.8, ct: .003, crack: .6, blast: .14, f: 60, body: .26, tail: 1.0, tailG: .3, thump: .75, punch: 1.05, rumble: .85, clank: 1.1, clankG: .035, recoil: 1, arc: .5, arcF: 760, arcT: .22, echo: ECHO_BIG, drive: 2.5},
  artyL: {len: 5.5, ct: .004, crack: .55, blast: .24, f: 48, body: .42, tail: 1.7, tailG: .4, thump: .75, punch: 1.1, rumble: 1, clank: 1.6, clankG: .03, recoil: 1.2, arc: .5, arcF: 560, arcT: .34, echo: [[.012, .4, 1600], [.55, .32, 600], [1.25, .22, 420], [2.1, .14, 320], [3.2, .08, 240]], drive: 2.8}
};

// explosions, k: 0 small, 1 medium, 2 large, 3 huge, 4 strategic. Bigger = lower, longer, slower to bloom, more debris and roll.
function blast(sr, R, k) {
  const N = () => R() * 2 - 1, len = [1.3, 2.3, 3.6, 5.2, 9.5][k], out = new Float32Array(Math.ceil(sr * len));
  const h = hpv(sr), sn = bpf(sr, 1);
  mix(out, layer(sr, .05, t => h(N(), 2200) * ex(t, .003 + k * .0015) + sn(N(), 1500 - k * 180) * ex(t, .006 + k * .003) * 2), .6 - k * .04);
  const l1 = lpv(sr), l2 = lpv(sr), bt = .06 + k * .075;
  mix(out, layer(sr, bt * 7, t => { const fc = 190 + 4200 * ex(t, bt * .45) / (1 + k * .3); return l2(l1(N(), fc), fc) * at(t, .001 + k * .002) * ex(t, bt); }), 1);
  const cb = bpf(sr, .8), cl = lpv(sr), ct = .08 + k * .1; // crunch: driven mid band that carries on laptop speakers
  mix(out, layer(sr, ct * 6, t => Math.tanh(cb(N(), (520 - k * 70) * (.55 + .45 * ex(t, ct))) * 5) * (.7 + .6 * Math.abs(cl(N(), 30)) * 6) * at(t, .002 + k * .004) * ex(t, ct)), .5 + .05 * k);
  let ph = 0; const f0 = [104, 86, 70, 57, 46][k] * (.92 + .16 * R()), bt2 = .11 + k * .1;
  mix(out, layer(sr, bt2 * 6, t => { ph += TAU * f0 * (.45 + .55 * ex(t, bt2 * .7)) / sr; return (Math.sin(ph) + .4 * Math.sin(2 * ph) * ex(t, bt2 * .6)) * at(t, .003) * ex(t, bt2); }), .62);
  const l3 = lpv(sr), l4 = lpv(sr), l5 = lpv(sr), rt = [.32, .65, 1.15, 1.7, 3.2][k];
  mix(out, layer(sr, len, t => { const am = .55 + Math.min(1.2, Math.abs(l5(N(), 3)) * 30); return l4(l3(N(), 230 + 50 * k), 210) * am * at(t, .05 + k * .05) * ex(t, rt); }), .3 + .09 * k);
  const b = bpf(sr, 1.2), dens = 500 + 300 * k, ctau = .2 + .28 * k; // debris
  mix(out, layer(sr, len, t => b(R() < dens * ex(t, ctau) / sr ? N() * (.3 + R()) * ex(t, ctau * 1.4) : 0, 1500 + 900 * R())), .16);
  if (k >= 4) { const l6 = lpv(sr), l7 = lpv(sr), l8 = lpv(sr); // strategic: a long swelling roar
    mix(out, layer(sr, len, t => { const am = .5 + Math.min(1.4, Math.abs(l8(N(), 2)) * 40); return l7(l6(N(), 520), 380) * am * at(t, 1.2) * ex(Math.max(0, t - 1.2), 2.6); }), .8, sr * .15); }
  echoes(out, sr, [[.2 + .12 * k, .2, 900], [.55 + .25 * k, .12, 600], [1.1 + .4 * k, .06, 400]]);
  return finish(out, sr, 2 + k * .3);
}
function rollSnd(sr, R) { // distant thunder of a big gun rolling round the hills
  const N = () => R() * 2 - 1, len = 6, out = new Float32Array(Math.ceil(sr * len)); let t0 = 0;
  for (let i = 0; i < 9; i++) { const l = lpv(sr), m = lpv(sr), d = .12 + R() * .3, fc = 420 * Math.pow(.86, i) + 90; mix(out, layer(sr, d * 7, t => m(l(N(), fc), fc * 1.6) * at(t, .02 + .012 * i) * ex(t, d)), Math.pow(.8, i) * (.6 + .4 * R()), sr * t0); t0 += .12 + R() * .5; }
  return finish(out, sr, 1.6);
}
function launch(sr, R, o) { // rocket motor: ignition pop, crackling roar moving away, hiss
  const N = () => R() * 2 - 1, out = new Float32Array(Math.ceil(sr * o.len));
  const l1 = lpv(sr); let ph = 0;
  mix(out, layer(sr, .25, t => l1(N(), 900) * ex(t, .02) + Math.sin(ph += TAU * (60 + 70 * ex(t, .03)) / sr) * ex(t, .05) * .6), .7);
  const b = bpf(sr, .8), l2 = lpv(sr), am = lpv(sr);
  mix(out, layer(sr, o.len, t => { const a = .4 + Math.min(1.5, Math.abs(am(N(), 45)) * 9); return l2(b(N(), o.f * (.7 + .3 * ex(t, o.len * .4))), 4500 * ex(t, o.len * .5) + 700) * a * at(t, .03) * ex(t, o.tau); }), 1, sr * .01);
  const h = hpv(sr);
  mix(out, layer(sr, o.len, t => h(N(), 2500) * at(t, .02) * ex(t, o.tau * .35)), .14);
  if (o.fac === 'v') { let p = 0; const f1 = 480 + 120 * R(); mix(out, layer(sr, Math.min(.7, o.len), t => { p += TAU * f1 * (1 + 2.6 * (1 - ex(t, .16))) / sr; return Math.sin(p + 1.4 * Math.sin(p * 2.01)) * at(t, .01) * ex(t, .17); }), .3); } // ion ignition: rising whine
  if (o.fac === 'a') { const rg = ring([150, 262, 431].map(f => f * (.95 + .1 * R())), .09); mix(out, layer(sr, .5, rg), .3); } // rail clunk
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
  mix(out, layer(sr, 1.2, t => l2(l1(N(), 330), 330) * at(t, .004) * ex(t, .22)), 1);
  let ph = 0; mix(out, layer(sr, 1.6, t => Math.sin(ph += TAU * (64 * (.5 + .5 * ex(t, .4))) / sr) * at(t, .006) * ex(t, .34)), .42);
  mix(out, layer(sr, .8, t => l3(N(), 650) * at(t, .002) * ex(t, .09)), .8);
  const kb = bpf(sr, 1); mix(out, layer(sr, 1.2, t => Math.tanh(kb(N(), 170 + 120 * ex(t, .1)) * 5) * at(t, .004) * ex(t, .2)), .7);
  const b = bpf(sr, .7); mix(out, layer(sr, 3.2, t => b(l4(N(), 2400), 900) * at(t, .4) * ex(t, .7)), .2, sr * .3);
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
function railCharge(sr, R) { let p = 0; const out = new Float32Array(Math.ceil(sr * .36)); mix(out, layer(sr, .36, t => { const k = t / .36; p += TAU * 260 * Math.pow(9, k) * (.98 + .04 * R()) / sr; return (Math.sin(p) + .3 * Math.sin(2 * p)) * k * k; }), 1); return finish(out, sr, 1.1); }
function railSnd(sr, R, fac, big = 0) { // crack at sample 0, rail resonance, capacitor buzz
  const N = () => R() * 2 - 1, v = fac === 'v', len = 1.8 + big * 2.2, out = new Float32Array(Math.ceil(sr * len)), h = hpv(sr), z = big ? .62 : 1;
  mix(out, layer(sr, .02, t => (t < .0025 ? 1 - 2 * t / .0025 : 0) + h(N(), 2500) * ex(t, .004)), 1);
  const fs = (v ? [1490, 2380, 3710, 5230] : [760, 1240, 1910, 2830]).map(f => f * z * (.95 + .1 * R())), rg = ring(fs, v ? .22 : .34);
  mix(out, layer(sr, 1.2, t => rg(t)), .22);
  let p2 = 0; mix(out, layer(sr, .7, t => { p2 += TAU * (v ? 125 : 92) * z * (.6 + .4 * ex(t, .08)) / sr; return (Math.sin(p2) + .5 * Math.sin(2 * p2)) * ex(t, .09 / z); }), .7);
  const pb = bpf(sr, .8); mix(out, layer(sr, .5, t => pb(N(), 420 * z) * ex(t, .06 / z)), .6);
  const l = lpv(sr); let p3 = 0; mix(out, layer(sr, .6, t => l(Math.sign(Math.sin(p3 += TAU * (v ? 236 : 118) * z / sr)), 2500) * ex(t, v ? .1 : .14)), v ? .24 : .14);
  if (big) { const a = lpv(sr), b = lpv(sr); mix(out, layer(sr, len, t => b(a(N(), 300), 260) * at(t, .03) * ex(t, 1)), .5); }
  echoes(out, sr, [[.3, .2, 1500], [.7, .1, 900]]);
  return finish(out, sr, 1.7 + big * .5);
}
function plasmaSnd(sr, R, fac, big = 0) {
  const N = () => R() * 2 - 1, v = fac === 'v', z = big ? .55 : 1, out = new Float32Array(Math.ceil(sr * (1 + big * 1.4))), h = bpf(sr, 1.2), l = lpv(sr), w = lpv(sr); let pc = 0, pm = 0;
  mix(out, layer(sr, .7 + big * .8, t => { const fc = z * (v ? 150 + 620 * ex(t, .07) : 82 + 250 * ex(t, .13)); pm += TAU * fc * (v ? 2.76 : 1.5) / sr; pc += TAU * fc / sr; return Math.sin(pc + (v ? 1.7 : .9) * ex(t, .1) * Math.sin(pm)) * at(t, .003) * ex(t, (v ? .11 : .17) / z); }), 1);
  mix(out, layer(sr, .8, t => h(N(), v ? 3400 : 2100) * (.6 + .4 * Math.sin(TAU * (v ? 97 : 46) * t)) * at(t, .004) * ex(t, .09 / z)), .3);
  mix(out, layer(sr, .3 + big * .5, t => l(N(), 700 * z) * ex(t, .05 / z)), .55);
  if (big) mix(out, layer(sr, 2.2, t => w(N(), 240) * at(t, .04) * ex(t, .6)), .5);
  return finish(out, sr, 1.6 + big * .5);
}
function plasmaHit(sr, R) {
  const N = () => R() * 2 - 1, out = new Float32Array(Math.ceil(sr * 1.6)), l = lpv(sr), h = hpv(sr);
  let p = 0; mix(out, layer(sr, .25, t => Math.sin(p += TAU * (200 + 1100 * ex(t, .03)) / sr) * ex(t, .07)), .6);
  mix(out, layer(sr, .6, t => l(N(), 300 + 2500 * ex(t, .05)) * ex(t, .12)), 1);
  mix(out, layer(sr, 1.4, t => h(N(), 3200) * (R() < .3 ? 1.6 : .4) * at(t, .01) * ex(t, .16)), .16);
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
  mix(out, layer(sr, len - .5, t => { const a = .45 + Math.min(1.4, Math.abs(am(N(), 25)) * 14); const fc = 250 + 1500 * ex(Math.max(0, t - 1.5), 2.2); return l3(l2(N(), fc), fc) * a * at(t, .3) * ex(Math.max(0, t - 1.8), 1.9); }), 1, sr * .06);
  const h = hpv(sr); mix(out, layer(sr, len - .5, t => h(N(), 2000) * at(t, .25) * ex(t, 1.1)), .1, sr * .06);
  echoes(out, sr, [[.6, .25, 500], [1.4, .15, 350], [2.4, .08, 250]]);
  return finish(out, sr, 2);
}

// ---------- interface, voices, loops and ambience ----------
// small synth note: timbre 'horn' (Aegis: soft FM brass), 'wire' (Vex: bright ring-modulated), 'glass' (interface), 'sine'
function note(out, sr, t0, f, dur, g, tim = 'glass', f1 = f, a = .006) {
  let p = 0, q = 0; const l = lpv(sr), tau = dur * .45, hold = tim === 'horn' ? dur * .35 : 0;
  mix(out, layer(sr, dur * 1.6, t => {
    const fr = f1 === f ? f : f * Math.pow(f1 / f, Math.min(1, t / dur)), e = at(t, a) * ex(Math.max(0, t - hold), tau); p += TAU * fr / sr;
    if (tim === 'horn') { q += TAU * fr * .5 / sr; return l(Math.sin(p + (1.7 * ex(t, dur * .5) + .3) * Math.sin(p) + .35 * Math.sin(q)), 2600) * e; }
    if (tim === 'wire') { q += TAU * fr * 2.41 / sr; return l(Math.sin(p + 1.9 * ex(t, dur * .3) * Math.sin(q)) * (.8 + .2 * Math.sign(Math.sin(p * .5))), 5600) * e; }
    if (tim === 'pipe') return (Math.sin(p) + .42 * Math.sin(3 * p) * ex(t, dur * .6) + .2 * Math.sin(5 * p) * ex(t, dur * .25)) * e; // hollow, odd harmonics
    if (tim === 'reed') return l(((p / TAU) % 1) * 2 - 1 + .5 * Math.sin(p), 500 + fr * 2.2 * ex(t, dur)) * e;
    if (tim === 'buzz') return l(Math.tanh(2.5 * Math.sin(p) + 1.2 * Math.sin(1.007 * p * 2)), 4200) * (.75 + .25 * Math.sin(TAU * 62 * t)) * e;
    if (tim === 'chime') { q += TAU * fr * 3.53 / sr; return Math.sin(p + 1.5 * ex(t, dur * .25) * Math.sin(q)) * e; }
    if (tim === 'glass') return (Math.sin(p) + .28 * Math.sin(2 * p) * ex(t, dur * .3) + .12 * Math.sin(3.01 * p) * ex(t, dur * .15)) * e;
    return Math.sin(p) * e;
  }), g, sr * t0);
}
const click = (out, sr, R, t0, fc, g, d = .004) => { const b = bpf(sr, 1.5); mix(out, layer(sr, .04, t => b(R() * 2 - 1, fc) * ex(t, d)), g, sr * t0); };
const hz = (n, b = 220) => b * Math.pow(2, n / 12);
function ui(sr, R, k) {
  const L = {click: .12, order: .3, start: .55, done: 1, unit: .7, up: 1.5, upstart: .8, lowm: 1.1, lowe: 1.1, alert: 1.3, cmdr: 1.7, ready: 1.6, error: .45, victory: 6, defeat: 6, select: .22, tab: .2, speed: .28, pwron: .8, pwroff: .8, assist: .5, upbig: 2.6, place: .4, launch: 2.4}[k], o = new Float32Array(Math.ceil(sr * L)), n = (t, s, d, g, tim, s1, a) => note(o, sr, t, hz(s), d, g, tim, s1 == null ? undefined : hz(s1), a);
  switch (k) {
    case 'click': click(o, sr, R, 0, 2600, 1, .003); n(0, 26, .05, .4); break;
    case 'tab': click(o, sr, R, 0, 1500, .8, .006); n(.01, 14, .09, .5, 'pipe', 17); break;
    case 'speed': for (let i = 0; i < 3; i++) click(o, sr, R, i * .045, 1800 + i * 500, .6); n(.02, 9, .16, .7, 'reed', 16); break;
    case 'pwron': click(o, sr, R, 0, 700, .9, .012); part('spool', o, sr, R, false, .03, .55, .7, .4); n(.42, 12, .2, .5, 'pipe'); break;
    case 'pwroff': n(0, 12, .14, .5, 'pipe'); n(.05, 5, .6, .8, 'reed', -19); click(o, sr, R, .5, 600, .9, .014); break;
    case 'assist': n(0, 7, .1, .7, 'pipe'); n(.1, 7, .1, .7, 'pipe'); n(.1, 14, .24, .6, 'pipe'); part('ratch', o, sr, R, false, .16, .2, .5, .2); break;
    case 'upbig': part('ignite', o, sr, R, false, 0, 1.5, .9, .6); part('fold', o, sr, R, false, .05, .7, .5, .6); [[.55, -10], [.75, -3], [.95, 6], [1.15, 13]].forEach(([t, q], i) => n(t, q, i === 3 ? 1.1 : .4, .7, 'pipe')); [-22, -10, 1, 8].forEach(q => n(1.15, q, 1.2, .45, 'horn', null, .03)); part('thud', o, sr, R, false, 1.15, .4, 1, .8); break;
    case 'select': n(0, 19, .09, .7); n(.05, 26, .1, .6); break;
    case 'order': click(o, sr, R, 0, 1900, .5); n(0, 21, .1, .8); n(.085, 16, .15, .8); break;
    case 'place': { click(o, sr, R, 0, 700, 1, .012); n(0, -3, .12, 1, 'sine', -10); n(.07, 14, .16, .4); break; }
    case 'start': { click(o, sr, R, 0, 900, .8, .01); n(0, 2, .16, .7, 'horn'); n(.12, 9, .22, .7, 'horn'); for (let i = 0; i < 4; i++) click(o, sr, R, .16 + i * .055, 2400 + i * 260, .3); break; }
    case 'done': n(0, 9, .2, .8); n(.13, 14, .2, .8); n(.26, 21, .5, .9); n(.26, 9, .5, .35, 'horn'); break;
    case 'unit': n(0, 14, .14, .8); n(.1, 11, .14, .7); n(.2, 18, .34, .8); break;
    case 'upstart': n(0, 2, .7, .7, 'horn', 14, .05); n(0, 14, .7, .3, 'glass', 26, .1); break;
    case 'up': [2, 9, 13, 18, 25].forEach((s, i) => n(i * .11, s, i === 4 ? .8 : .3, .75, 'glass')); n(.1, -10, 1, .5, 'horn', -3, .1); break;
    case 'lowm': for (const t of [0, .42]) { n(t, 4, .16, .9, 'horn'); n(t + .15, -1, .24, .9, 'horn'); click(o, sr, R, t, 1400, .5, .008); } break;
    case 'lowe': for (const t of [0, .42]) { n(t, 18, .3, .8, 'wire', 6); n(t, 6, .3, .4, 'sine', -6); } break;
    case 'alert': for (const t of [0, .3, .6]) { n(t, 11, .13, .9, 'horn'); n(t + .11, 17, .15, .9, 'horn'); } break;
    case 'cmdr': for (const t of [0, .26, .52, .78]) { n(t, 17, .12, .9, 'wire'); n(t + .1, 11, .14, .9, 'horn'); n(t, -7, .2, .6, 'horn'); } break;
    case 'ready': n(0, -10, 1.1, .8, 'horn', null, .08); n(.18, -3, .9, .7, 'horn', null, .06); n(.4, 3, 1, .7, 'horn', null, .05); n(.6, 15, .7, .3); break;
    case 'launch': for (let i = 0; i < 4; i++) { n(i * .5, 7, .32, .9, 'horn', 13, .03); n(i * .5, -5, .32, .7, 'horn', 1, .03); } break;
    case 'error': n(0, 1, .14, .9, 'horn'); n(.13, -3, .22, .9, 'horn'); break;
    // stings: our own motifs, built from stacked fifths that shift by a minor third (victory) or sink by semitones (defeat)
    case 'victory': [[0, [-14, -7]], [.55, [-11, -4, 3]], [1.0, [-9, -2, 5]], [1.55, [-5, 2, 9, 14]]].forEach(([t, c], i) => c.forEach((s, j) => n(t, s, i === 3 ? 2.6 : .6, .6 - j * .07, 'horn', null, .03)));
      [[1.7, 21], [1.95, 26], [2.2, 24], [2.6, 33]].forEach(([t, s]) => n(t, s, .9, .3)); for (const t of [0, .55, 1, 1.55]) n(t, -24, .5, .9, 'sine', -31); break;
    case 'defeat': [[0, [-5, 2, 5]], [.9, [-6, 0, 5]], [1.8, [-8, -2, 3]], [2.8, [-13, -6, -1]]].forEach(([t, c], i) => c.forEach((s, j) => n(t, s, i === 3 ? 2.4 : 1, .6 - j * .08, 'horn', null, .09)));
      n(0, -29, 5, .5, 'sine', -34, .8); n(2.8, -25, 2, .8, 'sine', -37); break;
  }
  echoes(o, sr, k === 'victory' || k === 'defeat' ? [[.11, .22, 2200], [.23, .18, 1700], [.41, .12, 1200]] : [[.06, .12, 2500]]);
  return finish(o, sr, 1.1);
}
// unit acknowledgements. Aegis: relay click, low horn tone, servo. Vex: arc tick and quick bright chirps.
// class sets the register and one signature layer, kind (sel, move, atk, build) sets the rhythm.
export const ACK_CLASS = ['bot', 'vehicle', 'heavy', 'hover', 'air', 'sea', 'sub', 'builder', 'commander', 'building'], ACK_KIND = ['sel', 'move', 'atk', 'build'];
const ACK_REG = {bot: 7, vehicle: 2, heavy: -7, hover: 9, air: 14, sea: -4, sub: -9, builder: 11, commander: 0, building: 4};
function ack(sr, R, fac, cls, kind) {
  const v = fac === 'v', long = cls === 'sea' || cls === 'sub' || cls === 'heavy' || cls === 'commander', st = long ? 1.35 : 1, o = new Float32Array(Math.ceil(sr * (.5 * st + .2))), b = ACK_REG[cls] + (v ? 12 : 0) + (R() - .5) * .3, T = v ? 'wire' : 'horn', N = () => R() * 2 - 1;
  const seq = v ? {sel: [[0, 0, 7], [.09, 7, 10]], move: [[0, 3, 5], [.075, 10, 12]], atk: [[0, 8, -2], [.07, 8, -2], [.14, 6, -8]], build: [[0, 0, 0], [.06, 5, 5], [.12, 10, 10]]}[kind]
    : {sel: [[0, 0, 0], [.13, 5, 5]], move: [[0, 5, 5], [.12, 2, 2]], atk: [[0, 0, -1], [.1, 0, -1], [.2, -5, -7]], build: [[0, 0, 0], [.1, 4, 4], [.2, 9, 9]]}[kind];
  click(o, sr, R, 0, v ? 3600 : 1300, v ? .5 : .7, v ? .002 : .007);
  seq.forEach(([t, s, e], i) => note(o, sr, t * st, hz(b + s), (v ? .1 : .15) * st * (i === seq.length - 1 ? 1.5 : 1), .8, T, hz(b + e), v ? .002 : .01));
  const f = bpf(sr, 2), g = lpv(sr); let p = 0;
  if (cls === 'bot' || cls === 'commander' || cls === 'builder') mix(o, layer(sr, .3, t => { p += TAU * (v ? 900 : 380) * (1 + .5 * Math.sin(Math.min(1, t / .22) * Math.PI)) / sr; return g(Math.sign(Math.sin(p)), 1600) * at(t, .03) * ex(Math.max(0, t - .16), .03); }), .16, sr * .04); // servo
  if (cls === 'vehicle' || cls === 'heavy') mix(o, layer(sr, .4, t => { p += TAU * (v ? 120 : 52) * (1 + .5 * at(t, .15)) / sr; return g(((p / TAU) % 1) * 2 - 1, v ? 1300 : 600) * at(t, .05) * ex(Math.max(0, t - .12), .09); }), .38); // engine blip
  if (cls === 'air' || cls === 'hover') mix(o, layer(sr, .4, t => f(N(), (v ? 1700 : 1000) * (1 + t * 2)) * at(t, .09) * ex(Math.max(0, t - .1), .08)), .3); // air rush
  if (cls === 'sea') mix(o, layer(sr, .6, t => { p += TAU * (v ? 146 : 98) / sr; return g(Math.sin(p) + .6 * Math.sin(1.5 * p), 900) * at(t, .05) * ex(Math.max(0, t - .2), .1); }), .4); // deck horn
  if (cls === 'sub') note(o, sr, .08, v ? 1480 : 1046, .5, .45, 'sine'); // sounding ping
  if (cls === 'commander') note(o, sr, .02, hz(b - 12), .5, .5, T);
  echoes(o, sr, [[.045, .16, 2200], [.1, .08, 1500]]);
  return finish(o, sr, v ? 1.4 : 1.2);
}
// ---------- mechanical building blocks shared by unit answers and building start-ups ----------
// part(name, o, sr, R, v, t0, len, g, z): adds one mechanism at t0. v = Vex, z = size 0 (scout) .. 1 (giant): lower and slower.
function part(name, o, sr, R, v, t0, len, g, z = .3) {
  const N = () => R() * 2 - 1, k = Math.pow(2, .5 - 1.3 * z), l = lpv(sr), l2 = lpv(sr), b = bpf(sr, 2), b2 = bpf(sr, 6), h = hpv(sr); let p = 0, q = 0;
  const add = (d, fn, gg = 1, t = 0) => mix(o, layer(sr, Math.max(.02, d), fn), g * gg, sr * (t0 + t)), sw = (t, d, a, c) => a * Math.pow(c / a, Math.min(1, t / d)), env = (t, d, a = .02) => at(t, a) * (t > d * .7 ? Math.max(0, (d - t) / (d * .3)) : 1);
  const knock = (t, f, gg, d = .05) => { const rg = ring([f, f * 1.73, f * 2.61, f * 3.9], d); add(d * 5, x => rg(x) * .7 + l(N(), f * 3) * ex(x, .006) * 2, gg, t); };
  switch (name) {
    case 'servo': add(len, t => { p += TAU * (v ? 820 : 300) * k * (1 + .6 * Math.sin(Math.PI * Math.min(1, t / len))) / sr; return l(Math.sign(Math.sin(p)) + .4 * Math.sin(2.01 * p), (v ? 2600 : 1300) * k) * env(t, len); }, .5); break;
    case 'rev': add(len, t => { p += (v ? 105 : 46) * k * (1 + .9 * Math.sin(Math.PI * Math.min(1, t / len))) / sr; return (l((p % 1) * 2 - 1, (v ? 1700 : 800) * k) + l2(N(), 500) * ex(p % 1, .15)) * env(t, len, .04); }); break;
    case 'spool': add(len, t => { p += TAU * sw(t, len, (v ? 420 : 180) * k, (v ? 2300 : 950) * k) / sr; return (Math.sin(p) + .5 * Math.sin(1.503 * p)) * .5 * env(t, len, len * .3) + b(N(), sw(t, len, 500, 2000) * k) * .8 * env(t, len, len * .4); }); break;
    case 'whoosh': add(len, t => b(N(), (v ? 1500 : 850) * k * (1 + 1.4 * Math.sin(Math.PI * t / len))) * Math.sin(Math.PI * Math.min(1, t / len)) ** 2); break;
    case 'chop': { const f = (v ? 21 : 13) * (.75 + .5 * k * .7); add(len, t => { const c = (f * t) % 1; return (b(N(), (v ? 900 : 480) * k) * 1.6 + l(N(), 260)) * ex(c, .16) * env(t, len, .05); }); break; }
    case 'clack': knock(0, (v ? 620 : 310) * k, 1); knock(len * .45, (v ? 850 : 400) * k, .8); break;
    case 'bolt': knock(0, (v ? 1900 : 1200) * k, .8, .018); knock(Math.min(.09, len * .5), (v ? 2500 : 1550) * k, .9, .014); break;
    case 'lock': for (let i = 0; i < 3; i++) note(o, sr, t0 + i * len / 3, (v ? 1900 : 1320) * (i === 2 ? 1.26 : 1), len / 5, g * .7, 'sine', undefined, .003); break;
    case 'scope': add(len, t => { p += TAU * sw(t, len, v ? 900 : 600, v ? 3100 : 2100) / sr; return Math.sin(p) * env(t, len) * .5; }); knock(len * .9, 2400, .6, .012); break;
    case 'hiss': add(len, t => h(l(N(), 5200), 900) * at(t, .006) * ex(t, len * .3)); break;
    case 'horn': add(len, t => { p += TAU * (v ? 165 : 98) * k / sr; return l(Math.sin(p) + .6 * Math.sin(1.498 * p) + .4 * Math.sin(3 * p), 1100) * env(t, len, .05); }); break;
    case 'ping': note(o, sr, t0, (v ? 1560 : 990) * Math.pow(k, .6), len, g, 'sine', undefined, .003); break;
    case 'bub': bubbles(o, sr, R, Math.round(10 + 14 * len), t0, t0 + len, g * .8); break;
    case 'thud': add(.5, t => { p += TAU * (v ? 120 : 88) * k * (.55 + .45 * ex(t, .05)) / sr; return (Math.sin(p) + .5 * Math.sin(2 * p)) * ex(t, .1) + l(N(), 420) * ex(t, .05) * 1.4; }); break;
    case 'beep': note(o, sr, t0, (v ? 1240 : 830) * k, len * .3, g, 'glass'); note(o, sr, t0 + len * .45, (v ? 1650 : 1110) * k, len * .4, g, 'glass'); break;
    case 'jam': add(len, t => { q += TAU * 27 / sr; p += TAU * (v ? 900 : 520) * (1 + .5 * Math.sin(q) * Math.sin(3.7 * q)) / sr; return (Math.sin(p) * .5 + b(N(), 1800) * .8) * (.6 + .4 * Math.sign(Math.sin(2 * q))) * env(t, len); }); break;
    case 'spark': add(len, t => b(R() < 1300 / sr ? N() * 3 : 0, v ? 3600 : 2500) * env(t, len) + b2(N(), 118) * .3 * env(t, len)); break;
    case 'ratch': for (let i = 0, n = 5 + Math.round(3 * z); i < n; i++) knock(len * Math.pow(i / n, .8), (v ? 1500 : 820) * k * (1 + i * .04), .55, .012); break;
    case 'hum': add(len, t => { p += TAU * (v ? 148 : 98) / sr; return (Math.sin(p) + .6 * Math.sin(2 * p) + .35 * Math.sin(3.01 * p)) * Math.min(1, t / (len * .5)) * env(t, len); }); break;
    case 'drill': add(len, t => { const s = Math.min(1, t / (len * .7)); p += (v ? 30 + 80 * s : 14 + 42 * s) / sr; const c = p % 1; return (b(N(), (v ? 1300 : 620) * k * (1 + s)) * 1.6 * ex(c, .3) + l((c * 2 - 1), 700) * .8) * env(t, len, .05); }); break;
    case 'bell': { const f = (v ? 740 : 390) * k, rg = ring([f, f * 2.76, f * 5.4], len * .4); add(len, rg); break; }
    case 'fold': for (let i = 0; i < 4; i++) { knock(len * i / 4, (v ? 760 : 430) * k * (1 + i * .12), .6, .03); } part('servo', o, sr, R, v, t0, len, g * .5, z); break;
    case 'ignite': add(len, t => { const s = Math.min(1, t / (len * .5)); p += TAU * sw(t, len * .6, (v ? 60 : 42), (v ? 240 : 150)) * Math.sqrt(k) / sr; return (Math.sin(p) + .5 * Math.sin(2.005 * p)) * s * env(t, len) + l(N(), sw(t, len * .5, 180, 1500)) * at(t, len * .45) * ex(Math.max(0, t - len * .45), len * .18) * 1.5; }); break;
    case 'pour': for (let i = 0; i < 9; i++) knock(R() * len * .85, (v ? 1300 : 760) * k * (.7 + R() * .8), .35 + R() * .4, .03); break;
    case 'wave': add(len, t => b(l(N(), 2400), 500 + 900 * Math.sin(Math.PI * Math.min(1, t / len))) * Math.sin(Math.PI * Math.min(1, t / len))); break;
    case 'door': add(len, t => (l(N(), 330) * 1.5 + b(N(), (v ? 1100 : 640) * k) * .5) * (.7 + .3 * Math.sin(TAU * 17 * t)) * env(t, len, .05)); knock(len * .92, (v ? 330 : 190) * k, 1.3, .08); break;
    case 'charge': add(len, t => { p += TAU * sw(t, len, v ? 220 : 130, v ? 1760 : 880) / sr; return l(Math.sin(p + 1.5 * Math.sin(2 * p)), 4000) * (t / len) * env(t, len); }); break;
  }
}
// ---------- unit answers: every type has its own register, motif and mechanism ----------
// id: [register in semitones, motif, size 0..1, timbre 0..2, mechanisms]
const VOX = {
  builder_bot: [12, 0, .15, 1, 'servo spark'], adv_builder_bot: [8, 5, .4, 1, 'spark servo clack'], builder_vehicle: [7, 3, .3, 0, 'rev ratch'], adv_builder_vehicle: [3, 7, .5, 0, 'rev ratch spark'], builder_plane: [15, 4, .2, 2, 'whoosh ratch'], adv_builder_plane: [11, 1, .45, 2, 'spool spark'], builder_boat: [4, 6, .4, 0, 'horn ratch'], builder_sub: [1, 2, .4, 2, 'bub ratch ping'], adv_builder_boat: [-1, 5, .65, 0, 'horn ratch spark'], adv_builder_sub: [-3, 7, .6, 2, 'bub ping spark'], hunter_sub: [2, 9, .45, 2, 'ping bub lock'], artillery_ship: [-8, 4, .9, 0, 'horn servo thud'], nuclear_sub: [-10, 1, .9, 2, 'bub ping thud'],
  assault_bot: [9, 3, .1, 1, 'bolt servo'], rocket_bot: [11, 1, .15, 1, 'lock hiss'], heavy_bot: [2, 6, .5, 1, 'thud servo'], sniper_bot: [14, 8, .15, 2, 'scope bolt'], titan: [-7, 9, .85, 1, 'thud thud hum'], apex_walker: [-12, 5, 1, 1, 'thud hum clack thud'],
  missile_bot: [7, 2, .35, 1, 'lock hiss servo'], flak_tank: [4, 8, .4, 0, 'ratch ratch lock'], aa_walker: [-5, 6, .75, 1, 'thud ratch lock'], aa_tank: [-6, 8, .8, 0, 'ratch thud lock'],
  flak_bot: [6, 9, .35, 1, 'ratch bolt servo'], aa_buggy: [17, 5, .05, 0, 'lock rev'], aa_boat: [12, 1, .2, 0, 'rev lock'],
  scout_car: [16, 7, 0, 0, 'rev bolt'], light_tank: [8, 0, .2, 0, 'rev clack'], main_tank: [3, 4, .45, 0, 'rev clack'], heavy_tank: [-2, 6, .65, 0, 'rev clack thud'], super_tank: [-7, 2, .85, 0, 'rev thud clack'], land_dreadnought: [-13, 9, 1, 0, 'thud rev horn'],
  aa_vehicle: [10, 9, .25, 0, 'ratch lock'], artillery_vehicle: [0, 7, .5, 2, 'servo clack'], rocket_artillery: [5, 5, .45, 2, 'ratch hiss'], march_artillery: [-6, 2, .85, 2, 'servo clack thud'], siege_artillery: [-9, 4, .95, 2, 'servo thud clack'], radar_vehicle: [13, 2, .3, 2, 'beep servo'], jammer_vehicle: [6, 8, .3, 2, 'jam'],
  hover_tank: [7, 8, .35, 2, 'spool clack'], heavy_hover_tank: [-1, 1, .7, 2, 'spool charge'], amphibious_tank: [2, 5, .45, 0, 'bub rev'], heavy_amphibious_tank: [-5, 3, .75, 0, 'bub thud rev'],
  fighter: [18, 0, .05, 2, 'whoosh lock'], strike_fighter: [15, 9, .25, 2, 'spool lock'], super_fighter: [12, 11, .5, 2, 'spool whoosh lock'], bomber: [6, 2, .5, 0, 'spool door'], heavy_bomber: [-3, 6, .8, 0, 'spool door hum'], stealth_bomber: [10, 4, .55, 2, 'hum whoosh'], radar_plane: [13, 5, .35, 2, 'whoosh beep'], light_gunship: [12, 3, .2, 1, 'chop bolt'], medium_gunship: [6, 1, .5, 1, 'chop hiss'], heavy_gunship: [-1, 7, .8, 1, 'chop clack'], sky_fortress: [-11, 8, 1, 0, 'chop horn hum'],
  float_fighter: [15, 9, .12, 0, 'rev whoosh'], torpedo_plane: [10, 5, .3, 0, 'rev bub whoosh'], patrol_seaplane: [14, 6, .15, 0, 'whoosh rev'], torpedo_seaplane: [8, 3, .4, 0, 'rev bub'], flying_boat: [-4, 5, .8, 0, 'spool bub hum'], wave_skimmer: [-7, -2, 1, 1, 'rev wave whoosh'],
  patrol_boat: [9, 4, .15, 0, 'rev bell'], destroyer: [2, 0, .45, 0, 'horn ping'], cruiser: [-2, 7, .6, 0, 'horn lock'], battleship: [-7, 6, .85, 0, 'horn thud clack'], carrier: [-4, 1, .85, 2, 'horn bell whoosh'], flagship: [-13, 5, 1, 0, 'horn thud bell'],
  attack_sub: [5, 2, .3, 2, 'ping bub'], missile_sub: [0, 8, .55, 2, 'ping hiss'], heavy_sub: [-6, 4, .8, 2, 'ping bub thud'], apex_sub: [-12, 7, 1, 2, 'ping hum thud']
};
const MOTIF = [[[0, 0], [1, 5]], [[0, 0], [.8, 7], [1.5, 5]], [[0, 7], [1, 0]], [[0, 0], [.55, 0], [1.1, 7]], [[0, 0], [1.2, 3]], [[0, 5], [.7, 9], [1.6, 0]], [[0, 0], [1, -5]], [[0, 0], [.6, 2], [1.2, 9]], [[0, 0], [.7, 12]], [[0, 9], [.5, 5], [1, 0]]];
const TIM = [['horn', 'pipe', 'reed'], ['wire', 'buzz', 'chime']];
export const VOX_KIND = ['sel', 'move', 'atk', 'build', 'hurt', 'upg'];
function vox(sr, R, fac, id, kind) {
  const v = fac === 'v', [reg, mo, z, ti, sig] = VOX[id], n = (.095 + .1 * z) * (v ? .75 : 1), T = TIM[v ? 1 : 0][ti], b = reg + (v ? 9 : 0), M = MOTIF[mo], P = sig.split(' ');
  const seq = kind === 'sel' ? M : kind === 'move' ? M.slice(-2).map(([t, s], i) => [i * .75, s + 2]).reverse().map(([, s], i) => [i * .75, s]) : kind === 'atk' ? [[0, M[0][1]], [.5, M[0][1]], [1, M[0][1] - (v ? 1 : 3)]] : [[0, M[0][1]], [.6, M[0][1] + 4], [1.2, M[0][1] + 9]];
  const L = seq[seq.length - 1][0] * n + n * 2.2 + .12 + .25 * z, o = new Float32Array(Math.ceil(sr * (L + .12))); click(o, sr, R, 0, v ? 3400 : 1400, .4, v ? .002 : .006);
  seq.forEach(([t, s], i) => { const last = i === seq.length - 1, f = hz(b + s), bend = kind === 'atk' && last ? (v ? .72 : .84) : v && !last ? 1.06 : 1; note(o, sr, t * n + .01, f, n * (last ? 1.7 : 1), .75, T, f * bend, v ? .002 : .008); if (z > .8) note(o, sr, t * n + .01, f / 2, n * (last ? 2 : 1), .45, 'sine'); });
  // the mechanism: the first one marks the type, the others follow; move leads with the drive, attack with the weapon
  const Q = kind === 'sel' ? P : kind === 'atk' ? P.slice(-1) : P.slice(0, 1); if (kind === 'move' && P[1]) part(P[1], o, sr, R, v, L * .42, L * .45, .5, z);
  Q.forEach((p, i) => part(p, o, sr, R, v, .02 + i * (L * .8 / Q.length), Math.min(.45, L * (Q.length > 1 ? .5 : .75)), kind === 'atk' ? .6 : .75, z));
  echoes(o, sr, [[.045 + .03 * z, .14, 2200], [.1 + .05 * z, .07, 1400]]); return finish(o, sr, v ? 1.35 : 1.2);
}
// The commander: its own three-voice call over a deep foundation, never shared with another unit. Tiers grow lower and fuller.
function cmdVoice(sr, R, fac, tier, kind) {
  const v = fac === 'v', T = v ? 'wire' : 'horn', b = (v ? 5 : -4) - (tier - 1) * 1.5, L = ({sel: .95, move: .7, atk: .75, build: .8, hurt: .8, upg: 2.3}[kind]) + tier * .06, o = new Float32Array(Math.ceil(sr * (L + .25))), c = (t, ss, d, g = .55, bend = 1) => ss.forEach((s, i) => note(o, sr, t + i * .006, hz(b + s), d, g * (1 - i * .12), T, hz(b + s) * bend, .008));
  const w = tier > 2 ? [-12] : [];
  if (kind === 'sel') { c(0, [0, ...w], .12); c(.13, [6, -6], .12); c(.27, [11, 6, -1, ...w], .5); part('hum', o, sr, R, v, .05, .7, .45, .6); part('thud', o, sr, R, v, 0, .3, .6, .4 + tier * .12); }
  if (kind === 'move') { c(0, [6, -6], .12); c(.14, [11, -1, ...w], .36); part('thud', o, sr, R, v, .02, .3, .7, .4 + tier * .12); part('servo', o, sr, R, v, .2, .3, .3, .5); }
  if (kind === 'atk') { c(0, [0, 1], .09); c(.1, [0, 1], .09); c(.21, [-1, 6, ...w], .4, .7, .8); part('charge', o, sr, R, v, .05, .4, .5, .5); part('clack', o, sr, R, v, .3, .2, .6, .6); }
  if (kind === 'build') { c(0, [0], .1); c(.1, [6], .1); c(.2, [13, 6], .34); part('spark', o, sr, R, v, .12, .45, .5, .4); part('ratch', o, sr, R, v, .3, .3, .5, .4); }
  if (kind === 'hurt') { for (const t of [0, .2, .4]) c(t, [7, 1], .13, .6, .82); part('thud', o, sr, R, v, 0, .3, .8, .7); part('jam', o, sr, R, v, .1, .5, .35, .5); }
  if (kind === 'upg') { [[0, [-6]], [.3, [0, -6]], [.6, [6, 0]], [.95, [11, 6, -1, -13]]].forEach(([t, s], i) => c(t, s, i === 3 ? 1.1 : .28)); part('ignite', o, sr, R, v, .1, 1.5, .8, .6); part('fold', o, sr, R, v, .2, .7, .4, .6); part('thud', o, sr, R, v, .95, .3, 1, .8); }
  echoes(o, sr, [[.07, .2, 2400], [.16, .13, 1700], [.3, .07, 1100]]); return finish(o, sr, 1.3);
}
// ---------- buildings: a start-up of their own machinery when completed, a short touch of it when selected ----------
// id: [tier, own pitch in semitones, 'mechanism@start*length ...' in fractions of the whole]
const BLD = {
  grand_energy_storage: [3, -1, 'charge@0*.6 hum@.3*.6 beep@.8*.18'], apex_energy_storage: [4, -6, 'thud@0 charge@.1*.6 hum@.3*.65 bell@.75*.25'],
  sea_extractor: [1, -2, 'bub@0*.5 thud@.1 drill@.25*.7'], adv_sea_extractor: [2, -5, 'bub@0*.5 clack@.15 drill@.25*.5 bub@.6*.35'], apex_sea_extractor: [3, -9, 'bub@0*.6 thud@.1 drill@.2*.5 thud@.45 drill@.55*.42'],
  solar_tower: [3, 4, 'fold@0*.4 servo@.2*.4 hum@.45*.5 beep@.8*.18'], giant_wind_turbine: [3, -3, 'servo@0*.35 chop@.2*.4 chop@.55*.42 whoosh@.25*.7'],
  metal_extractor: [1, 0, 'thud@0 drill@.1*.8'], adv_metal_extractor: [2, -3, 'clack@0 drill@.12*.5 drill@.4*.55'], apex_extractor: [3, -7, 'thud@0 drill@.1*.6 thud@.3 pour@.5*.4 drill@.45*.5'], metal_maker: [1, 3, 'hum@0*.6 clack@.4*.3 pour@.55*.35'], adv_metal_maker: [2, -2, 'ignite@0*.7 clack@.5*.3 pour@.6*.35'],
  solar_tracker: [1, 9, 'fold@0*.55 beep@.6*.35'], adv_solar: [2, 6, 'fold@0*.45 servo@.4*.35 beep@.7*.28'], wind_turbine: [1, 5, 'chop@.1*.85 whoosh@0*.6'], adv_wind_turbine: [2, 1, 'servo@0*.3 chop@.2*.75 whoosh@.3*.6'], tidal_generator: [1, 2, 'wave@0*.6 spool@.3*.65'], steam_generator: [1, 0, 'hiss@0*.5 spool@.2*.5 hiss@.6*.25'], geothermal_plant: [2, -4, 'hiss@0*.5 ignite@.15*.8 hiss@.7*.3'],
  fusion_reactor: [2, 4, 'charge@0*.5 ignite@.25*.75'], adv_fusion: [3, 0, 'charge@0*.45 ignite@.2*.8 hum@.4*.6'], apex_reactor: [4, -6, 'fold@0*.3 charge@.1*.4 ignite@.3*.7 thud@.62 hum@.45*.55'], energy_storage: [1, 7, 'charge@0*.7 beep@.65*.3'], adv_energy_storage: [2, 3, 'charge@0*.4 charge@.3*.45 beep@.75*.25'], metal_storage: [1, -2, 'door@0*.5 pour@.4*.5'], adv_metal_storage: [2, -6, 'door@0*.45 pour@.35*.35 door@.6*.38'],
  bot_lab: [0, 5, 'servo@0*.35 spark@.25*.4 bolt@.7*.15'], tank_factory: [0, -1, 'door@0*.4 rev@.35*.4 clack@.75*.2'], airfield: [0, 8, 'spool@0*.6 beep@.35*.3 whoosh@.55*.4'], seaplane_base: [0, 3, 'wave@0*.5 spool@.2*.45 bell@.62*.36'], sub_yard: [0, 1, 'bub@0*.6 door@.2*.4 ping@.6*.38'], naval_platform: [0, -5, 'ratch@0*.35 horn@.25*.4 wave@.45*.5 thud@.7'],
  long_aa: [3, 2, 'servo@0*.45 ratch@.3*.4 lock@.55*.5 lock@.75*.4'], mg_turret: [1, 10, 'servo@0*.4 bolt@.45*.3 bolt@.7*.25'], gatling_tower: [1, 7, 'spool@0*.5 ratch@.3*.55'], cannon_turret: [1, 2, 'servo@0*.45 clack@.5*.4'], heavy_cannon_turret: [2, -4, 'servo@0*.4 clack@.42*.3 thud@.72'], missile_turret: [1, 12, 'ratch@0*.4 lock@.5*.42'], torpedo_launcher: [1, 0, 'bub@0*.6 hiss@.35*.4 ping@.62*.35'], depth_cannon: [1, -1, 'servo@0*.4 clack@.35*.3 ping@.6*.38'], heavy_depth_cannon: [2, -5, 'servo@0*.45 thud@.4*.6 ping@.66*.36'], mortar_battery: [2, 4, 'fold@0*.4 clack@.45*.2 clack@.7*.2'], flak_battery: [2, 9, 'servo@0*.35 ratch@.3*.35 lock@.66*.3'],
  lone_howitzer: [2, -5, 'servo@0*.4 clack@.4*.2 thud@.65'], farreach_cannon: [3, -9, 'servo@0*.45 clack@.45*.2 thud@.6 bell@.76*.23'], highspan_cannon: [4, -11, 'door@0*.3 servo@.2*.5 thud@.62 horn@.7*.29'], cataclysm_cannon: [4, -18, 'door@0*.35 charge@.1*.6 thud@.5 charge@.55*.4 thud@.72 horn@.76*.3'], worldspan_cannon: [4, -15, 'door@0*.35 charge@.2*.5 thud@.55 thud@.68 horn@.72*.27'],
  long_cannon: [2, -8, 'servo@0*.55 thud@.55 clack@.62*.3'], coastal_gun: [2, -6, 'wave@0*.4 servo@.2*.4 clack@.62*.3'], rapid_howitzer: [3, -5, 'ratch@0*.5 clack@.4*.2 clack@.58*.2 clack@.76*.2'], rail_artillery: [3, 2, 'servo@0*.35 charge@.25*.55 bell@.76*.23'], plasma_artillery: [3, -3, 'charge@0*.6 hum@.2*.7 thud@.62'], continental_cannon: [4, -13, 'door@0*.35 servo@.25*.45 thud@.6 clack@.64*.2 horn@.7*.29'],
  aa_turret: [1, 14, 'servo@0*.3 ratch@.25*.3 bolt@.6*.3'], laser_turret: [2, 13, 'charge@0*.5 scope@.4*.5'], apex_turret: [4, -9, 'servo@0*.35 ratch@.25*.25 charge@.3*.45 thud@.66 lock@.7*.25'], shield_generator: [3, 6, 'hum@0*.8 charge@.15*.5 bell@.6*.39'], anti_missile: [3, 11, 'door@0*.35 ratch@.3*.25 lock@.52*.25 lock@.75*.22'], missile_silo: [3, -7, 'door@0*.55 hiss@.45*.4 beep@.72*.25'], doomsday_silo: [4, -12, 'door@0*.5 hum@.2*.75 thud@.48 jam@.5*.2 horn@.6*.38'],
  air_pad: [4, 5, 'servo@0*.3 clack@.3*.3 beep@.6*.25'], naval_mine_field: [1, 6, 'bub@0*.5 bolt@.3*.2 bolt@.55*.2 ping@.7*.28'], wall_segment: [1, -4, 'thud@0'], radar_tower: [1, 11, 'servo@0*.45 beep@.45*.45'], advanced_radar: [2, 8, 'servo@0*.35 beep@.3*.3 beep@.64*.34'], long_range_radar: [3, 4, 'fold@0*.35 spool@.2*.4 beep@.5*.22 beep@.75*.24'], satellite_uplink: [3, 13, 'servo@0*.35 scope@.25*.35 lock@.55*.2 beep@.75*.24'], orbital_network: [4, 1, 'fold@0*.3 scope@.2*.3 scope@.4*.3 hum@.3*.65 beep@.68*.3'],
  coastal_sonar: [1, 6, 'servo@0*.35 ping@.3*.5 ping@.6*.4'], sonar_buoy: [1, 9, 'bub@0*.4 ping@.35*.62'], sonar_station: [1, 4, 'wave@0*.4 ping@.25*.5 ping@.6*.39'], advanced_sonar: [2, 0, 'bub@0*.4 ping@.2*.4 ping@.45*.4 ping@.7*.29'], deep_sonar_array: [3, -7, 'hum@0*.7 ping@.15*.5 ping@.45*.5 thud@.72'], radar_jammer: [2, 5, 'servo@0*.3 jam@.25*.65']
};
export const VOICED = Object.keys(VOX), BUILT = [];
for (const id in BLD) if (BLD[id][0]) BUILT.push(id); else for (let t = 1; t < 5; t++) BUILT.push(id + '_t' + t);
const bldSpec = id => { const m = /^(.*)_t(\d)$/.exec(id), q = BLD[id] || (m && BLD[m[1]]); return q && [m ? +m[2] : q[0], q[1] - (m ? (m[2] - 1) * 3 : 0), q[2]]; };
function bld(sr, R, fac, id, touch) {
  const v = fac === 'v', [tier, det, sp] = bldSpec(id), z = Math.min(1, .08 + .22 * tier + (id === 'wall_segment' ? -.2 : 0) - det * .01), L = touch ? .42 + .05 * tier : id === 'wall_segment' ? .35 : (.75 + .45 * tier) * (v ? .88 : 1), o = new Float32Array(Math.ceil(sr * (L + .3 + tier * .12))), T = v ? 'chime' : 'pipe';
  let P = sp.split(' ').map(s => { const [, n, a, l] = /^(\w+)@([\d.]+)(?:\*([\d.]+))?$/.exec(s); return [n, +a, +(l || .3)]; });
  if (touch) { const n = P[P.length - 1][0], m = P[P.length > 2 ? 1 : 0][0]; let q = 5; for (const c of id) q = (q * 31 + c.charCodeAt(0)) >>> 0; part(m, o, sr, R, v, 0, L * .6, .9, z); if (n !== m) part(n, o, sr, R, v, L * .35, L * .6, .7, z); note(o, sr, .01, hz(det + (v ? 12 : 3)), .13, .55, T); note(o, sr, .12, hz(det + (v ? 12 : 3) + [-5, 4, 7, -2, 10, 2, -7][q % 7]), .2, .55, T); return finish(o, sr, 1.2); }
  for (const [n, a, l] of P) part(n, o, sr, R, v, a * L, l * L, .8, z);
  if (id !== 'wall_segment') { const c = [[0], [0, 7], [0, 7, 14], [-12, 0, 7, 14]][tier - 1]; c.forEach((s, i) => note(o, sr, L * .8 + i * .05, hz(det + s + (v ? 9 : 0)), .22 + tier * .12, .42, T)); part('thud', o, sr, R, v, L * .8, .3, .3 + .15 * tier, z); } // "online"
  if (tier > 2) echoes(o, sr, [[.14, .2, 1500], [.33, .13, 900]]); return finish(o, sr, 1.25 + tier * .08);
}

// seamless loop: fn(t) renders dur + xf seconds, the overhang is folded into the start. Tones must fit the loop (use lf()).
function loopOf(sr, dur, fn, xf = .4) {
  const n = Math.round(sr * dur), x = Math.round(sr * xf), a = new Float32Array(n + x), out = new Float32Array(n); let pk = 1e-9;
  for (let i = -x; i < 0; i++) fn(Math.max(0, i / sr), i); for (let i = 0; i < n + x; i++) a[i] = fn(i / sr, i);
  for (let i = 0; i < n; i++) { const k = i < x ? i / x : 1; out[i] = i < x ? a[i] * Math.sqrt(k) + a[n + i] * Math.sqrt(1 - k) : a[i]; pk = Math.max(pk, Math.abs(out[i])); }
  for (let i = 0; i < n; i++) out[i] *= .9 / pk; return out;
}
function engine(sr, R, cls, fac) {
  const D = 2.5, lf = f => Math.round(f * D) / D, N = () => R() * 2 - 1, v = fac === 'v', s = (f, t) => Math.sin(TAU * lf(f) * t), saw = (f, t) => ((lf(f) * t) % 1) * 2 - 1, l1 = lpv(sr), l2 = lpv(sr), l3 = lpv(sr), b1 = bpf(sr, 1.2), b2 = bpf(sr, 3), b3 = bpf(sr, .8);
  switch (cls) {
    case 'track': return loopOf(sr, D, v ? t => l1(saw(132, t) + .6 * saw(198.4, t), 700 + 200 * s(6, t)) * .5 + b2(N(), 1500) * (.3 + .7 * Math.max(0, s(14, t)) ** 6) * .5 + l2(N(), 200) * .8
      : t => { const c = (lf(26) * t) % 1; return l1(saw(52, t), 260) * .25 + l2(N(), 420) * ex(c, .16) * 1.6 + b2(N(), 1050) * Math.max(0, s(9.2, t)) ** 8 * .9 + b1(N(), 2100) * Math.max(0, s(18.4, t)) ** 12 * .3 + l3(saw(104, t), 620) * .55 + b3(N(), 340) * ex(c, .2) * 1.1; });
    case 'walk': return loopOf(sr, D, t => { const c = (t * (v ? 2.4 : 1.6)) % 1, k = v ? .05 : .09; return (l1(N(), v ? 600 : 300) * ex(c, k) * 3 + Math.sin(TAU * (v ? 130 : 92) * c / (v ? 2.4 : 1.6)) * ex(c, k * 1.1) * .7 + l3(N(), 1100) * ex(c, k * .5) * 1.2) + l2(saw((v ? 310 : 150), t), v ? 1500 : 800) * Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, c - .35) / .5))) * (v ? .22 : .28); });
    case 'hover': return loopOf(sr, D, v ? t => (s(148, t) + .7 * s(151.2, t) + .35 * s(297, t)) * .4 + l1(saw(444, t), 1500) * .1 * (1 + .4 * s(8, t)) + b1(N(), 1300) * .5
      : t => (.45 * s(74, t) + .4 * s(76, t) + s(148, t) + .7 * s(151.6, t) + .35 * s(296, t)) * .5 + b3(N(), 520 + 120 * s(3.2, t)) * .8 + l1(saw(222, t), 700) * .1);
    case 'rotor': return loopOf(sr, D, t => { const f = lf(v ? 18.4 : 11.6), c = (f * t) % 1; return b3(N(), v ? 700 : 420) * (ex(c, .14) + .5 * ex((c + .5) % 1, .12)) * 2.2 + Math.sin(TAU * (v ? 118 : 88) * c / f) * ex(c, .2) * .6 + l1(saw(v ? 520 : 230, t), 1100) * .14; });
    case 'jet': return loopOf(sr, D, t => b3(N(), (v ? 900 : 520)) * (.85 + .25 * l3(N(), 8) * 12) + l1(N(), v ? 260 : 190) * 1.6 + (s(v ? 2840 : 1720, t) + .5 * s(v ? 3410 : 2060, t)) * (v ? .06 : .045));
    case 'ship': return loopOf(sr, D, t => { const c = (lf(v ? 15 : 8) * t) % 1; return l1(N(), 260) * ex(c, .2) * 2 + s(v ? 66 : 42, t) * .15 + s(v ? 132 : 84, t) * .3 + s(v ? 198 : 126, t) * .22 + l3(N(), 420) * ex(c, .25) * .9 + b3(N(), 900 + 250 * s(.8, t)) * (.42 + .15 * s(.4, t)); });
    case 'sub': return loopOf(sr, D, t => (.5 * s(v ? 72 : 54, t) + .7 * s(v ? 144 : 108, t) + .4 * s(v ? 218 : 163.2, t)) * (.7 + .3 * s(2.4, t)) * .6 + l1(l2(N(), 380), 380) * 1.1);
    case 'wheel': return loopOf(sr, D, t => { const c = (lf(v ? 74 : 46) * t) % 1; return l1(saw(v ? 148 : 92, t) + .5 * saw(v ? 223 : 139, t), v ? 1500 : 900) * .6 + l2(N(), 700) * ex(c, .2) * .9 + b1(N(), 2300) * .22; });
    case 'heavy': return loopOf(sr, D, t => { const c = (lf(v ? 22 : 15) * t) % 1, k = Math.max(0, s(v ? 9.6 : 5.6, t)) ** 10; return l1(saw(v ? 88 : 62, t) + .7 * saw(v ? 131 : 93, t), v ? 700 : 420) * .6 + l2(N(), 330) * ex(c, .22) * 2.2 + b2(N(), v ? 900 : 560) * k * 2 + b1(N(), 1600) * k * .4; });
    case 'giant': return loopOf(sr, D, t => { const f = v ? 1.2 : .8, c = (t * f) % 1, a = Math.sin(TAU * (v ? 96 : 70) * c / f); return (a + .5 * Math.sin(TAU * (v ? 192 : 140) * c / f)) * ex(c, .1) * 1.1 + l1(N(), 420) * ex(c, .07) * 4 + b2(N(), v ? 1300 : 720) * ex(Math.max(0, c - .08), .04) * (c > .08 ? .8 : 0) + l2(saw(v ? 132 : 78, t), v ? 900 : 480) * (.16 + .2 * Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, c - .3) / .6)))); });
    case 'bomber': return loopOf(sr, D, t => (s(v ? 172 : 98, t) + .8 * s(v ? 174.4 : 100.4, t) + .5 * s(v ? 344 : 196, t)) * .4 + b3(N(), v ? 640 : 360) * 1.1 + l1(N(), 300) * .9);
    case 'boat': return loopOf(sr, D, t => { const c = (lf(v ? 38 : 27) * t) % 1; return l1(saw(v ? 152 : 108, t), 900) * .4 + l2(N(), 560) * ex(c, .2) * 1.1 + b3(N(), 1500 + 400 * s(1.2, t)) * .4; });
    case 'nano': return loopOf(sr, D, t => { const g = lf(v ? 24 : 16), c = (g * t) % 1; return b2(R() < 900 / sr ? N() * 3 : 0, v ? 3300 : 2300) * 1.2 + (s(v ? 740 : 493, t) + .6 * s(v ? 1111 : 741, t)) * ex(c, .35) * .16 + b1(N(), v ? 2400 : 1500) * .16 * (1 + .6 * s(3.2, t)) + l1(saw(v ? 98 : 62, t), 420) * .22; });
    case 'beam': return loopOf(sr, 1, t => l1((Math.sin(TAU * (v ? 330 : 165) * t + (v ? 2.6 : 1.6) * Math.sin(TAU * (v ? 495 : 82) * t)) + .5 * (((v ? 220 : 110) * t % 1) * 2 - 1)) * (1 + .35 * Math.sin(TAU * (v ? 38 : 22) * t)), v ? 4200 : 2300) * .8 + b1(N(), v ? 3000 : 1700) * .3 + Math.sin(TAU * (v ? 1980 : 1320) * t) * .1, .1);
  }
}
function ambience(sr, R, k) {
  const D = 9, lf = f => Math.round(f * D) / D, N = () => R() * 2 - 1, s = (f, t, p = 0) => Math.sin(TAU * (lf(f) * t + p)), l1 = lpv(sr), l2 = lpv(sr), l3 = lpv(sr), b1 = bpf(sr, .8), b2 = bpf(sr, 5), b3 = bpf(sr, 1.5);
  // sparse events placed so that they never cross the loop point
  const ev = (n, fn) => { const a = new Float32Array(Math.round(sr * D)); for (let i = 0; i < n; i++) fn(a, .1 + R() * (D - 1.6)); return a; }, add = (base, e, g) => { for (let i = 0; i < base.length; i++) base[i] += e[i] * g; let pk = 0; for (const q of base) pk = Math.max(pk, Math.abs(q)); for (let i = 0; i < base.length; i++) base[i] *= .9 / pk; return base; };
  switch (k) {
    case 'wind': return loopOf(sr, D, t => { const g = .55 + .25 * s(.22, t) + .2 * s(.44, t, .3) * s(.11, t); return b1(l1(N(), 900), 300 + 230 * g) * g + b2(N(), 520 + 260 * g) * g * g * .22; }, 1);
    case 'gale': return loopOf(sr, D, t => { const g = .6 + .25 * s(.33, t) + .15 * s(.78, t, .2); return b1(l1(N(), 1600), 420 + 420 * g) * g + b2(N(), 760 + 420 * g) * g * .3 + l2(N(), 140) * .8; }, 1);
    case 'waves': return loopOf(sr, D, t => { const w = (p, f) => { const c = ((f * t + p) % 1 + 1) % 1; return (c < .35 ? (c / .35) ** 2 : Math.exp(-(c - .35) * 5)); }, a = w(0, 1 / 4.5), b = w(.47, 2 / 9 + 1 / 9); return b1(l1(N(), 1800), 420 + 700 * a) * a + b3(l2(N(), 2600), 1100) * b * .45 + l3(N(), 170) * (.5 + .5 * a) * .9; }, 1);
    case 'rain': return loopOf(sr, D, t => l1(b1(N(), 2300), 4200) * .5 + b2(R() < 420 / sr ? N() * 7 : 0, 1500 + 1800 * R()) * .5 + l2(N(), 420) * .7, 1);
    case 'jungle': return add(loopOf(sr, D, t => { const a = Math.max(0, s(21, t)) ** 2 * (.6 + .4 * s(.44, t)), b = Math.max(0, s(13, t, .2)) ** 3 * Math.max(0, s(.67, t)); return s(3820, t) * a * .13 + s(3130, t) * b * .18 + b1(l1(N(), 1300), 420) * .6; }, 1), ev(9, (a, t) => { const f = 700 + R() * 1200, u = .7 + R() * .9, n = 2 + (R() * 4 | 0); for (let i = 0; i < n; i++) note(a, sr, t + i * .11, f, .09, .5 + R() * .4, 'sine', f * u, .012); }), .16);
    case 'birds': return add(loopOf(sr, D, t => b1(l1(N(), 800), 340) * (.7 + .3 * s(.22, t)), 1), ev(8, (a, t) => { const f = 1900 + R() * 1500, n = 2 + (R() * 3 | 0); for (let i = 0; i < n; i++) note(a, sr, t + i * (.09 + R() * .05), f * (.9 + R() * .25), .08, .4 + R() * .5, 'sine', f * (.75 + R() * .6), .01); }), .3);
    case 'marsh': return add(loopOf(sr, D, t => { const a = Math.max(0, s(17, t)) ** 3 * (.6 + .4 * s(.33, t)); return s(2710, t) * a * .14 + b1(l1(N(), 700), 260) * .7; }, 1), ev(12, (a, t) => { const f = 130 + R() * 110; for (let i = 0; i < 3 + R() * 4; i++) note(a, sr, t + i * .07, f, .05, .8, 'horn', f * 1.25, .006); }), .22);
    case 'dry': return loopOf(sr, D, t => { const a = Math.max(0, s(29, t)) ** 2 * Math.max(0, .5 + .5 * s(.22, t)); return s(4150, t) * a * .09 + b1(l1(N(), 1000), 360) * (.65 + .35 * s(.33, t)); }, 1);
    case 'lava': return add(loopOf(sr, D, t => l1(l2(N(), 190), 150) * (1 + .5 * s(.56, t)) * 1.6 + b2(R() < 26 / sr ? N() * 14 : 0, 900) * .35, 1), ev(16, (a, t) => { const f = 70 + R() * 60; note(a, sr, t, f, .16, .6 + R() * .4, 'sine', f * 2.2, .02); }), .35);
    case 'hum': return loopOf(sr, D, t => (.4 * s(55, t) + .7 * s(110.2, t) + .4 * s(165, t)) * .35 * (.85 + .15 * s(.33, t)) + b2(N(), 880) * .12 + l1(N(), 260) * .55 + s(1320, t) * .012 * (1 + s(.67, t)), .5);
    case 'crystal': return add(loopOf(sr, D, t => (s(220, t) * (.5 + .5 * s(.11, t)) + s(331, t) * (.5 + .5 * s(.22, t, .4)) + s(554, t) * .5 * (.5 + .5 * s(.33, t, .7))) * .16 + b1(l1(N(), 700), 300) * .5, .5), ev(7, (a, t) => note(a, sr, t, 880 * [1, 1.189, 1.498, 1.782, 2.245][R() * 5 | 0], 1, .5, 'glass', undefined, .02)), .2);
    case 'void': return loopOf(sr, D, t => (.5 * s(41, t) + s(82, t) + .5 * s(123.2, t)) * (.6 + .4 * s(.11, t)) * .4 + l1(l2(N(), 120), 120) * .9, .5);
  }
}

// sample-bank specs: [generator, variants, sample rate (0 = native), loudness target in LUFS over the loudest 100 ms]
const W = (fn, n, sr, lv) => [fn, n, sr, lv], FAC = ['a', 'v'];
export const BANK = {
  ex0: W((s, R) => blast(s, R, 0), 4, 32000, -20), ex1: W((s, R) => blast(s, R, 1), 4, 32000, -15.5), ex2: W((s, R) => blast(s, R, 2), 3, 24000, -12),
  ex3: W((s, R) => blast(s, R, 3), 2, 24000, -9.5), nuke: W((s, R) => blast(s, R, 4), 1, 24000, -7), roll: W(rollSnd, 3, 16000, -18),
  flak: W(flakBurst, 4, 32000, -22), torp: W(torpLaunch, 2, 24000, -22), uw: W(uwBlast, 2, 24000, -14), splash: W(splashSnd, 3, 32000, -22), mortar: W(mortarPop, 3, 32000, -20),
  railup: W(railCharge, 1, 32000, -26), plasmahit: W(plasmaHit, 3, 32000, -18), zap: W(zapSnd, 3, 32000, -21), rico: W(ricoSnd, 4, 32000, -30), clang: W(clangSnd, 3, 32000, -23),
  collapse: W(collapseSnd, 2, 24000, -15), silo: W(siloSnd, 1, 24000, -10)
};
const GUN_LV = {mini: -29, mg: -27, hmg: -24.5, sniper: -18, flakgun: -23, cannonS: -20.5, cannon: -17.5, cannonL: -14, arty: -13, artyL: -9.5}, GUN_N = {mini: 5, mg: 5, hmg: 4, cannonS: 4, cannon: 4};
for (const f of FAC) {
  for (const k in GUNS) BANK[k + '_' + f] = W((s, R) => gun(s, R, {...GUNS[k], fac: f}), GUN_N[k] || 2, k === 'arty' || k === 'artyL' || k === 'cannonL' ? 24000 : 32000, GUN_LV[k]);
  BANK['launch_' + f] = W((s, R) => launch(s, R, {len: 1.8, f: f === 'v' ? 1050 : 720, tau: .55, fac: f}), 3, 32000, -21); BANK['rocket_' + f] = W((s, R) => launch(s, R, {len: .8, f: f === 'v' ? 1400 : 980, tau: .2, fac: f}), 3, 32000, -23);
  BANK['rail_' + f] = W((s, R) => railSnd(s, R, f), 2, 32000, -17); BANK['railL_' + f] = W((s, R) => railSnd(s, R, f, 1), 2, 32000, -11.5);
  BANK['plasma_' + f] = W((s, R) => plasmaSnd(s, R, f), 3, 32000, -21); BANK['plasmaL_' + f] = W((s, R) => plasmaSnd(s, R, f, 1), 2, 32000, -15);
  for (const c of ['track', 'walk', 'hover', 'rotor', 'jet', 'ship', 'sub', 'nano', 'wheel', 'heavy', 'giant', 'bomber', 'boat']) BANK[`eng_${c}_${f}`] = W((s, R) => engine(s, R, c, f), 1, 16000, -30);
  BANK['beam_' + f] = W((s, R) => engine(s, R, 'beam', f), 1, 24000, -25);
  for (const id of VOICED) for (const k of ['sel', 'move', 'atk', 'build']) BANK[`vox_${f}_${id}_${k}`] = W((s, R) => vox(s, R, f, id, k), k === 'sel' ? 2 : 1, 22050, -25);
  for (let t = 1; t <= 4; t++) for (const k of VOX_KIND) BANK[`vox_${f}_commander_t${t}_${k}`] = W((s, R) => cmdVoice(s, R, f, t, k), k === 'sel' ? 2 : 1, 24000, k === 'hurt' || k === 'upg' ? -21 : -23.5);
  for (const id of BUILT) { const t = bldSpec(id)[0]; BANK[`bld_${f}_${id}`] = W((s, R) => bld(s, R, f, id), 1, 22050, -27 + t * 1.6); BANK[`bsel_${f}_${id}`] = W((s, R) => bld(s, R, f, id, true), 1, 22050, -26.5); }
  for (const c of ACK_CLASS) for (const k of ACK_KIND) BANK[`ack_${f}_${c}_${k}`] = W((s, R) => ack(s, R, f, c, k), 1, 24000, -25);
}
for (const [k, lv] of Object.entries({click: -32, tab: -31, speed: -30, pwron: -26, pwroff: -26, assist: -27, upbig: -18, select: -30, order: -28, place: -25, start: -25, done: -23, unit: -24, up: -21, upstart: -24, lowm: -22, lowe: -22, alert: -20, cmdr: -18, ready: -19, launch: -18, error: -25, victory: -16, defeat: -17})) BANK['ui_' + k] = W((s, R) => ui(s, R, k), 1, 24000, lv);
for (const [k, lv] of Object.entries({wind: -36, gale: -33, waves: -33, rain: -32, jungle: -36, birds: -36, marsh: -36, dry: -37, lava: -33, hum: -36, crystal: -37, void: -39})) BANK['amb_' + k] = W((s, R) => ambience(s, R, k), 1, 16000, lv);

// loudest 100 ms, K-weighted (ITU-R BS.1770 filters), in LUFS
export function loudness(x, sr) {
  let K = Math.tan(Math.PI * 1681.97 / sr), Q = .7071752, V = Math.pow(10, 3.99984 / 20), Vb = Math.pow(V, .4996667), a0 = 1 + K / Q + K * K;
  const A = [(V + Vb * K / Q + K * K) / a0, 2 * (K * K - V) / a0, (V - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]; K = Math.tan(Math.PI * 38.1355 / sr); Q = .500327; a0 = 1 + K / Q + K * K;
  const b = [2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], w = Math.max(1, Math.round(sr * .1)), P = new Float64Array(w); let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, s = 0, m = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = A[0] * v + A[1] * x1 + A[2] * x2 - A[3] * y1 - A[4] * y2, z = y - 2 * y1 + y2 - b[0] * z1 - b[1] * z2; x2 = x1; x1 = v; y2 = y1; y1 = y; z2 = z1; z1 = z; const e = z * z; s += e - P[i % w]; P[i % w] = e; if (s > m) m = s; }
  return 10 * Math.log10(m / w + 1e-12) - .691;
}
// {sr, data, g}: g is the gain that brings this sample to the loudness target of its class
export function bakeSamples(key, sr, variant) {
  const [fn, , r, lv] = BANK[key], s = r ? Math.min(r, sr) : sr; let h = 17; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  const data = fn(s, rng(variant * 7919 + h)); return {sr: s, data, g: Math.min(2.5, Math.pow(10, (lv - loudness(data, s)) / 20))};
}
