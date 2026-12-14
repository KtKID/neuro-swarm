// Swamp predators: chase the nearest bug that is inside the swamp, give up on bugs outside it.
import { rnd, randIn, clamp, TAU } from './util.js';
import { zoneAt } from './world.js';

export function spawnPredators(S) {
  const P = S.cfg.predators, s = P.spawn;
  for (let i = 0; i < P.count; i++) S.preds.push({ x: randIn(s[0], s[1]), y: randIn(s[2], s[3]), a: rnd() * TAU, cd: 0, state: '游荡', kills: 0 });
}

export function stepPredators(S) {
  const C = S.cfg, P = C.predators, W = C.world;
  for (const p of S.preds) {
    if (p.cd > 0) p.cd--;
    let tb = null, td = P.senseR;
    if (p.cd === 0) for (const b of S.bugs) {
      if (b.dead || zoneAt(C, b.x, b.y) !== 'swamp') continue;     // only hunt inside its own zone
      const d = Math.hypot(b.x - p.x, b.y - p.y); if (d < td) { td = d; tb = b; }
    }
    let ax, ay;
    if (tb) {
      p.state = '追击'; ax = tb.x - p.x; ay = tb.y - p.y;
      if (td < P.catchR) {
        if (rnd() < P.catchBase * (1 - tb.g.spd) ** 2 * (1 - tb.g.shell * P.shellRelief)) { tb.dead = 'predator'; p.kills++; p.cd = P.cdHit; }
        else p.cd = P.cdMiss;
      }
    } else { p.state = p.cd > 0 ? '冷却' : '游荡'; p.a += (rnd() - 0.5) * P.wander; ax = Math.cos(p.a); ay = Math.sin(p.a); }
    if (p.x < P.leashX) ax += P.leashPush;
    if (p.y < P.leashY) ay += P.leashPush;
    const l = Math.hypot(ax, ay) || 1;
    p.x = clamp(p.x + ax / l * P.speed, W.eastEdgeX, W.halfW);
    p.y = clamp(p.y + ay / l * P.speed, 0, W.halfH);
    p.a = Math.atan2(ay, ax);
  }
}
