// Terrain patches (water, lava) placed on a level, and how dangerous each patch is to a given genome.
import { randIn, rnd } from './util.js';

export function buildTerrain(S, zone) {
  const C = S.cfg, W = C.world, T = C.terrain, start = S.level.start;
  const patches = [];
  for (const spec of zone.terrain) {
    for (let i = 0; i < spec.count; i++) {
      for (let t = 0; t < T.tries; t++) {
        const r = randIn(spec.r[0], spec.r[1]);
        const x = randIn(-W.halfW, W.halfW), y = randIn(-W.halfH, W.halfH);
        if (Math.hypot(x - start.x, y - start.y) < r + C.campaign.startClear) continue;
        patches.push({ type: spec.type, x, y, r });
        break;
      }
    }
  }
  return patches;
}

export function terrainAt(S, x, y) {
  for (const p of S.terrain) { const dx = x - p.x, dy = y - p.y; if (dx * dx + dy * dy < p.r * p.r) return p; }
  return null;
}

// 0 = harmless to this genome, 1 = deadly. Wings carry a bug over any patch.
export function vulnerability(S, type, g) {
  const fly = 1 - g.wing * S.cfg.terrain.wingRelief;
  if (type === 'water') return (1 - g.swim) * fly;
  if (type === 'lava') return (1 - g.heat) * fly;
  return 0;
}

// Nearest patch edge within range, weighted by how much this genome should fear it.
export function senseHazard(S, x, y, g, range) {
  let best = null, bestV = 0;
  for (const p of S.terrain) {
    const d = Math.hypot(x - p.x, y - p.y) - p.r;          // negative inside the patch
    if (d > range) continue;
    const v = (1 - Math.max(0, d) / range) * vulnerability(S, p.type, g);
    if (v > bestV) { bestV = v; best = p; }
  }
  return [best, bestV];
}

export const randomPointIn = (S, where) => {
  const W = S.cfg.world;
  for (let t = 0; t < S.cfg.food.placeTries; t++) {
    let x, y;
    if (where === 'gate') {   // inside a gated boss's ring (between its body and the ring edge)
      const gated = S.mons.filter(m => S.cfg.bossKinds[m.kind].gate);
      if (!gated.length) return null;
      const m = gated[Math.floor(rnd() * gated.length)], R0 = m.r + S.cfg.bossKinds[m.kind].auraR, a = rnd() * Math.PI * 2;
      const r = m.r + S.cfg.food.gateInset + rnd() * (R0 - m.r - 2 * S.cfg.food.gateInset);
      return [m.x + Math.cos(a) * r, m.y + Math.sin(a) * r];
    }
    if (where === 'water') {
      const water = S.terrain.filter(p => p.type === 'water');
      if (!water.length) return null;
      const p = water[Math.floor(rnd() * water.length)], a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * p.r;
      x = p.x + Math.cos(a) * r; y = p.y + Math.sin(a) * r;
      if (Math.abs(x) > W.halfW || Math.abs(y) > W.halfH) continue;
      return [x, y];
    }
    x = randIn(-W.halfW, W.halfW); y = randIn(-W.halfH, W.halfH);
    if (where === 'land' && terrainAt(S, x, y)) continue;
    return [x, y];
  }
  return null;
};
