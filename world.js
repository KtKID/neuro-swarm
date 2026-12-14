// Zones and food: where things are, what spawns where, and a grid for fast "nearest food" lookups.
import { rnd, randIn } from './util.js';

export function zoneAt(C, x, y) {
  const W = C.world;
  if (x < W.iceEdgeX) return 'ice';
  if (x > W.eastEdgeX) return y > 0 ? 'swamp' : 'rock';
  return 'grass';
}

// Each food kind spawns inside its own zone rectangle, derived from the world edges.
function spawnRect(C, kind) {
  const W = C.world;
  if (kind === 'grass') return [W.iceEdgeX, W.eastEdgeX, -W.halfH, W.halfH];
  if (kind === 'ice') return [-W.halfW, W.iceEdgeX, -W.halfH, W.halfH];
  if (kind === 'swamp') return [W.eastEdgeX, W.halfW, 0, W.halfH];
  return [W.eastEdgeX, W.halfW, -W.halfH, 0];   // nut: rock zone
}
export const SPAWN_KINDS = ['grass', 'ice', 'swamp', 'nut'];

const CELL = 24, GRID_OFFSET = 4096, GRID_ROW = 8192;   // lookup grid geometry, not gameplay

export function createFood(S) {
  const F = {
    count: { grass: 0, ice: 0, swamp: 0, nut: 0, meat: 0 },
    grid: new Map(),
  };
  F.add = (x, y, kind) => S.food.push({ x, y, kind, v: S.cfg.food.value[kind] });
  F.recount = () => { for (const k in F.count) F.count[k] = 0; for (const f of S.food) F.count[f.kind]++; };
  F.spawnOnce = () => {
    const C = S.cfg, FC = C.food;
    for (const kind of SPAWN_KINDS) {
      if (F.count[kind] >= FC.cap[kind] || rnd() >= FC.chance[kind]) continue;
      const r = spawnRect(C, kind);
      F.add(randIn(r[0], r[1]), randIn(r[2], r[3]), kind); F.count[kind]++;
    }
  };
  const key = (x, y) => ((x + GRID_OFFSET) / CELL | 0) * GRID_ROW + ((y + GRID_OFFSET) / CELL | 0);
  F.buildGrid = () => {
    F.grid = new Map();
    S.food.forEach((f, i) => { const k = key(f.x, f.y); let c = F.grid.get(k); if (!c) F.grid.set(k, c = []); c.push(i); });
  };
  F.nearest = (x, y, r) => {
    let best = -1, bd = r * r;
    const cx = (x + GRID_OFFSET) / CELL | 0, cy = (y + GRID_OFFSET) / CELL | 0, span = Math.ceil(r / CELL);
    for (let i = cx - span; i <= cx + span; i++) for (let j = cy - span; j <= cy + span; j++) {
      const c = F.grid.get(i * GRID_ROW + j); if (!c) continue;
      for (const fi of c) { const f = S.food[fi]; if (f.gone) continue; const dx = f.x - x, dy = f.y - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = fi; } }
    }
    return best;
  };
  return F;
}
