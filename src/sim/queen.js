// The queen is the swarm's average genome made flesh: every trait sets one of her stats.
import { rnd, clamp, dist } from './util.js';
import { terrainAt, vulnerability } from './terrain.js';

export function queenStats(C, a) {
  const Q = C.queen;
  return {
    speed: (Q.baseSpeed + a.spd * Q.spdSpeed) * (1 + a.wing * Q.wingSpeed),
    maxHp: Q.baseHp + a.size * Q.sizeHp,
    bite: (Q.biteBase + a.jaw * Q.biteJaw) * (Q.biteSizeBase + a.size) * C.bosses.biteDmgMul,
    cold: a.fur, armor: Q.armorPerShell * a.shell, heat: a.heat, swim: a.swim, fly: a.wing,
  };
}

// Readable formulas with live numbers, for the debug panel.
export function queenFormulas(C, a) {
  const Q = C.queen, s = queenStats(C, a), f = v => v.toFixed(2), T = C.traits;
  return [
    ['移速', `(${Q.baseSpeed} + ${T.spd.name} ${f(a.spd)} × ${Q.spdSpeed}) × (1 + ${T.wing.name} ${f(a.wing)} × ${Q.wingSpeed})`, f(s.speed)],
    ['血量上限', `${Q.baseHp} + ${T.size.name} ${f(a.size)} × ${Q.sizeHp}`, s.maxHp.toFixed(0)],
    ['咬合/帧', `(${Q.biteBase} + ${T.jaw.name} ${f(a.jaw)} × ${Q.biteJaw}) × (${Q.biteSizeBase} + ${T.size.name} ${f(a.size)}) × ${f(C.bosses.biteDmgMul)}`, s.bite.toFixed(3)],
    ['耐寒', `= ${T.fur.name}`, f(s.cold)],
    ['护甲', `${Q.armorPerShell} × ${T.shell.name} ${f(a.shell)}`, f(s.armor)],
    ['耐热', `= ${T.heat.name}`, f(s.heat)],
    ['水性', `= ${T.swim.name}`, f(s.swim)],
    ['飞行', `= ${T.wing.name}`, f(s.fly)],
  ];
}

export function moveQueen(S, ix, iy) {
  const q = S.queen, C = S.cfg, W = C.world, T = C.terrain, pad = C.queen.boundsPad;
  if (S.camp.state !== 'play') return;
  let sp = queenStats(C, S.avg).speed;
  const p = terrainAt(S, q.x, q.y);
  if (p && p.type === 'water') sp *= T.waterSlow + (1 - T.waterSlow) * Math.max(S.avg.swim, S.avg.wing);
  q.x = clamp(q.x + ix * sp, -W.halfW + pad, W.halfW - pad);
  q.y = clamp(q.y + iy * sp, -W.halfH + pad, W.halfH - pad);
  if (ix || iy) q.a = Math.atan2(iy, ix);
}

export function stepQueen(S) {
  const C = S.cfg, Q = C.queen, H = C.hazards, q = S.queen, st = queenStats(C, S.avg), a = S.avg, zone = S.level.zone;
  q.maxHp = st.maxHp; if (q.hurt > 0) q.hurt--;
  const dmg = {}, add = (k, v) => { if (v > 0) dmg[k] = (dmg[k] || 0) + v; };
  const patch = terrainAt(S, q.x, q.y);
  if (zone.hazard === 'cold') add('寒冷', Q.coldDmg * (1 - a.fur) ** 2 * (1 + a.heat * H.cold.heatPenalty));
  if (zone.hazard === 'heat') add('高温', Q.heatDmg * (1 - a.heat) ** 2 * (1 + a.fur * H.heat.furPenalty));
  if (zone.hazard === 'ambush' && rnd() < Q.ambushRate * (1 - a.spd) ** 2) add('伏击', Q.ambushDmg * (1 - st.armor));
  if (zone.hazard === 'crush' && rnd() < Q.crushRate * (1 - a.shell) ** 2) add('落石', Q.crushDmg * (1 - st.armor));
  if (patch && patch.type === 'water') add('溺水', Q.waterDmg * vulnerability(S, 'water', a));
  if (patch && patch.type === 'lava') add('岩浆', Q.lavaDmg * vulnerability(S, 'lava', a));
  for (const p of S.wasps) if (!p.dead && dist(p.x, p.y, q.x, q.y) < Q.waspR) {
    add('黄蜂', Q.waspDmg * (1 - st.armor));
    const bite = st.bite * C.wasps.queenBiteMul; p.hp -= bite; p.dmgAcc += bite; p.hitAt = S.t;
  }
  for (const m of S.mons) {
    if (m.dead > 0) continue;
    const K = C.bossKinds[m.kind], d = dist(m.x, m.y, q.x, q.y), lv = (1 + m.lvl * Q.levelDmgMul) * m.dmgMul;
    if (d < m.r + Q.biteReach) { m.hp -= st.bite; m.dmgAcc = (m.dmgAcc || 0) + st.bite; if (K.touch) add('贴身' + K.name, Q.touchDmg * (1 - st.armor) * lv); }
    if (K.attack === 'aura' && d < m.r + K.auraR) add('寒气', K.queenAura * (1 - a.fur) ** 2 * lv);
  }
  const safe = !zone.hazard && !patch;
  q.hp = Math.min(q.maxHp, q.hp + (safe ? Q.regenSafe : Q.regenElse));
  const total = Object.values(dmg).reduce((s, v) => s + v, 0);
  q.hp -= total; q.lastDmg = dmg; q.inTerrain = patch ? patch.type : null;
  if (total > Q.hurtThreshold) q.hurt = Q.hurtFrames;
  if (q.hp <= 0) { q.hp = 0; S.camp.onQueenDeath(); }
}
