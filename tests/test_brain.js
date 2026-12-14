// Headless check: grow in the grass, then keep the queen circling one boss (stepping out while it winds up).
import { createSim } from '../sim.js';
const [type, inheritP, mins] = [process.argv[2] || 'swamp', +(process.argv[3] ?? 0.01), +(process.argv[4] || 6)];
const S = createSim(); S.cfg.brain.inheritP = inheritP;
const log = []; let learnAt = null, forgets = 0, brave = 0, afraid = 0;
for (let t = 0; t < 60 * 60 * mins; t++) {
  const q = S.queen; let gx, gy;
  if (t < 3600) { gx = Math.cos(t / 300) * 250; gy = Math.sin(t / 300) * 380; }
  else {
    const m = S.mons.filter(m => m.type === type && m.dead === 0).sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y))[0];
    if (m) { const a = t / 200, rr = S.isWarn(m) ? 150 : 70; gx = m.x + Math.cos(a) * rr; gy = m.y + Math.sin(a) * rr; } else { gx = q.x; gy = q.y; }
  }
  const dx = gx - q.x, dy = gy - q.y, l = Math.hypot(dx, dy);
  S.moveQueen(l > 4 ? dx / l : 0, l > 4 ? dy / l : 0); S.step();
  for (const e of S.events) { if (e.type === 'learn' && learnAt === null) learnAt = (t / 60) | 0; if (e.type === 'forget') forgets++; if (e.type === 'brave') brave++; if (e.type === 'afraid') afraid++; }
  S.events.length = 0;
  if ((t + 1) % 3600 === 0) log.push(`${(t + 1) / 60}s n=${S.bugs.length} react=${S.reactEMA.toFixed(2)} bold=${S.boldEMA.toFixed(2)} dodge=${(S.dodgeEMA * 100).toFixed(0)}% mem=${S.memory.length} kills=${S.killsBy[type]} downs=${S.downs}`);
}
const top = Object.entries(S.deaths).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ':' + v).join(' ');
console.log(`[${type} p=${inheritP}] learned at ${learnAt}s, forgot ${forgets}x, brave ${brave}x, afraid ${afraid}x\n  ` + log.join('\n  ') + `\n  deaths ${top}`);
