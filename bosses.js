// Bosses. Rock and swamp bosses attack in bursts: wind up for warnFrames, then hit random bugs in reach.
// The ice boss has a constant frost aura instead. Every boss can be bitten by bugs and the queen.
import { rnd, randIn, dist, clamp, shuffleInPlace, TAU } from './util.js';
import { BOSS_NAMES, BOSS_DROP } from './config.js';
import { queenStats } from './queen.js';

const TYPES = ['rock', 'ice', 'swamp'];

function respawnAt(C, m) { const s = C.bosses[m.type].spawn; m.x = randIn(s[0], s[1]); m.y = randIn(s[2], s[3]); }
function revive(C, m) {
  const K = C.bosses;
  m.lvl++; m.maxHp = K.hpBase + m.lvl * K.hpPerLvl; m.hp = m.maxHp; m.dead = 0;
  m.r = K.baseR + Math.min(K.rMaxBonus, m.lvl * K.rPerLvl); m.cd = K.firstCd;
}

export function spawnBosses(S) {
  const C = S.cfg; let id = 0;
  for (const type of TYPES) for (let i = 0; i < C.bosses.perType; i++) {
    const m = { id: id++, type, name: BOSS_NAMES[type], x: 0, y: 0, hp: 0, maxHp: 0, r: C.bosses.startR, lvl: 0, dead: 0, cd: 0, a: rnd() * TAU, bit: 0, lastHits: 0, lastWarned: 0, lastDodged: 0 };
    respawnAt(C, m); revive(C, m); S.mons.push(m);
  }
}

export const isWarn = (C, m) => m.type !== 'ice' && m.dead === 0 && m.cd <= C.bosses.warnFrames;

function moveFrog(S, m) {
  const K = S.cfg.bosses.swamp, q = S.queen, qd = dist(q.x, q.y, m.x, m.y);
  let ax = Math.cos(m.a), ay = Math.sin(m.a);
  if (q.down === 0 && qd < K.huntR) { ax = (q.x - m.x) / qd; ay = (q.y - m.y) / qd; } else m.a += (rnd() - 0.5) * K.wander;
  const sp = isWarn(S.cfg, m) ? K.windSpeed : K.speed;
  m.x = clamp(m.x + ax * sp, K.bounds[0], K.bounds[1]); m.y = clamp(m.y + ay * sp, K.bounds[2], K.bounds[3]);
}

function burstAttack(S, m) {
  const C = S.cfg, K = C.bosses, T = K[m.type], R2 = m.r + K.attackReach, lv = 1 + m.lvl * K.lvlMul;
  m.cd--;
  if (m.cd === K.warnFrames) for (const b of S.bugs) if (dist(b.x, b.y, m.x, m.y) < R2) b.warnBy = m.id;
  if (m.cd > 0) return;
  m.cd = T.period;
  const near = shuffleInPlace(S.bugs.filter(b => !b.dead && dist(b.x, b.y, m.x, m.y) < R2));
  const hits = Math.ceil(near.length * K.hitFrac);
  for (let i = 0; i < hits; i++) {
    const b = near[i];
    if (m.type === 'rock' && rnd() < b.g.shell * T.shellSave) continue;
    b.dead = m.type === 'rock' ? 'rockStomp' : 'frogBite';
  }
  const q = S.queen;
  if (q.down === 0 && dist(q.x, q.y, m.x, m.y) < R2) {
    const st = queenStats(C, S.avg), base = m.type === 'swamp' ? T.queenDmg * (1 - S.avg.spd) : T.queenDmg;
    q.hp -= base * (1 - st.armor) * lv; q.hurt = K.queenHurtFrames;
  }
  // who was warned, and who got out in time: the survivors' brains go into the queen's memory
  let warned = 0, ok = 0;
  for (const b of S.bugs) if (b.warnBy === m.id) {
    warned++;
    if (!b.dead && dist(b.x, b.y, m.x, m.y) >= R2) { ok++; S.remember(b.w); }
    b.warnBy = -1;
  }
  m.lastHits = hits; m.lastWarned = warned; m.lastDodged = ok;
  if (warned >= K.minWarned) S.recordDodge(ok / warned);
  S.events.push({ type: m.type === 'swamp' ? 'snap' : 'stomp', x: m.x, y: m.y, r: R2, n: hits });
}

function bittenAndAura(S, m) {
  const C = S.cfg, K = C.bosses, lv = 1 + m.lvl * K.lvlMul;
  const auraR = m.type === 'ice' ? m.r + K.ice.auraR : 0, biteR = m.r + K.biteReach, reach = Math.max(auraR, biteR);
  let biters = 0;
  for (const b of S.bugs) {
    if (b.dead) continue;
    const d = dist(b.x, b.y, m.x, m.y);
    if (d > reach) continue;
    if (m.type === 'ice' && d < auraR && rnd() < K.ice.auraKill * (1 - b.g.fur) ** 2 * lv) { b.dead = 'frost'; continue; }
    if (d < biteR) {   // biting a boss pays, so there is a reason to stay close between attacks
      biters++;
      m.hp -= (K.biteDmgBase + b.g.jaw * K.biteDmgJaw) * (K.biteSizeBase + b.g.size);
      b.e += K.biteEnergyBase + b.g.jaw * K.biteEnergyJaw;
    }
  }
  m.bit = biters;
}

export function stepBosses(S) {
  const C = S.cfg, K = C.bosses;
  for (const m of S.mons) {
    if (m.dead > 0) { if (--m.dead === 0) revive(C, m); continue; }
    if (m.type === 'swamp') moveFrog(S, m);
    if (m.type !== 'ice') burstAttack(S, m);
    bittenAndAura(S, m);
    if (m.hp <= 0) {
      m.dead = K.respawn; S.kills++; S.killsBy[m.type]++;
      const drops = K.dropBase + m.lvl * K.dropPerLvl;
      for (let i = 0; i < drops; i++) { const an = rnd() * TAU, r = rnd() * m.r * K.dropSpread; S.F.add(m.x + Math.cos(an) * r, m.y + Math.sin(an) * r, i % 2 ? 'meat' : BOSS_DROP[m.type]); }
      S.events.push({ type: 'kill', x: m.x, y: m.y, lvl: m.lvl, mtype: m.type, name: m.name });
      respawnAt(C, m);
    }
  }
}
