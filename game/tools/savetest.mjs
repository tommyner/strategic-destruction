// A saved and loaded match goes on exactly like the one it was saved from. node tools/simtest.mjs --script tools/savetest.mjs   env: MAPS=a,b MIN=8 (saved at) MORE=4 (minutes compared)
import path from 'node:path'; import {pathToFileURL} from 'node:url'; import zlib from 'node:zlib';
const {S, A, D, W, E, M, tmp} = T, V = await import(pathToFileURL(path.join(tmp, 'play_save.js')).href), P = await import(pathToFileURL(path.join(tmp, 'play_path.js')).href), env = process.env, min = +(env.MIN || 8), more = +(env.MORE || 4), DF = env.DF || 'normal';
const k = {ids: Object.keys(E.DEFS), getDef: D.getDef, classes: {Field: P.Field}}; let bad = 0;
for (const map of (env.MAPS || 'greenvale,coral_atolls').split(',')) {
  const fresh = seed => { const w = W.loadWorld(map, M, {}).world, s = new S.Sim(w, [{faction: 'a'}, {faction: 'v'}], {seed, unitCap: +(env.CAP || 150)}); return [s, [new A.AI(s, 0, DF), new A.AI(s, 1, DF)]]; };
  const go = ([s, a], n) => { for (let i = 0; i < n * 20; i++) { for (const q of a) q.update(S.STEP); s.step(S.STEP); s.events = []; } };
  const one = fresh(11); go(one, min * 60); if (one[0].over) { console.log(map, 'was over before the save'); continue; }
  let t = performance.now(); const raw = V.freeze(...one, k), t1 = performance.now() - t, gz = zlib.gzipSync(raw, {level: 6}); t = performance.now(); const two = fresh(99); const t2 = performance.now() - t; t = performance.now(); V.thaw(new Uint8Array(zlib.gunzipSync(gz)), ...two, k); const t3 = performance.now() - t;
  const h0 = [one[0].stateHash(), two[0].stateHash()]; let at = -1; for (let i = 0; i < more * 60 && at < 0; i++) { go(one, 1); go(two, 1); if (one[0].stateHash() !== two[0].stateHash()) at = i + 1; }
  const ok = h0[0] === h0[1] && at < 0; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${map}: ${one[0].list.length} things at ${min} min, save ${t1.toFixed(0)} ms, ${(raw.length / 1e6).toFixed(1)} MB, packed ${(gz.length / 1e6).toFixed(2)} MB, load ${t3.toFixed(0)} ms (new match ${t2.toFixed(0)}), ${h0[0] === h0[1] ? 'same start' : 'DIFFERENT START'}, ${at < 0 ? `same for ${more} min` : `differs after ${at} s`}`);
}
console.log(bad ? 'SAVE TEST FAILED' : 'SAVES OK'); process.exitCode = bad ? 1 : 0;
