// Swarm-level statistics: average genome, learned instincts (read from what brains actually do),
// elites, death causes, and the toasts these trigger.
import { TRAIT_KEYS } from '../config/index.js';
import { canEngage, biteDamage } from './bugs.js';

export function average(S) {
  const n = S.bugs.length || 1, o = {}, lo = {}, hi = {};
  for (const k of TRAIT_KEYS) { o[k] = 0; lo[k] = 1; hi[k] = 0; }
  for (const b of S.bugs) for (const k of TRAIT_KEYS) { const v = b.g[k]; o[k] += v; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  for (const k of TRAIT_KEYS) o[k] /= n;
  S.range = { lo, hi };
  return o;
}

const emptyAcc = () => ({ bw: 0, nbw: 0, bc: 0, nbc: 0, w: 0, nw: 0, h: 0, nh: 0 });

export function installMetrics(S) {
  S.acc = emptyAcc();
  // samples of what brains do: near a boss (winding up vs calm), near a wasp, near ground that can kill them
  S.rec = {
    boss: (warn, push) => { if (warn) { S.acc.bw += push; S.acc.nbw++; } else { S.acc.bc += push; S.acc.nbc++; } },
    wasp: push => { S.acc.w += push; S.acc.nw++; },
    hazard: push => { S.acc.h += push; S.acc.nh++; },
    dodge: rate => { const M = S.cfg.metrics; S.inst.dodgeRate = S.inst.dodgeRate * (1 - M.emaDodge) + rate * M.emaDodge; },
  };
  S.remember = w => { S.memory.push(w); if (S.memory.length > S.cfg.brain.memorySize) S.memory.shift(); };
}

export const freshInstincts = () => ({ bold: 0, dodge: 0, flee: 0, avoid: 0, dodgeRate: 0, calm: 0, wind: 0, state: { bold: 0, dodge: false, flee: false, avoid: false } });

// Each instinct is a number measured from behaviour, with on/off thresholds so toasts do not flicker.
function updateInstincts(S) {
  const M = S.cfg.metrics, I = S.inst, A = S.acc, e = M.ema, ev = t => S.events.push({ type: t });
  if (A.nbw > M.minSamples && A.nbc > M.minSamples) {
    const calm = A.bc / A.nbc, wind = A.bw / A.nbw;
    I.dodge = I.dodge * (1 - e) + (wind - calm) * e;
    I.bold = I.bold * (1 - e) + (-calm) * e;
    I.calm = calm; I.wind = wind; A.bw = A.nbw = A.bc = A.nbc = 0;
  }
  if (A.nw > M.minSamples) { I.flee = I.flee * (1 - e) + (A.w / A.nw) * e; A.w = A.nw = 0; }
  if (A.nh > M.minSamples) { I.avoid = I.avoid * (1 - e) + (A.h / A.nh) * e; A.h = A.nh = 0; }
  const s = I.state;
  if (!s.dodge && I.dodge > M.learnOn) { s.dodge = true; ev('learnDodge'); }
  if (s.dodge && I.dodge < M.learnOff) { s.dodge = false; ev('forgetDodge'); }
  if (s.bold !== 1 && I.bold > M.braveOn) { s.bold = 1; ev('brave'); }
  if (s.bold !== -1 && I.bold < M.afraidOn) { s.bold = -1; ev('afraid'); }
  if (s.bold !== 0 && Math.abs(I.bold) < M.boldReset) s.bold = 0;
  if (!s.flee && I.flee > M.fleeOn) { s.flee = true; ev('learnFlee'); }
  if (s.flee && I.flee < M.fleeOff) { s.flee = false; ev('forgetFlee'); }
  if (!s.avoid && I.avoid > M.avoidOn) { s.avoid = true; ev('learnAvoid'); }
  if (s.avoid && I.avoid < M.avoidOff) { s.avoid = false; ev('forgetAvoid'); }
}

export function updateMetrics(S) {
  const M = S.cfg.metrics;
  if (S.t % M.every === 0) {
    S.avg = average(S); S.refreshAttrs();
    S.flyShare = S.bugs.filter(b => b.at.fly).length / (S.bugs.length || 1);
    let e = 0, el = 0, life = 0;
    for (const b of S.bugs) { e += b.e; if (b.elite) { el++; life += b.life - b.age; } }
    S.avgEnergy = e / (S.bugs.length || 1); S.eliteCount = el; S.eliteLifeLeft = el ? life / el : 0;
    updateInstincts(S);
    // the lord's gate and the swarm's real attack against it (bugs that can engage × their bite, capped by its edge)
    const L = S.lord;
    if (L) {
      const K = S.cfg.bosses, able = S.bugs.filter(b => canEngage(S.cfg, L, b)), cap = Math.floor(2 * Math.PI * (L.r + K.biteReach) / K.biteSpacing);
      const per = able.length ? able.reduce((s, b) => s + biteDamage(S.cfg, b), 0) / able.length : 0;
      S.gate = { able: able.length, share: able.length / (S.bugs.length || 1), per, dps: Math.min(able.length, cap) * per * 60, cap };
      const st = S.flags.gateStep || 0, steps = S.cfg.metrics.gateSteps;
      if (st < steps.length && S.gate.share >= steps[st] && S.cfg.bossKinds[L.kind].gate) { S.flags.gateStep = st + 1; S.events.push({ type: 'gate', share: steps[st] }); }
    }
    for (const k of TRAIT_KEYS) M.mutTh.forEach((th, lv) => {
      const key = k + lv;
      if (!S.flags[key] && S.avg[k] > th) { S.flags[key] = true; S.events.push({ type: 'mut', trait: k, name: S.cfg.traits[k].mut[lv] }); }
      if (S.flags[key] && S.avg[k] < th - M.mutHyst) S.flags[key] = false;
    });
  }
  if (S.t % M.historyEvery === 0) {
    S.history.push({ t: S.t, deaths: { ...S.deaths }, births: S.counters.births });
    if (S.history.length > M.historyLen) S.history.shift();
  }
}

export { emptyAcc };
