// Bosses, assembled from config parts (move style, attack style, which traits save a bug).
// Each level has a few minors and one lord; killing the lord clears the level.
import { rnd, randIn, dist, clamp, shuffleInPlace, TAU } from './util.js';
import { terrainAt } from './terrain.js';
import { queenStats } from './queen.js';
import { addDeeds, biteDamage, markBite, canEngage } from './bugs.js';

function pointInWater(S) {
  const water = S.terrain.filter(p => p.type === 'water');
  if (!water.length) return null;
  const p = water.reduce((a, b) => (b.x > a.x ? b : a));   // the patch furthest from the start
  return [p.x, p.y];
}

function placeMinor(S, m) {
  const W = S.cfg.world;
  const K = S.cfg.bosses, A = K.minorArea;
  if (S.cfg.bossKinds[m.kind].move === 'water') { const p = pointInWater(S); if (p) { m.x = p[0] + randIn(-K.waterJitter, K.waterJitter); m.y = p[1] + randIn(-K.waterJitter, K.waterJitter); return; } }
  m.x = randIn(W.halfW * A[0], W.halfW * A[1]); m.y = randIn(-W.halfH * A[2], W.halfH * A[2]);
}

function revive(S, m) {
  const K = S.cfg.bosses, L = K.lord;
  m.lvl++;
  m.maxHp = (K.hpBase + m.lvl * K.hpPerLvl) * S.level.diff * (1 + S.level.layer * K.hpPerLayer) * (m.lord ? L.hpMul : 1);
  m.hp = m.maxHp; m.dead = 0; m.cd = K.firstCd;
  m.r = (K.baseR + Math.min(K.rMaxBonus, m.lvl * K.rPerLvl)) * (m.lord ? L.rMul : 1);
  m.dmgMul = S.level.diff * (m.lord ? L.dmgMul : 1);
}

export function spawnBosses(S) {
  const C = S.cfg, K = C.bosses, kind = S.level.zone.boss, W = C.world, name = C.bossKinds[kind].name;
  let id = 0;
  for (let i = 0; i < K.minorsPerLevel; i++) {
    const m = { id: id++, kind, lord: false, name, x: 0, y: 0, lvl: 0, a: rnd() * TAU, bit: 0, lastHits: 0, lastWarned: 0, lastDodged: 0 };
    placeMinor(S, m); revive(S, m); S.mons.push(m);
  }
  const lord = { id: id++, kind, lord: true, name: K.lord.prefix + name, x: W.halfW * C.campaign.lordX, y: 0, lvl: K.lord.lvl - 1, a: Math.PI, bit: 0, lastHits: 0, lastWarned: 0, lastDodged: 0 };
  if (C.bossKinds[kind].move === 'water') { const p = pointInWater(S); if (p) { lord.x = p[0]; lord.y = p[1]; } }
  revive(S, lord); S.mons.push(lord); S.lord = lord;
}

export const isWarn = (C, m) => C.bossKinds[m.kind].attack === 'burst' && m.dead === 0 && m.cd <= C.bosses.warnFrames;

function move(S, m) {
  const C = S.cfg, K = C.bossKinds[m.kind], W = C.world, q = S.queen;
  if (K.move === 'static') return;
  // pick a heading, then turn toward it at a limited rate (no snapping or spinning in place)
  const qd = dist(q.x, q.y, m.x, m.y);
  let want = m.a + (rnd() - 0.5) * C.bosses.wanderTurn;
  if ((K.move === 'hunt' || K.move === 'water') && qd < K.huntR) want = Math.atan2(q.y - m.y, q.x - m.x);
  if (m.blocked > 0) { m.blocked--; want = m.escape; }   // just hit an edge: head back the way it came for a while
  let d = want - m.a; d = Math.atan2(Math.sin(d), Math.cos(d));
  m.a += Math.max(-C.bosses.turnRate, Math.min(C.bosses.turnRate, d));
  const sp = (isWarn(C, m) ? C.bosses.windSlow : 1) * K.speed, ax = Math.cos(m.a), ay = Math.sin(m.a);
  const nx = m.x + ax * sp, ny = m.y + ay * sp;
  const out = nx < -W.halfW + m.r || nx > W.halfW - m.r || ny < -W.halfH + m.r || ny > W.halfH - m.r;
  const dry = K.move === 'water' && (() => { const p = terrainAt(S, nx, ny); return !p || p.type !== 'water'; })();
  if (out || dry) { if (!m.blocked) { m.blocked = C.bosses.blockedFrames; m.escape = m.a + Math.PI; } return; }
  m.x = nx; m.y = ny;
}

// A hit bug survives if a listed attribute saves it (chance = attribute × mul); flyers may dodge ground stomps.
const saved = (KD, at) => (at.fly && KD.flierDodge && rnd() < KD.flierDodge) || KD.saves.some(([a, mul]) => rnd() < at[a] * mul);
const queenFactor = (KD, at) => KD.saves.reduce((f, [a, mul]) => f * (1 - at[a] * mul), at.fly && KD.flierDodge ? 1 - KD.flierDodge : 1);

function burst(S, m) {
  const C = S.cfg, K = C.bosses, KD = C.bossKinds[m.kind], L = K.lord;
  const R2 = m.r + K.attackReach * (m.lord ? L.reachMul : 1), lv = (1 + m.lvl * K.lvlMul) * m.dmgMul;
  m.cd--;
  if (m.cd === K.warnFrames) for (const b of S.bugs) if (dist(b.x, b.y, m.x, m.y) < R2) b.warnBy = m.id;
  if (m.cd > 0) return;
  m.cd = Math.round(KD.period * (m.lord ? L.periodMul : 1));
  const near = shuffleInPlace(S.bugs.filter(b => !b.dead && dist(b.x, b.y, m.x, m.y) < R2));
  const hits = Math.ceil(near.length * K.hitFrac);
  for (let i = 0; i < hits; i++) { const b = near[i]; if (!saved(KD, b.at)) b.dead = 'boss:' + m.kind; }
  const q = S.queen;
  if (dist(q.x, q.y, m.x, m.y) < R2) {
    const st = queenStats(C, S.avgAt);
    q.hp -= KD.queenDmg * lv * (1 - st.armor) * queenFactor(KD, S.avgAt); q.hurt = K.queenHurtFrames;
  }
  // who was warned and got out in time: their brains go into the queen's memory, and they earn deeds
  let warned = 0, ok = 0;
  for (const b of S.bugs) if (b.warnBy === m.id) {
    warned++;
    if (!b.dead && dist(b.x, b.y, m.x, m.y) >= R2) { ok++; S.remember(b.w); addDeeds(S, b, C.elites.deedDodge); }
    b.warnBy = -1;
  }
  m.lastHits = hits; m.lastWarned = warned; m.lastDodged = ok;
  if (warned >= K.minWarned) S.rec.dodge(ok / warned);
  S.events.push({ type: 'attack', kind: m.kind, x: m.x, y: m.y, r: R2, n: hits });
}

function bitten(S, m) {
  const C = S.cfg, K = C.bosses, KD = C.bossKinds[m.kind], E = C.elites, lv = 1 + m.lvl * K.lvlMul;
  const auraR = KD.attack === 'aura' ? m.r + KD.auraR : 0, biteR = m.r + K.biteReach, reach = Math.max(auraR, biteR);
  // only as many bugs as fit around its edge can bite at once
  const maxBiters = Math.floor(TAU * biteR / K.biteSpacing);
  let biters = 0;
  for (const b of S.bugs) {
    if (b.dead) continue;
    const d = dist(b.x, b.y, m.x, m.y);
    if (d > reach) continue;
    if (auraR && d < auraR && rnd() < KD.auraKill * (1 - b.g.fur) ** 2 * lv * m.dmgMul) { b.dead = 'frost'; continue; }
    if (d < biteR && biters < maxBiters && canEngage(C, m, b)) {   // biting a boss pays, so there is a reason to stay close between attacks
      biters++;
      const dmg = biteDamage(C, b);
      m.hp -= dmg; m.dmgAcc = (m.dmgAcc || 0) + dmg;
      markBite(S, b, m.x, m.y);
      b.e += dmg * K.biteEnergy;
      b.bitBoss = m.id;
      addDeeds(S, b, E.deedBite);
    }
  }
  m.bit = biters;
}

export function stepBosses(S) {
  const C = S.cfg, K = C.bosses;
  for (const m of S.mons) {
    if (m.dead > 0) { if (!m.lord && --m.dead === 0) { placeMinor(S, m); revive(S, m); } continue; }
    move(S, m);
    if (C.bossKinds[m.kind].attack === 'burst') burst(S, m);
    bitten(S, m);
    if (m.hp <= 0) {
      m.dead = K.respawn; S.kills++;
      for (const b of S.bugs) if (b.bitBoss === m.id && !b.dead) addDeeds(S, b, C.elites.deedKill);
      const drops = (K.dropBase + m.lvl * K.dropPerLvl) * (m.lord ? K.lord.dropMul : 1);
      const dropKind = S.level.zone.food[0].kind;
      for (let i = 0; i < drops; i++) { const an = rnd() * TAU, r = rnd() * m.r * K.dropSpread; S.F.add(m.x + Math.cos(an) * r, m.y + Math.sin(an) * r, i % 2 ? 'meat' : dropKind); }
      S.events.push({ type: 'kill', x: m.x, y: m.y, lvl: m.lvl, name: m.name, lord: m.lord });
      if (m.lord) S.camp.onLordKilled(m);
    }
  }
}
