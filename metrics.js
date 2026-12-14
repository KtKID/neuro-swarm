// Swarm-level statistics: average genome, learned instincts, death causes, and the toasts they trigger.
import { TRAITS, MUT_NAMES } from './config.js';

export function average(S) {
  const n = S.bugs.length || 1, o = {}, lo = {}, hi = {};
  for (const k of TRAITS) { o[k] = 0; lo[k] = 1; hi[k] = 0; }
  for (const b of S.bugs) for (const k of TRAITS) { const v = b.g[k]; o[k] += v; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  for (const k of TRAITS) o[k] /= n;
  S.range = { lo, hi };
  return o;
}

export function installMetrics(S) {
  // push samples near a boss: while it winds up vs. while it is calm
  S.recordBehavior = (warn, push) => { if (warn) { S.beh.w += push; S.beh.nw++; } else { S.beh.c += push; S.beh.nc++; } };
  S.recordDodge = rate => { const M = S.cfg.metrics; S.dodgeEMA = S.dodgeEMA * (1 - M.emaDodge) + rate * M.emaDodge; };
  S.remember = w => { S.memory.push(w); if (S.memory.length > S.cfg.brain.memorySize) S.memory.shift(); };
}

export function updateMetrics(S) {
  const M = S.cfg.metrics;
  if (S.t % M.every !== 0) return;
  S.avg = average(S);
  S.avgEnergy = S.bugs.reduce((s, b) => s + b.e, 0) / (S.bugs.length || 1);
  if (S.beh.nw > M.minSamples && S.beh.nc > M.minSamples) {
    const calm = S.beh.c / S.beh.nc, wind = S.beh.w / S.beh.nw;
    S.reactEMA = S.reactEMA * (1 - M.emaReact) + (wind - calm) * M.emaReact;   // dodge instinct: push harder when it winds up
    S.boldEMA = S.boldEMA * (1 - M.emaReact) + (-calm) * M.emaReact;          // boldness: move toward it when it is calm
    S.lastCalmPush = calm; S.lastWindPush = wind;
    S.beh = { w: 0, nw: 0, c: 0, nc: 0 };
  }
  if (!S.learned && S.reactEMA > M.learnOn) { S.learned = true; S.events.push({ type: 'learn' }); }
  if (S.learned && S.reactEMA < M.learnOff) { S.learned = false; S.events.push({ type: 'forget' }); }
  if (S.bold !== 1 && S.boldEMA > M.braveOn) { S.bold = 1; S.events.push({ type: 'brave' }); }
  if (S.bold !== -1 && S.boldEMA < M.afraidOn) { S.bold = -1; S.events.push({ type: 'afraid' }); }
  if (S.bold !== 0 && Math.abs(S.boldEMA) < M.boldReset) S.bold = 0;
  for (const k of TRAITS) M.mutTh.forEach((th, lv) => {
    const key = k + lv;
    if (!S.flags[key] && S.avg[k] > th) { S.flags[key] = true; S.events.push({ type: 'mut', trait: k, name: MUT_NAMES[k][lv] }); }
    if (S.flags[key] && S.avg[k] < th - M.mutHyst) S.flags[key] = false;
  });
}

// One snapshot of the running counters every historyEvery frames, for "last minute" rates in the panel.
export function updateHistory(S) {
  const M = S.cfg.metrics;
  if (S.t % M.historyEvery !== 0) return;
  S.history.push({ t: S.t, deaths: { ...S.deaths }, births: S.counters.births });
  if (S.history.length > M.historyLen) S.history.shift();
}
