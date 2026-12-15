// Food grows at fixed spots and regrows a while after it is eaten, like grass.
// So an area the swarm just stripped stays bare for a while: a swarm that sits still stays small,
// and the swarm's size is set by how much fresh ground the queen leads it over.
// Boss drops are one-off extra food that never regrows.
import { randomPointIn } from './terrain.js';
import { rnd } from './util.js';

const CELL = 24, GRID_OFFSET = 4096, GRID_ROW = 8192;   // lookup grid geometry, not gameplay

export function createFood(S) {
  const F = { count: {}, grid: new Map(), active: 0 };
  const specs = () => S.level.zone.food;
  const regrowTime = () => S.cfg.food.regrow * (1 + rnd() * S.cfg.food.regrowRand);
  F.add = (x, y, kind, once = true) => S.food.push({ x, y, kind, gone: false, t: 0, once });
  F.value = (kind, g) => {
    const FC = S.cfg.food, base = FC.value[kind] * FC.valueMul, ts = FC.traitScale[kind];
    return ts ? base * (ts[1] + g[ts[0]] * ts[2]) : base;
  };
  F.eat = f => { f.gone = true; f.t = f.once ? 0 : regrowTime(); };
  F.recount = () => { F.count = {}; F.active = 0; for (const f of S.food) if (!f.gone) { F.count[f.kind] = (F.count[f.kind] || 0) + 1; F.active++; } };
  // place every growing spot for this level (all start grown)
  F.fillStart = () => {
    for (const s of specs()) for (let i = 0; i < s.cap * S.cfg.food.capMul; i++) {
      const p = randomPointIn(S, s.where || S.cfg.food.where[s.kind] || 'land');
      if (p) F.add(p[0], p[1], s.kind, false);
    }
    F.recount();
  };
  // regrow eaten spots; drop eaten one-off food
  F.tick = () => {
    let drop = false;
    for (const f of S.food) if (f.gone) { if (f.once) drop = true; else if (--f.t <= 0) f.gone = false; }
    if (drop) S.food = S.food.filter(f => !(f.gone && f.once));
  };
  const key = (x, y) => ((x + GRID_OFFSET) / CELL | 0) * GRID_ROW + ((y + GRID_OFFSET) / CELL | 0);
  F.buildGrid = () => {
    F.grid = new Map();
    S.food.forEach((f, i) => { if (f.gone) return; const k = key(f.x, f.y); let c = F.grid.get(k); if (!c) F.grid.set(k, c = []); c.push(i); });
  };
  F.nearest = (x, y, r, skip) => {
    let best = -1, bd = r * r;
    const cx = (x + GRID_OFFSET) / CELL | 0, cy = (y + GRID_OFFSET) / CELL | 0, span = Math.ceil(r / CELL);
    for (let i = cx - span; i <= cx + span; i++) for (let j = cy - span; j <= cy + span; j++) {
      const c = F.grid.get(i * GRID_ROW + j); if (!c) continue;
      for (const fi of c) { const f = S.food[fi]; if (f.gone || (skip && skip(f))) continue; const dx = f.x - x, dy = f.y - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = fi; } }
    }
    return best;
  };
  return F;
}
