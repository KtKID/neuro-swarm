// The simulation: owns the state and runs one frame in a fixed order. No rendering or DOM here,
// so the same code runs in the browser and in headless tests (node).
import { DEFAULTS, cloneCfg } from '../config/index.js';
import { dist, rnd, pick } from './util.js';
import { buildTerrain, terrainAt } from './terrain.js';
import { createFood } from './food.js';
import { queenStats, moveQueen, stepQueen } from './queen.js';
import { attrsOf } from './attrs.js';
import { newBug, mutantOf, stepBugs, cullAndRescue, canEngage } from './bugs.js';
import { spawnWasps, stepWasps } from './wasps.js';
import { spawnBosses, stepBosses, isWarn } from './bosses.js';
import { average, installMetrics, updateMetrics, emptyAcc, freshInstincts } from './metrics.js';
import { createCampaign } from './campaign.js';

export function createSim(baseCfg = cloneCfg(DEFAULTS)) {
  const S = { baseCfg, cfg: cloneCfg(baseCfg), memory: [] };
  S.isWarn = m => isWarn(S.cfg, m);
  S.queenStats = () => queenStats(S.cfg, S.avgAt);
  // attributes depend on config (upgrades, debug edits) and zone: recompute everyone's now and then
  S.refreshAttrs = () => { const z = S.level.zone; for (const b of S.bugs) b.at = attrsOf(S.cfg, b.g, z); S.avgAt = attrsOf(S.cfg, S.avg, z); };
  S.moveQueen = (ix, iy) => moveQueen(S, ix, iy);
  S.terrainAt = (x, y) => terrainAt(S, x, y);
  installMetrics(S);
  S.camp = createCampaign(S);

  S.resetRunStats = () => { S.runStats = { lords: 0, maxLayer: 0, retries: 0, startedAt: Date.now() }; S.kills = 0; };

  // Build a level: terrain, food, wasps, bosses, then the carried elites and newborns bred from them.
  S.loadLevel = (zoneKey, carry) => {
    const C = S.cfg, W = C.world, zone = C.zones[zoneKey];
    S.level = { zoneKey, zone, layer: S.camp.layer, diff: 1 + C.campaign.diffPerLayer * S.camp.layer, start: { x: -W.halfW * C.campaign.startX, y: 0 } };
    Object.assign(S, {
      bugs: [], food: [], wasps: [], mons: [], events: [], t: 0, maxGen: 0, charge: false, formR: 0, avgEnergy: 0,
      deaths: {}, counters: { births: 0, inherited: 0, rescued: 0, promoted: 0, eliteDeaths: 0 }, history: [],
      flags: {}, acc: emptyAcc(), inst: freshInstincts(), eliteCount: 0, eliteLifeLeft: 0, lord: null,
    });
    S.queen = { x: S.level.start.x, y: 0, hp: 1, maxHp: 1, hurt: 0, a: 0, lastDmg: {}, inTerrain: null };
    S.terrain = buildTerrain(S, zone);
    spawnBosses(S);   // before food: some food grows inside bosses' rings
    S.F = createFood(S); S.F.fillStart();
    spawnWasps(S, zone.wasps);
    const SW = C.swarm, at = () => [S.level.start.x + (rnd() - 0.5) * SW.startSpread, (rnd() - 0.5) * SW.startSpread];
    for (const c of carry) {
      const [x, y] = at(), b = newBug(S, x, y, c.g, c.gen, SW.startEnergy, c.w);
      Object.assign(b, { deeds: c.deeds, elite: c.elite, baseLife: c.baseLife, life: Math.max(SW.carryMinLife, c.lifeLeft) });
      S.bugs.push(b);
    }
    for (let i = 0; i < C.elites.newborns; i++) { const [x, y] = at(); S.bugs.push(mutantOf(S, carry.length ? pick(carry) : null, x, y, carry.length ? C.genes.mutation : C.genes.startSpread)); }
    S.avg = average(S); S.refreshAttrs();
    S.queen.maxHp = S.queen.hp = queenStats(C, S.avgAt).maxHp;
  };

  // tx, ty: optional queen teleport, used by headless tests
  S.step = (tx, ty) => {
    if (S.camp.state !== 'play') return;
    S.t++;
    if (tx !== undefined) { S.queen.x = tx; S.queen.y = ty; }
    stepQueen(S);
    if (S.camp.state !== 'play') return;
    S.F.tick();
    S.F.buildGrid();
    const q = S.queen, SW = S.cfg.swarm;
    S.qSpeed = queenStats(S.cfg, S.avgAt).speed;
    S.chargeTarget = null;
    for (const m of S.mons) if (m.dead === 0 && dist(m.x, m.y, q.x, q.y) < m.r + SW.chargeRange && (!S.chargeTarget || dist(m.x, m.y, q.x, q.y) < dist(S.chargeTarget.x, S.chargeTarget.y, q.x, q.y))) S.chargeTarget = m;
    S.charge = !!S.chargeTarget;
    // only as many bugs as fit around its edge join the siege; the rest stay with the queen
    const ct = S.chargeTarget, BK = S.cfg.bosses;
    const able = ct ? S.bugs.reduce((n, b) => n + (canEngage(S.cfg, ct, b) ? 1 : 0), 0) : 0;
    S.siegeShare = ct ? Math.min(1, Math.floor(Math.PI * 2 * (ct.r + BK.biteReach) / BK.biteSpacing) * SW.siegeFill / Math.max(1, able)) : 0;
    const born = stepBugs(S);
    stepWasps(S);
    stepBosses(S);
    cullAndRescue(S, born);
    updateMetrics(S);
    if (S.t % S.cfg.metrics.every === 0) S.F.recount();
  };

  S.resetRunStats();
  S.camp.startRun();
  return S;
}

