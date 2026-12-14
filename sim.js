// The simulation: owns the state and runs one frame in a fixed order. No rendering here,
// so the same code runs in the browser and in headless tests (node).
import { DEFAULTS, cloneCfg } from './config.js';
import { dist } from './util.js';
import { zoneAt, createFood } from './world.js';
import { queenStats, moveQueen, stepQueen } from './queen.js';
import { spawnStartingSwarm, stepBugs, cullAndRescue } from './bugs.js';
import { spawnPredators, stepPredators } from './predators.js';
import { spawnBosses, stepBosses, isWarn } from './bosses.js';
import { average, installMetrics, updateMetrics, updateHistory } from './metrics.js';

export function createSim(cfg = cloneCfg(DEFAULTS)) {
  const S = { cfg };
  S.zoneAt = (x, y) => zoneAt(S.cfg, x, y);
  S.isWarn = m => isWarn(S.cfg, m);
  S.queenStats = () => queenStats(S.cfg, S.avg);
  S.moveQueen = (ix, iy) => moveQueen(S, ix, iy);
  installMetrics(S);

  S.reset = () => {
    Object.assign(S, {
      bugs: [], food: [], preds: [], mons: [], events: [], t: 0, maxGen: 0, kills: 0, downs: 0,
      killsBy: { rock: 0, ice: 0, swamp: 0 },
      memory: [], reactEMA: 0, boldEMA: 0, dodgeEMA: 0, learned: false, bold: 0, lastCalmPush: 0, lastWindPush: 0,
      beh: { w: 0, nw: 0, c: 0, nc: 0 }, flags: {}, charge: false, formR: 0, avgEnergy: 0,
      deaths: {}, starveZone: {}, counters: { births: 0, inherited: 0, rescued: 0 }, history: [],
      queen: { x: 0, y: 0, hp: S.cfg.queen.baseHp, maxHp: S.cfg.queen.baseHp, down: 0, hurt: 0, a: 0, lastDmg: {}, zone: 'grass' },
    });
    S.F = createFood(S);
    spawnStartingSwarm(S);
    for (let i = 0; i < S.cfg.food.startTries; i++) S.F.spawnOnce();
    spawnPredators(S);
    spawnBosses(S);
    S.avg = average(S);
  };

  // tx, ty: optional queen teleport, used by headless tests
  S.step = (tx, ty) => {
    S.t++;
    if (tx !== undefined) { S.queen.x = tx; S.queen.y = ty; }
    stepQueen(S);
    S.F.recount();
    for (let i = 0; i < S.cfg.food.spawnTries; i++) S.F.spawnOnce();
    S.F.buildGrid();
    const q = S.queen, SW = S.cfg.swarm;
    S.charge = q.down === 0 && S.mons.some(m => m.dead === 0 && m.type !== 'ice' && dist(m.x, m.y, q.x, q.y) < m.r + SW.chargeRange);
    const born = stepBugs(S);
    stepPredators(S);
    stepBosses(S);
    S.food = S.food.filter(f => !f.gone);
    cullAndRescue(S, born);
    updateMetrics(S);
    updateHistory(S);
  };

  S.reset();
  return S;
}
