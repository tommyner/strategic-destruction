// ECONOMY/AI: tier 1 anti-air against early aircraft, both ways round. node tools/simtest.mjs --script tools/eco_aa.mjs   (win = the anti-air side has something left when the aircraft are dead)
const {make} = T, STEP = T.S.STEP, N = +(process.env.N || 8);
const duel = (f, aa, na, air, n, seed) => {
  const s = make('greenvale', seed, {mode: 'annihilation', f0: f, f1: f === 'a' ? 'v' : 'a'}); s.checkWin = () => {}; for (const e of [...s.list]) s.kill(e, true); s.list = []; s.strikes = [];
  const c = s.w.starts[0], me = [], foe = []; for (let i = 0; i < na; i++) me.push(s.spawn(0, aa, c.x + (i - (na - 1) / 2) * 12, c.z + (i % 2) * 6));
  const a = seed * 1.7; for (let i = 0; i < n; i++) foe.push(s.spawn(1, air, c.x + Math.cos(a) * 260 + i * 14, c.z + Math.sin(a) * 260));
  for (const e of foe) for (const t of me) s.order([e.id], {type: 'attack', target: t.id}, t !== me[0]);
  const alive = l => l.filter(e => e.alive); for (let i = 0; i < 90 / STEP && alive(me).length && alive(foe).length; i++) { for (const t of s.teams) t.e = t.eMax = 5000; s.step(STEP); s.events = []; if (i % 40 === 0) for (const e of alive(foe)) if (!e.orders.length) { const t = alive(me)[0]; if (t) s.order([e.id], {type: 'attack', target: t.id}); } }
  return [alive(foe).length ? 0 : 1, alive(me).reduce((x, e) => x + e.hp / e.def.hp, 0) / na, 1 - alive(foe).reduce((x, e) => x + e.hp / e.def.hp, 0) / n];
};
console.log('row: anti-air vs aircraft | side of the anti-air: wins, anti-air left, damage done to the aircraft');
for (const [aa, na, air, n] of [['aa_turret', 3, 'bomber', 2], ['aa_turret', 3, 'light_gunship', 2], ['flak_bot', 4, 'light_gunship', 3], ['flak_bot', 4, 'bomber', 2], ['aa_buggy', 4, 'light_gunship', 2], ['aa_buggy', 4, 'bomber', 2], ['rocket_bot', 3, 'light_gunship', 2], ['aa_vehicle', 3, 'light_gunship', 3], ['missile_turret', 2, 'bomber', 2], ['missile_bot', 3, 'medium_gunship', 2], ['missile_bot', 3, 'strike_fighter', 3], ['flak_tank', 3, 'medium_gunship', 2], ['flak_tank', 3, 'bomber', 5], ['aa_walker', 1, 'heavy_gunship', 1], ['aa_walker', 1, 'heavy_bomber', 1], ['aa_tank', 1, 'heavy_bomber', 2], ['aa_tank', 1, 'super_fighter', 2]]) {
  let l = `${na} ${aa} vs ${n} ${air}`.padEnd(36); for (const f of ['a', 'v']) { const r = Array.from({length: N}, (_, i) => duel(f, aa, na, air, n, i + 1)), m = k => r.reduce((x, y) => x + y[k], 0) / N; l += ` | ${f} ${r.filter(x => x[0]).length}/${N} left ${(m(1) * 100).toFixed(0)}% dmg ${(m(2) * 100).toFixed(0)}%`; } console.log(l);
}
