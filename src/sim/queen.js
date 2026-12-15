// The queen is the swarm's average genome made flesh: every trait sets one of her stats.
import { rnd, clamp, dist } from './util.js';
import { terrainAt, vulnerability } from './terrain.js';

// at = the swarm's average attributes (attrs of the average genome).
export function queenStats(C, at) {
  const Q = C.queen;
  return {
    speed: at.speed * Q.speedMul, maxHp: at.queenHp, bite: at.bite / 60 * Q.biteMul * C.bosses.biteDmgMul,
    armor: at.armor, evade: at.evade, cold: at.cold, hot: at.hot, swim: at.swim, fly: at.fly,
  };
}

// Readable formulas with live numbers, for the debug panel.
export function queenFormulas(C, at) {
  const Q = C.queen, s = queenStats(C, at), f = v => v.toFixed(2), A = C.attrs;
  return [
    ['移速', `${A.speed.name} ${f(at.speed)} × ${Q.speedMul}`, f(s.speed)],
    ['血量上限', `${A.queenHp.name}`, s.maxHp.toFixed(0)],
    ['咬合/秒', `${A.bite.name} ${f(at.bite)} × ${Q.biteMul} × ${f(C.bosses.biteDmgMul)}`, (s.bite * 60).toFixed(2)],
    ['护甲', `= ${A.armor.name}`, f(s.armor)],
    ['抗寒 / 抗热 / 水中', '= 平均属性', `${f(s.cold)} / ${f(s.hot)} / ${f(s.swim)}`],
    ['飞行', '平均翅膀 ≥ 飞行门槛', s.fly ? '是' : '否'],
  ];
}

export function moveQueen(S, ix, iy) {
  const q = S.queen, C = S.cfg, W = C.world, T = C.terrain, pad = C.queen.boundsPad;
  if (S.camp.state !== 'play') return;
  const st = queenStats(C, S.avgAt);
  let sp = st.speed;
  const p = terrainAt(S, q.x, q.y);
  if (p && p.type === 'water' && !st.fly) sp *= T.waterSlow + (1 - T.waterSlow) * st.swim;
  q.x = clamp(q.x + ix * sp, -W.halfW + pad, W.halfW - pad);
  q.y = clamp(q.y + iy * sp, -W.halfH + pad, W.halfH - pad);
  if (ix || iy) q.a = Math.atan2(iy, ix);
}

export function stepQueen(S) {
  const C = S.cfg, Q = C.queen, q = S.queen, st = queenStats(C, S.avgAt), zone = S.level.zone;
  q.maxHp = st.maxHp; if (q.hurt > 0) q.hurt--;
  const dmg = {}, add = (k, v) => { if (v > 0) dmg[k] = (dmg[k] || 0) + v; };
  const patch = terrainAt(S, q.x, q.y);
  if (zone.hazard === 'cold') add('寒冷', Q.coldDmg * (1 - st.cold) ** 2);
  if (zone.hazard === 'heat') add('高温', Q.heatDmg * (1 - st.hot) ** 2);
  if (zone.hazard === 'ambush' && rnd() < Q.ambushRate * (1 - st.evade) ** 2) add('伏击', Q.ambushDmg * (1 - st.armor));
  if (zone.hazard === 'crush' && rnd() < Q.crushRate * (1 - st.armor) ** 2) add('落石', Q.crushDmg * (1 - st.armor));
  if (patch && patch.type === 'water') add('溺水', Q.waterDmg * vulnerability(S, 'water', S.avgAt));
  if (patch && patch.type === 'lava') add('岩浆', Q.lavaDmg * vulnerability(S, 'lava', S.avgAt));
  for (const p of S.wasps) if (!p.dead && dist(p.x, p.y, q.x, q.y) < Q.waspR) {
    add('黄蜂', Q.waspDmg * (1 - st.armor));
    const bite = st.bite * C.wasps.queenBiteMul; p.hp -= bite; p.dmgAcc += bite; p.hitAt = S.t;
  }
  for (const m of S.mons) {
    if (m.dead > 0) continue;
    const K = C.bossKinds[m.kind], d = dist(m.x, m.y, q.x, q.y), lv = (1 + m.lvl * Q.levelDmgMul) * m.dmgMul;
    if (d < m.r + Q.biteReach) { m.hp -= st.bite; m.dmgAcc = (m.dmgAcc || 0) + st.bite; if (K.touch) add('贴身' + K.name, Q.touchDmg * (1 - st.armor) * lv); }
    if (K.attack === 'aura' && d < m.r + K.auraR) add('寒气', K.queenAura * (1 - st.cold) ** 2 * lv);
  }
  const safe = !zone.hazard && !patch;
  q.hp = Math.min(q.maxHp, q.hp + (safe ? Q.regenSafe : Q.regenElse));
  const total = Object.values(dmg).reduce((s, v) => s + v, 0);
  q.hp -= total; q.lastDmg = dmg; q.inTerrain = patch ? patch.type : null;
  if (total > Q.hurtThreshold) q.hurt = Q.hurtFrames;
  if (q.hp <= 0) { q.hp = 0; S.camp.onQueenDeath(); }
}
