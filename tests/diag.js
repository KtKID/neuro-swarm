// Population diagnostics for one zone: queen parked (or circling) at the start, print every 20s.
// Usage: node tests/diag.js [zone=grass] [minutes=5] [circle=1]
import { createSim } from '../src/sim/sim.js';
import { TRAIT_KEYS } from '../src/config/index.js';

const zone = process.argv[2] || 'grass', mins = +(process.argv[3] || 5), circle = +(process.argv[4] ?? 1);
const S = createSim();
if (zone !== 'grass') S.loadLevel(zone, []);
const st = S.level.start, noBoss = process.argv[5] === 'noboss';
if (noBoss) S.mons.length = 0;
let last = {};
for (let t = 1; t <= mins * 3600; t++) {
  const a = t / 500;
  if (circle) { const gx = Math.cos(a) * 650 * circle, gy = Math.sin(a * 1.7) * 400 * circle, dx = gx - S.queen.x, dy = gy - S.queen.y, l = Math.hypot(dx, dy) || 1; S.moveQueen(dx / l, dy / l); }
  S.step(); S.events.length = 0;
  if (S.camp.state !== 'play') { console.log('state', S.camp.state, S.queen.lastDmg); break; }
  if (t % 1200 === 0) {
    const d = {}; for (const k in S.deaths) { const v = S.deaths[k] - (last[k] || 0); if (v) d[k] = v; } last = { ...S.deaths };
    const old = S.bugs.reduce((s, b) => s + b.age, 0) / S.bugs.length;
    console.log(`${(t / 3600).toFixed(2)}m n=${S.bugs.length} food=${S.food.length} e=${S.avgEnergy.toFixed(1)} age=${old.toFixed(0)} births=${S.counters.births} q=${S.queen.hp.toFixed(0)} | ${TRAIT_KEYS.map(k => k + S.avg[k].toFixed(2)).join(' ')} | ${JSON.stringify(d)}`);
  }
}
