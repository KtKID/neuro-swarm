// The swarm. Fixed rules only cover what the player commands (follow the queen) and eating.
// Every reaction to danger comes from the bug's own evolved brain; every body trait is a gene.
import { rnd, gauss, clamp, clamp01, dist, pick, TAU } from './util.js';
import { TRAIT_KEYS } from '../config/index.js';
import { terrainAt, senseHazard, vulnerability } from './terrain.js';
import { randomBrain, mutateBrain, think, OUT, NO } from './brain.js';

// Damage one bug deals per frame when it bites something (bosses and wasps alike).
export function biteDamage(C, b) {
  const K = C.bosses;
  return (K.biteDmgBase + b.g.jaw * K.biteDmgJaw) * (K.biteSizeBase + b.g.size) * K.biteDmgMul * (b.elite ? C.elites.biteMul : 1);
}
// Remember what a bug is biting this frame, for the bite animation.
export function markBite(S, b, tx, ty) { b.biteAt = S.t; b.biteX = tx; b.biteY = ty; }

// Gate: some bosses can only be fought by bugs whose gene reaches a threshold. Everyone else is held at the ring.
export const gateOf = (C, m) => C.bossKinds[m.kind].gate || null;
export const canEngage = (C, m, b) => { const gt = gateOf(C, m); return !gt || b.g[gt.trait] >= gt.min; };
export const gateRadius = (C, m) => m.r + C.bossKinds[m.kind].auraR;

export function lifespan(C, g) {
  const SW = C.swarm, G = C.genes;
  return (SW.lifeMin + rnd() * SW.lifeRand) * (1 + g.life * G.lifeGeneMul) * (1 - g.fecund * G.fecundLifeCut);
}
export const splitThreshold = (C, g) => Math.max(C.genes.splitMin, C.genes.splitEnergy * (1 - g.fecund * C.genes.fecundSplitCut) + g.life * C.genes.lifeSplitAdd);

export function newBug(S, x, y, g, gen, e, w) {
  const life = lifespan(S.cfg, g);
  return {
    x, y, vx: 0, vy: 0, a: rnd() * TAU, e, g, gen, age: 0, life, baseLife: life,
    w: w || randomBrain(S.cfg.brain), out: new Array(NO).fill(0), lastIn: null,
    warnBy: -1, deeds: 0, elite: false, zone: null,
    oa: rnd() * TAU, or: Math.sqrt(rnd()),        // this bug's slot in the formation around the queen
    u: rnd(),                                     // fixed lottery number: decides who joins a siege first
  };
}

export function mutantOf(S, parent, x, y, mutation) {
  const C = S.cfg, g = {};
  for (const k of TRAIT_KEYS) g[k] = clamp01((parent ? parent.g[k] : C.traits[k].ancestor) + gauss() * mutation);
  return newBug(S, x, y, g, parent ? parent.gen + 1 : 0, C.swarm.startEnergy, parent ? mutateBrain(parent.w, C.brain) : null);
}

// Deeds: surviving a boss attack, biting bosses, being there for a kill. Enough deeds make an elite.
export function addDeeds(S, b, n) {
  const E = S.cfg.elites;
  b.deeds += n;
  const cap = b.baseLife * E.lifeCapMul;
  if (!b.elite && b.deeds >= E.deedsToPromote) {
    b.elite = true; b.life = Math.min(cap, b.life + E.lifeBonus); S.counters.promoted++;
    if (S.counters.promoted === 1) S.events.push({ type: 'firstElite' });
  } else if (b.elite) b.life = Math.min(cap, b.life + E.lifePerDeed * n);
}

function nearestBurstBoss(S, b, range) {
  let bm = null, bd = range;
  for (const m of S.mons) {
    if (m.dead > 0 || S.cfg.bossKinds[m.kind].attack !== 'burst') continue;
    const d = dist(b.x, b.y, m.x, m.y); if (d < bd) { bd = d; bm = m; }
  }
  return [bm, bd];
}
function nearestWasp(S, b, range) {
  let bw = null, bd = range;
  for (const p of S.wasps) { const d = dist(b.x, b.y, p.x, p.y); if (d < bd) { bd = d; bw = p; } }
  return [bw, bd];
}

export function stepBugs(S) {
  const C = S.cfg, SW = C.swarm, G = C.genes, B = C.brain, T = C.terrain, H = C.hazards, W = C.world, TR = C.traits;
  const zone = S.level.zone, q = S.queen, tx = q.x, ty = q.y;
  const n = S.bugs.length, R = SW.formBase + SW.formPerSqrt * Math.sqrt(n), born = [];
  const inp = new Array(7);
  S.formR = R;
  const gated = S.mons.filter(m => !m.dead && C.bossKinds[m.kind].gate);
  for (const b of S.bugs) {
    const g = b.g; b.age++;
    // 1. follow the queen: the player's command. When she charges a monster, the formation wraps around it
    //    (the attack order); whether a bug holds its ground during a wind-up is still up to its brain.
    b.oa += SW.formSpin;
    const ct = S.chargeTarget && b.u < S.siegeShare && canEngage(C, S.chargeTarget, b) ? S.chargeTarget : null, cx = ct ? ct.x : tx, cy = ct ? ct.y : ty;
    const slot = ct ? ct.r + SW.chargeRing + b.or * SW.chargeDepth : b.or * R;
    const gx = cx + Math.cos(b.oa) * slot - b.x, gy = cy + Math.sin(b.oa) * slot - b.y;
    const gl = Math.hypot(gx, gy) || 1;
    let w = ct ? Math.min(SW.chargeFollowMax, gl / SW.chargeFollowDist) : Math.min(SW.followMax, gl / SW.followDist);
    const stray = dist(cx, cy, b.x, b.y) > (ct ? ct.r + SW.chargeRing + SW.chargeDepth : R) + SW.strayExtra;
    // cruising speed always keeps up with the queen, so legs are not taxed just because she got faster
    let sp = Math.max(SW.baseSpeed, S.qSpeed * SW.keepUp);
    if (stray) { w = SW.strayPull; sp = Math.max(SW.straySpeed, S.qSpeed * SW.keepUp * SW.strayBoost); }
    let dx = gx / gl * w, dy = gy / gl * w;
    // 2. eat nearby food (its worth depends on the genome: nuts need jaws, algae needs swimming...)
    // food behind a gate this bug can't pass doesn't count: it won't push against the ring for nothing
    const skip = gated.length ? f => gated.some(m => !canEngage(C, m, b) && Math.hypot(f.x - m.x, f.y - m.y) < gateRadius(C, m)) : null;
    const fi = stray ? -1 : S.F.nearest(b.x, b.y, SW.foodSense, skip);
    if (fi >= 0) {
      const f = S.food[fi], fx = f.x - b.x, fy = f.y - b.y, fl = Math.hypot(fx, fy) || 1;
      dx += fx / fl * SW.foodPull; dy += fy / fl * SW.foodPull;
      if (fl < SW.eatDist) { S.F.eat(f); b.e += S.F.value(f.kind, g); }
    }
    // 3. the brain sees bosses, wasps and dangerous ground, and decides how to react
    const [bm, bd] = nearestBurstBoss(S, b, B.senseR);
    const [bw, wd] = nearestWasp(S, b, B.waspSenseR);
    const [hp, hz] = senseHazard(S, b.x, b.y, g, B.hazardSenseR);
    const warn = bm && S.isWarn(bm) ? 1 : 0, prox = bm ? 1 - bd / B.senseR : 0;
    inp[0] = prox; inp[1] = warn; inp[2] = prox * warn; inp[3] = Math.min(1, b.e / B.energyNorm);
    inp[4] = bm ? (dist(tx, ty, bm.x, bm.y) - bd) / B.queenNorm : 0;
    inp[5] = bw ? 1 - wd / B.waspSenseR : 0; inp[6] = hz;
    const out = think(b.w, inp, b.out); b.lastIn = inp.slice();
    if (bm) {
      const ux = (b.x - bm.x) / (bd || 1), uy = (b.y - bm.y) / (bd || 1);
      dx += ux * out[OUT.boss] * B.bossPush; dy += uy * out[OUT.boss] * B.bossPush;
      if (bd < bm.r + B.behaviorR) S.rec.boss(warn, out[OUT.boss]);
    }
    if (bw) { const ux = (b.x - bw.x) / (wd || 1), uy = (b.y - bw.y) / (wd || 1); dx += ux * out[OUT.wasp] * B.waspPush; dy += uy * out[OUT.wasp] * B.waspPush; S.rec.wasp(out[OUT.wasp]); }
    if (hp) {
      const hd = Math.hypot(b.x - hp.x, b.y - hp.y) || 1;
      dx += (b.x - hp.x) / hd * out[OUT.hazard] * B.hazardPush; dy += (b.y - hp.y) / hd * out[OUT.hazard] * B.hazardPush;
      if (hz > B.hazardMin) S.rec.hazard(out[OUT.hazard]);
    }
    // 4. move: wings speed you up, water slows non-swimmers, swimmers are a bit slow on land
    const patch = terrainAt(S, b.x, b.y);
    sp = sp * (1 + g.wing * T.wingSpeed) + out[OUT.sprint] * (B.sprintBase + g.spd * B.sprintSpdMul);
    if (patch && patch.type === 'water') sp *= (T.waterSlow + (1 - T.waterSlow) * Math.max(g.swim, g.wing)) * (1 + g.swim * T.swimWaterBonus);
    else sp *= 1 - g.swim * T.swimLandSlow * (1 - g.wing);
    dx += (rnd() - 0.5) * SW.jitter; dy += (rnd() - 0.5) * SW.jitter;
    const dl = Math.hypot(dx, dy) || 1;
    b.vx += (dx / dl * sp - b.vx) * SW.steerLerp; b.vy += (dy / dl * sp - b.vy) * SW.steerLerp;
    b.x = clamp(b.x + b.vx, -W.halfW, W.halfW); b.y = clamp(b.y + b.vy, -W.halfH, W.halfH);
    for (const m of S.mons) {
      if (m.dead || canEngage(C, m, b)) continue;
      const R0 = gateRadius(C, m), dx = b.x - m.x, dy = b.y - m.y, d = Math.hypot(dx, dy);
      if (d < R0) { const k = R0 / (d || 1); b.x = m.x + dx * k; b.y = m.y + dy * k; }
    }
    if (b.vx || b.vy) b.a = Math.atan2(b.vy, b.vx);
    b.zone = patch ? patch.type : 'land';
    // 5. energy: every trait costs upkeep; the zone and the ground add their own dangers
    let up = 0;
    for (const k of TRAIT_KEYS) {
      let f = TR[k].upkeep;
      if (k === 'fur' && zone.hazard === 'cold') f *= H.cold.furUpkeepFactor;
      if (k === 'heat' && zone.hazard === 'heat') f *= H.heat.heatUpkeepFactor;
      up += f * g[k];
    }
    let cost = G.baseCost + G.upkeep * up + B.sprintCost * out[OUT.sprint];
    if (zone.hazard === 'cold') {
      const chill = (1 - H.cold.sizeRelief * g.size) * (1 + g.heat * H.cold.heatPenalty);
      cost += H.cold.drain * (1 - g.fur) ** 2 * chill;
      if (rnd() < H.cold.freeze * (1 - g.fur) ** 3 * chill) { b.dead = 'frost'; S.events.push({ type: 'freeze', x: b.x, y: b.y }); }
    }
    if (zone.hazard === 'heat') cost += H.heat.drain * (1 - g.heat) ** 2 * (1 + g.fur * H.heat.furPenalty);
    if (zone.hazard === 'ambush' && rnd() < H.ambush.rate * (1 - g.spd) ** 2) { b.dead = 'ambush'; S.events.push({ type: 'ambush', x: b.x, y: b.y }); }
    if (zone.hazard === 'crush' && rnd() < H.crush.rate * (1 - g.shell) ** 2 * (1 - g.wing * H.crush.wingRelief)) { b.dead = 'crush'; S.events.push({ type: 'crush', x: b.x, y: b.y }); }
    if (patch) {
      const v = vulnerability(S, patch.type, g);
      if (patch.type === 'water') { cost += T.waterDrain * v * v; if (rnd() < T.waterDrown * v * v * v) b.dead = 'drown'; }
      if (patch.type === 'lava') { cost += T.lavaHeat * v * v; if (rnd() < T.lavaBurn * v * v) { b.dead = 'burn'; S.events.push({ type: 'burn', x: b.x, y: b.y }); } }
    }
    b.e -= cost;
    // a hungry bug burns its lifespan instead of dying on the spot: long-lived genomes ride out famines
    if (b.e <= 0) { b.e = 0; b.age += G.hungerBurn; b.hungry = true; } else b.hungry = false;
    // 6. reproduce once grown up; the threshold is set by the genome (fecund lowers it, longevity raises it)
    if (b.age > G.matureAge && b.e > splitThreshold(C, g)) {
      b.e /= 2;
      const fromMemory = S.memory.length && rnd() < B.inheritP;
      const c = mutantOf(S, b, b.x, b.y, G.mutation);
      if (fromMemory) { c.w = mutateBrain(pick(S.memory), B); S.counters.inherited++; }
      c.e = b.e; S.counters.births++;
      if (c.gen > S.maxGen) S.maxGen = c.gen;
      if (n + born.length >= SW.cap) { const v = pick(S.bugs); if (!v.dead && !v.elite) v.dead = 'replaced'; }
      born.push(c);
    }
  }
  return born;
}

// Remove the dead (counting causes) and keep a minimum swarm so a run never ends on an empty screen.
export function cullAndRescue(S, born) {
  const C = S.cfg, SW = C.swarm, q = S.queen;
  const alive = [];
  for (const b of S.bugs) {
    const cause = b.dead || (b.age >= b.life ? (b.hungry ? 'starve' : 'old') : null);
    if (!cause) { alive.push(b); continue; }
    S.deaths[cause] = (S.deaths[cause] || 0) + 1;
    if (b.elite) S.counters.eliteDeaths++;
  }
  S.bugs = alive.concat(born);
  while (S.bugs.length < SW.rescueMin) {
    const p = alive.length ? pick(alive) : null;
    S.bugs.push(mutantOf(S, p, q.x + (rnd() - 0.5) * SW.rescueSpread, q.y + (rnd() - 0.5) * SW.rescueSpread, C.genes.rescueMutation));
    S.counters.rescued++;
  }
}
