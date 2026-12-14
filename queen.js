// The queen is the swarm's average genome made flesh: each trait sets one of her stats.
import { rnd, clamp, dist } from './util.js';
import { zoneAt } from './world.js';
import { TRAIT_NAMES } from './config.js';

export function queenStats(C, a) {
  const Q = C.queen;
  return {
    speed: Q.baseSpeed + a.spd * Q.spdSpeed,
    maxHp: Q.baseHp + a.size * Q.sizeHp,
    bite: (Q.biteBase + a.jaw * Q.biteJaw) * (Q.biteSizeBase + a.size),
    cold: a.fur,
    armor: Q.armorPerShell * a.shell,
  };
}

// Human-readable formulas with the live numbers, for the debug panel.
export function queenFormulas(C, a) {
  const Q = C.queen, s = queenStats(C, a), f = v => v.toFixed(2);
  return [
    ['移速', `${Q.baseSpeed} + ${TRAIT_NAMES.spd} ${f(a.spd)} × ${Q.spdSpeed}`, f(s.speed)],
    ['血量上限', `${Q.baseHp} + ${TRAIT_NAMES.size} ${f(a.size)} × ${Q.sizeHp}`, s.maxHp.toFixed(0)],
    ['咬合/帧', `(${Q.biteBase} + ${TRAIT_NAMES.jaw} ${f(a.jaw)} × ${Q.biteJaw}) × (${Q.biteSizeBase} + ${TRAIT_NAMES.size} ${f(a.size)})`, s.bite.toFixed(3)],
    ['耐寒', `= ${TRAIT_NAMES.fur}`, f(s.cold)],
    ['护甲', `${Q.armorPerShell} × ${TRAIT_NAMES.shell} ${f(a.shell)}`, f(s.armor)],
  ];
}

export function moveQueen(S, ix, iy) {
  const q = S.queen, W = S.cfg.world, pad = S.cfg.queen.boundsPad;
  if (q.down > 0) return;
  const sp = queenStats(S.cfg, S.avg).speed;
  q.x = clamp(q.x + ix * sp, -W.halfW + pad, W.halfW - pad);
  q.y = clamp(q.y + iy * sp, -W.halfH + pad, W.halfH - pad);
  if (ix || iy) q.a = Math.atan2(iy, ix);
}

export function stepQueen(S) {
  const C = S.cfg, Q = C.queen, q = S.queen, st = queenStats(C, S.avg), a = S.avg;
  q.maxHp = st.maxHp; if (q.hurt > 0) q.hurt--;
  if (q.down > 0) {
    if (--q.down === 0) { q.x = 0; q.y = 0; q.hp = q.maxHp; S.events.push({ type: 'queenUp' }); }
    return;
  }
  const z = zoneAt(C, q.x, q.y);
  const dmg = {};
  const add = (k, v) => { if (v > 0) dmg[k] = (dmg[k] || 0) + v; };
  q.hp = Math.min(q.maxHp, q.hp + (z === 'grass' ? Q.regenGrass : Q.regenElse));
  if (z === 'ice') add('寒冷', Q.coldDmg * (1 - st.cold) ** 2);
  if (z === 'swamp' && rnd() < Q.ambushRate * (1 - a.spd) ** 2) add('伏击', Q.ambushDmg * (1 - st.armor));
  if (z === 'rock' && rnd() < Q.crushRate * (1 - a.shell) ** 2) add('落石', Q.crushDmg * (1 - st.armor));
  for (const p of S.preds) if (dist(p.x, p.y, q.x, q.y) < Q.predR) add('捕食者', Q.predDmg * (1 - st.armor));
  for (const m of S.mons) {
    if (m.dead > 0) continue;
    const d = dist(m.x, m.y, q.x, q.y), lv = 1 + m.lvl * Q.levelDmgMul;
    if (d < m.r + Q.biteReach) { m.hp -= st.bite; if (m.type === 'rock') add('贴身岩甲兽', Q.rockContactDmg * (1 - st.armor) * lv); }
    if (m.type === 'ice' && d < m.r + C.bosses.ice.auraR) add('寒气', Q.frostAuraDmg * (1 - st.cold) ** 2 * lv);
  }
  const total = Object.values(dmg).reduce((s, v) => s + v, 0);
  q.hp -= total; q.lastDmg = dmg; q.zone = z;
  if (total > Q.hurtThreshold) q.hurt = Q.hurtFrames;
  if (q.hp <= 0) {
    q.hp = 0; q.down = Q.downFrames; S.downs++;
    for (const b of S.bugs) if (!b.dead && rnd() < Q.downLossP) b.dead = 'queenDown';
    S.events.push({ type: 'queenDown', x: q.x, y: q.y });
  }
}
