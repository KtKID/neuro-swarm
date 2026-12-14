// Wasps hunt the swarm and prefer flyers. Whether bugs run from them is up to each bug's brain.
import { rnd, randIn, clamp, TAU } from './util.js';

export function spawnWasps(S, count) {
  const W = S.cfg.world;
  for (let i = 0; i < count; i++) S.wasps.push({ x: randIn(0, W.halfW), y: randIn(-W.halfH, W.halfH), a: rnd() * TAU, cd: 0, state: '游荡', kills: 0 });
}

export function stepWasps(S) {
  const C = S.cfg, P = C.wasps, W = C.world;
  for (const p of S.wasps) {
    if (p.cd > 0) p.cd--;
    let tb = null, best = Infinity, td = 0;
    if (p.cd === 0) for (const b of S.bugs) {
      if (b.dead) continue;
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d > P.senseR) continue;
      const score = d / (1 + b.g.wing * P.flyerPreference);   // flyers look closer than they are
      if (score < best) { best = score; tb = b; td = d; }
    }
    let ax, ay;
    if (tb) {
      p.state = '追击'; ax = tb.x - p.x; ay = tb.y - p.y;
      if (td < P.catchR) {
        const g = tb.g, chance = Math.min(P.maxCatch, P.catchBase * (1 - g.spd) ** 2 * (1 - g.shell * P.shellRelief) * (1 + g.wing * P.flyerCatch));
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
