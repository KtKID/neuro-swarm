// Headless autoplay: a simple bot player climbs the tower. Prints one line per level and a summary.
// Usage: node tests/play.js [maxMinutes=40] [label] [startZone]
import { createSim } from '../src/sim/sim.js';
import { TRAIT_KEYS } from '../src/config/index.js';

const maxMin = +(process.argv[2] || 40), label = process.argv[3] || '';
const S = createSim();
if (process.argv[4]) { S.camp.zoneKey = process.argv[4]; S.loadLevel(process.argv[4], []); }   // optional: start in this zone
const FPS = 60, GROW = 120, RETREAT_HP = 0.35, HOLD = 1.25;
let levelT = 0, total = 0, retries = 0, mode = 'grow', peak = 0, entry = 0, lastDeaths = {};
const lines = [];
const steerTo = (gx, gy) => { const q = S.queen, dx = gx - q.x, dy = gy - q.y, l = Math.hypot(dx, dy); S.moveQueen(l > 4 ? dx / l : 0, l > 4 ? dy / l : 0); };
const fmt = a => TRAIT_KEYS.map(k => `${k}${a[k].toFixed(2)}`).join(' ');

while (total < maxMin * 60 * FPS) {
  const C = S.camp;
  if (C.state === 'reward') { C.pickUpgrade(C.offers.upgrades[0].id); continue; }
  if (C.state === 'choose') { C.chooseZone(C.choices[0]); levelT = 0; mode = 'grow'; peak = 0; lastDeaths = {}; continue; }
  if (C.state === 'victory') { lines.push('VICTORY'); break; }
  if (C.state === 'dead') {
    retries++; const dd = Object.entries(S.deaths).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k}:${v}`).join(' ');
    lines.push(`  [dead L${C.layer} ${C.zoneKey} after ${(levelT / FPS / 60).toFixed(1)}min, n=${S.bugs.length} peak${peak} mode=${mode}, deaths ${dd}, dmg=${JSON.stringify(Object.fromEntries(Object.entries(S.queen.lastDmg).map(([k, v]) => [k, +v.toFixed(2)])))}]`);
    if (retries > 6) break;
    C.retryLayer(); levelT = 0; mode = 'grow'; peak = 0; continue;
  }
  const q = S.queen, st = S.level.start, lord = S.lord, hpf = q.hp / q.maxHp;
  const want = levelT > FPS * 300 ? GROW * 0.6 : GROW;
  if (mode === 'grow' && S.bugs.length >= want && hpf > 0.7) { mode = 'fight'; entry = S.bugs.length; }
  if (mode === 'fight' && (S.bugs.length < entry * 0.45 || hpf < RETREAT_HP)) mode = 'grow';
  const threat = S.mons.find(m => m.dead === 0 && Math.hypot(m.x - q.x, m.y - q.y) < m.r + 200);
  if (mode === 'grow' && threat) steerTo(q.x + (q.x - threat.x), q.y + (q.y - threat.y));
  else if (mode === 'grow') { const a = levelT / 500; steerTo(st.x + 300 + Math.cos(a) * 280, Math.sin(a * 1.7) * 380); }
  else {
    const m = S.mons.find(m => m.dead === 0 && !m.lord && Math.hypot(m.x - q.x, m.y - q.y) < 200) || lord;
    const reach = m.r + S.cfg.bosses.attackReach * (m.lord ? S.cfg.bosses.lord.reachMul : 1);
    const r = S.isWarn(m) ? reach * HOLD + 20 : m.r + 8, a = levelT / 200;
    steerTo(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r);
  }
  const layer = C.layer, zone = C.zoneKey;
  S.step(); levelT++; total++; peak = Math.max(peak, S.bugs.length);
  if (process.env.TRACE && levelT % 3600 === 0) {
    const d = Object.entries(S.deaths).map(([k, v]) => [k, v - (lastDeaths[k] || 0)]).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4).map(e => e.join(':')).join(' ');
    lastDeaths = { ...S.deaths };
    console.log(`  t=${levelT / 3600}min ${C.zoneKey} n=${S.bugs.length} upkeep=${(S.avgAt.upkeep * 60).toFixed(2)}/s e=${S.avgEnergy.toFixed(1)} gate=${S.gate ? (S.gate.share * 100).toFixed(0) + '%' : '-'} lord ${S.lord.hp.toFixed(0)}/${S.lord.maxHp.toFixed(0)} ${mode} | ${d} | ${TRAIT_KEYS.map(k => k + S.avg[k].toFixed(1)).join(' ')}`);
  }
  for (const e of S.events) {
    if (e.type === 'levelClear') {
      const I = S.inst.state;
      lines.push(`L${layer} ${zone.padEnd(7)} ${(levelT / FPS / 60).toFixed(1)}min n=${S.bugs.length}/peak${peak} elite=${S.eliteCount} gen=${S.maxGen} | ${fmt(S.avg)} | bold${S.inst.bold.toFixed(2)} dodge${S.inst.dodge.toFixed(2)} flee${S.inst.flee.toFixed(2)} avoid${S.inst.avoid.toFixed(2)} [${[I.bold === 1 && '胆量', I.dodge && '躲闪', I.flee && '躲黄蜂', I.avoid && '避险'].filter(Boolean).join(',')}]`);
      const d = Object.entries(S.deaths).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k}:${v}`).join(' ');
      lines.push(`      deaths ${d}`);
    }
  }
  S.events.length = 0;
}
console.log(`== run ${label}: ${(total / FPS / 60).toFixed(1)}min, layer ${S.camp.layer}, lords ${S.runStats.lords}, retries ${retries}, state ${S.camp.state}\n` + lines.join('\n'));
if (S.camp.state === 'play') console.log(`  now: ${S.camp.zoneKey} n=${S.bugs.length} lord hp ${S.lord.hp.toFixed(0)}/${S.lord.maxHp.toFixed(0)} queen ${S.queen.hp.toFixed(0)}/${S.queen.maxHp.toFixed(0)}`);
