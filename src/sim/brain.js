// The bug brain: a tiny multilayer perceptron, NI inputs -> hidden (tanh) -> NO outputs.
// Weights are the genome: they change only by mutation at birth and are kept or lost by selection.
// Nothing here says "run from wasps" or "stay out of lava": the brain only sees, the world decides.
import { gauss, rnd } from './util.js';

export const INPUT_NAMES = ['离巨兽多近', '巨兽在蓄力', '近 × 蓄力', '自身能量', '虫王比我离巨兽远多少', '离黄蜂多近', '离危险地形多近（按我怕不怕加权）'];
export const OUTPUT_NAMES = ['巨兽推力（正 = 远离）', '冲刺（0 到 1）', '黄蜂推力（正 = 远离）', '绕开危险地形（0 = 不管，1 = 尽力绕开）'];
export const NI = INPUT_NAMES.length, NO = OUTPUT_NAMES.length;
export const OUT = { boss: 0, sprint: 1, wasp: 2, hazard: 3 };

export const weightCount = hidden => NI * hidden + hidden + hidden * NO + NO;
const hiddenOf = w => (w.length - NO) / (NI + 1 + NO);

export function randomBrain(B) {
  const outStart = NI * B.hidden + B.hidden;
  return Array.from({ length: weightCount(B.hidden) }, (_, i) => gauss() * (i < outStart ? B.initHidden : B.initOut));
}
export const mutateBrain = (w, B) => w.map(v => v + (rnd() < B.mutRate ? gauss() * B.mutSize : 0));

// Returns [bossPush -1..1, sprint 0..1, waspPush -1..1, hazardAvoid 0..1].
// Boss and wasp pushes may go negative (approach to bite is useful). Hazard avoidance can't: being pulled
// into deadly water or lava is useful nowhere, and a negative value made bugs swarm and spin in pond centres.
export function think(w, inp, out) {
  const H = hiddenOf(w), h = new Array(H);
  let k = 0;
  for (let j = 0; j < H; j++) { let s = 0; for (let i = 0; i < NI; i++) s += inp[i] * w[k++]; s += w[k++]; h[j] = Math.tanh(s); }
  for (let j = 0; j < NO; j++) { let s = 0; for (let i = 0; i < H; i++) s += h[i] * w[k++]; s += w[k++]; out[j] = s; }
  out[OUT.boss] = Math.tanh(out[OUT.boss]);
  out[OUT.sprint] = 1 / (1 + Math.exp(-out[OUT.sprint]));
  out[OUT.wasp] = Math.tanh(out[OUT.wasp]);
  out[OUT.hazard] = Math.max(0, Math.tanh(out[OUT.hazard]));
  return out;
}
