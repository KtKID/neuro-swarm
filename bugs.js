// The swarm: each bug follows the queen, eats, flees predators, and lets its brain react to bosses.
// Reproduction copies genes and brain with mutation; deaths are tagged with a cause for the debug panel.
import { rnd, gauss, clamp, clamp01, dist, pick, TAU } from './util.js';
import { TRAITS } from './config.js';
import { zoneAt } from './world.js';
import { randomBrain, mutateBrain, think } from './brain.js';

export function newBug(S, x, y, g, gen, e, w) {
  const SW = S.cfg.swarm;
  return {
    x, y, vx: 0, vy: 0, a: rnd() * TAU, e, g, gen, age: 0,
    w: w || randomBrain(S.cfg.brain), warnBy: -1,
    life: SW.lifeMin + rnd() * SW.lifeRand,
    oa: rnd() * TAU, or: Math.sqrt(rnd()),        // this bug's slot in the formation around the queen
    lastIn: null, lastOut: null,
  };
}

export function spawnStartingSwarm(S) {
  const C = S.cfg, SW = C.swarm, G = C.genes;
  for (let i = 0; i < SW.startCount; i++) {
    const g = {}; for (const k of TRAITS) g[k] = clamp01(G.ancestor[k] + gauss() * G.startSpread);
    S.bugs.push(newBug(S, (rnd() - 0.5) * SW.startSpread, (rnd() - 0.5) * SW.startSpread, g, 0, SW.startEnergy));
  }
}

function nearestBurstBoss(S, b) {
  let bm = null, bd = S.cfg.brain.senseR;
  for (const m of S.mons) { if (m.dead > 0 || m.type === 'ice') continue; const d = dist(b.x, b.y, m.x, m.y); if (d < bd) { bd = d; bm = m; } }
  return [bm, bd];
}

export function stepBugs(S) {
  const C = S.cfg, SW = C.swarm, G = C.genes, B = C.brain, P = C.predators, Z = C.zones, W = C.world;
  const q = S.queen, tx = q.x, ty = q.y;
  const n = S.bugs.length, R = SW.formBase + SW.formPerSqrt * Math.sqrt(n), born = [];
  S.formR = R;
  for (const b of S.bugs) {
    const g = b.g; b.age++;
    let sp = SW.baseSpeed, fled = false;
    // 1. follow the queen (harder while the player leads a charge into a boss)
    b.oa += SW.formSpin;
    const gx = tx + Math.cos(b.oa) * b.or * R - b.x, gy = ty + Math.sin(b.oa) * b.or * R - b.y;
    const gl = Math.hypot(gx, gy) || 1;
    let w = S.charge ? Math.min(SW.chargeFollowMax, gl / SW.chargeFollowDist) : Math.min(SW.followMax, gl / SW.followDist);
    const stray = dist(tx, ty, b.x, b.y) > R + SW.strayExtra;
    if (stray) { w = SW.strayPull; sp = SW.straySpeed; }
    let dx = gx / gl * w, dy = gy / gl * w;
    // 2. eat nearby food
    const fi = stray ? -1 : S.F.nearest(b.x, b.y, SW.foodSense);
    if (fi >= 0) {
      const f = S.food[fi], fx = f.x - b.x, fy = f.y - b.y, fl = Math.hypot(fx, fy) || 1;
      dx += fx / fl * SW.foodPull; dy += fy / fl * SW.foodPull;
      if (fl < SW.eatDist) { f.gone = true; b.e += f.kind === 'nut' ? f.v * (C.food.nutJawBase + g.jaw * C.food.nutJawMul) : f.v; }
    }
    // 3. flee predators (fixed reflex)
    for (const p of S.preds) {
      const px = b.x - p.x, py = b.y - p.y, pd = Math.hypot(px, py);
      if (pd < P.fleeR) { const pl = pd || 1; dx += px / pl * P.fleePush; dy += py / pl * P.fleePush; fled = true; }
    }
    if (fled) sp = SW.baseSpeed + g.spd * P.fleeSpeedMul;
    // 4. brain: reacts to the nearest boss that attacks in bursts
    const [bm, bd] = nearestBurstBoss(S, b);
    const warn = bm && S.isWarn(bm) ? 1 : 0, prox = bm ? 1 - bd / B.senseR : 0;
    const inp = [prox, warn, prox * warn, Math.min(1, b.e / B.energyNorm), bm ? (dist(tx, ty, bm.x, bm.y) - bd) / B.queenNorm : 0];
    const out = think(b.w, inp), push = out[0], sprint = out[1];
    b.lastIn = inp; b.lastOut = out;
    if (bm) {
      const ux = (b.x - bm.x) / (bd || 1), uy = (b.y - bm.y) / (bd || 1);
      dx += ux * push * B.pushWeight; dy += uy * push * B.pushWeight;
      if (bd < bm.r + B.behaviorR) S.recordBehavior(warn, push);
    }
    sp += sprint * (B.sprintBase + g.spd * B.sprintSpdMul);
    // 5. move
    dx += (rnd() - 0.5) * SW.jitter; dy += (rnd() - 0.5) * SW.jitter;
    const dl = Math.hypot(dx, dy) || 1;
    b.vx += (dx / dl * sp - b.vx) * SW.steerLerp; b.vy += (dy / dl * sp - b.vy) * SW.steerLerp;
    b.x = clamp(b.x + b.vx, -W.halfW, W.halfW); b.y = clamp(b.y + b.vy, -W.halfH, W.halfH);
    if (b.vx || b.vy) b.a = Math.atan2(b.vy, b.vx);
    // 6. energy: every trait costs upkeep; zones add their own hazards
    const z = zoneAt(C, b.x, b.y); b.zone = z;
    let cost = G.baseCost + G.upkeep * (g.spd + g.size + g.jaw + g.shell + (z === 'ice' ? G.furUpkeepInIce : 1) * g.fur);
    if (z === 'ice') cost += Z.coldDrain * (1 - g.fur) ** 2 * (1 - Z.coldSizeRelief * g.size);
    if (z === 'swamp' && rnd() < Z.ambushRate * (1 - g.spd) ** 2) { b.dead = 'ambush'; S.events.push({ type: 'ambush', x: b.x, y: b.y }); }
    if (z === 'rock' && rnd() < Z.crushRate * (1 - g.shell) ** 2) { b.dead = 'crush'; S.events.push({ type: 'crush', x: b.x, y: b.y }); }
    b.e -= cost + B.sprintCost * sprint;
    // 7. reproduce
    if (b.e > G.splitEnergy) {
      b.e /= 2;
      const cg = {}; for (const k of TRAITS) cg[k] = clamp01(g[k] + gauss() * G.mutation);
      // most children inherit the parent's brain; a few inherit one the queen remembers from a bug that dodged
      const fromMemory = S.memory.length && rnd() < B.inheritP;
      const c = newBug(S, b.x, b.y, cg, b.gen + 1, b.e, mutateBrain(fromMemory ? pick(S.memory) : b.w, B));
      if (fromMemory) S.counters.inherited++;
      S.counters.births++;
      if (c.gen > S.maxGen) S.maxGen = c.gen;
      if (n + born.length >= SW.cap) { const v = pick(S.bugs); if (!v.dead) v.dead = 'replaced'; }
      born.push(c);
    }
  }
  return born;
}

// Remove the dead (counting causes) and keep a minimum swarm alive so a run never ends on an empty screen.
export function cullAndRescue(S, born) {
  const C = S.cfg, SW = C.swarm, G = C.genes, q = S.queen;
  const alive = [];
  for (const b of S.bugs) {
    let cause = b.dead || (b.e <= 0 ? 'starve' : b.age >= b.life ? 'old' : null);
    if (!cause) { alive.push(b); continue; }
    S.deaths[cause] = (S.deaths[cause] || 0) + 1;
    if (cause === 'starve') S.starveZone[b.zone] = (S.starveZone[b.zone] || 0) + 1;
  }
  S.bugs = alive.concat(born);
  while (S.bugs.length < SW.rescueMin) {
    const p = alive.length ? pick(alive) : null;
    const g = {}; for (const k of TRAITS) g[k] = clamp01((p ? p.g[k] : G.ancestor[k]) + gauss() * G.rescueMutation);
    S.bugs.push(newBug(S, q.x + (rnd() - 0.5) * SW.rescueSpread, q.y + (rnd() - 0.5) * SW.rescueSpread, g, p ? p.gen : 0, SW.startEnergy, p ? mutateBrain(p.w, C.brain) : null));
    S.counters.rescued++;
  }
}
