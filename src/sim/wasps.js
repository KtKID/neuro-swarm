// Wasps hunt the swarm and prefer flyers. Bugs that touch a wasp bite it back, so a swarm can kill them.
// Whether bugs run from wasps or stand and fight is up to each bug's brain.
import { rnd, randIn, clamp, dist, TAU } from './util.js';
import { addDeeds, biteDamage, markBite } from './bugs.js';

function place(S, p) {
  const W = S.cfg.world, P = S.cfg.wasps;
  Object.assign(p, { x: randIn(W.halfW * P.spawnMinX, W.halfW), y: randIn(-W.halfH, W.halfH), a: rnd() * TAU, cd: 0, state: '游荡', hp: P.hp, maxHp: P.hp, dead: 0, dmgAcc: 0 });
}

export function spawnWasps(S, count) {
  for (let i = 0; i < count; i++) { const p = { id: i, kills: 0 }; place(S, p); S.wasps.push(p); }
}

// bugs within reach bite the wasp; returns true if it died
function bitten(S, p) {
  const C = S.cfg, P = C.wasps;
  for (const b of S.bugs) {
    if (b.dead || Math.abs(b.x - p.x) > P.biteReach || dist(b.x, b.y, p.x, p.y) > P.biteReach) continue;
    const dmg = biteDamage(C, b);
    p.hp -= dmg; p.dmgAcc += dmg; p.hitAt = S.t; b.bitWasp = p.id;
    markBite(S, b, p.x, p.y);
    addDeeds(S, b, C.elites.deedBite);
  }
  if (p.hp > 0) return false;
  for (const b of S.bugs) if (b.bitWasp === p.id && !b.dead) { addDeeds(S, b, C.elites.deedKill); b.bitWasp = -1; }
  for (let i = 0; i < P.drops; i++) { const an = rnd() * TAU, r = rnd() * 10; S.F.add(p.x + Math.cos(an) * r, p.y + Math.sin(an) * r, 'meat'); }
  S.events.push({ type: 'waspKill', x: p.x, y: p.y });
  S.counters.waspKills = (S.counters.waspKills || 0) + 1;
  p.dead = P.respawn; p.state = '死亡';
  return true;
}

export function stepWasps(S) {
  const C = S.cfg, P = C.wasps, W = C.world;
  for (const p of S.wasps) {
    if (p.dead > 0) { if (--p.dead === 0) place(S, p); continue; }
    if (bitten(S, p)) continue;
    if (p.cd > 0) p.cd--;
    let tb = null, best = Infinity, td = 0;
    if (p.cd === 0) for (const b of S.bugs) {
      if (b.dead) continue;
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d > P.senseR) continue;
      const score = d / (b.at.fly ? 1 + P.flyerPreference : 1);   // flyers look closer than they are
      if (score < best) { best = score; tb = b; td = d; }
    }
    let ax, ay;
    if (tb) {
      p.state = '追击'; ax = tb.x - p.x; ay = tb.y - p.y;
      if (td < P.catchR) {
        const at = tb.at, chance = Math.min(P.maxCatch, P.catchBase * (1 - at.evade) ** 2 * (1 - at.armor * P.shellRelief) * (at.fly ? 1 + P.flyerCatch : 1));
        if (rnd() < chance) { tb.dead = 'wasp'; p.kills++; p.cd = P.cdHit; } else p.cd = P.cdMiss;
      }
    } else { p.state = p.cd > 0 ? '冷却' : '游荡'; p.a += (rnd() - 0.5) * P.wander; ax = Math.cos(p.a); ay = Math.sin(p.a); }
    const l = Math.hypot(ax, ay) || 1;
    p.x = clamp(p.x + ax / l * P.speed, -W.halfW, W.halfW);
    p.y = clamp(p.y + ay / l * P.speed, -W.halfH, W.halfH);
    if (Math.abs(p.x) >= W.halfW || Math.abs(p.y) >= W.halfH) p.a += Math.PI;
    p.a = Math.atan2(ay, ax);
  }
}
