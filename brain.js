// The bug brain: a tiny multilayer perceptron, NI inputs -> hidden (tanh) -> NO outputs.
// Weights are the genome; they change only by mutation at birth, never by training.
import { gauss, rnd } from './util.js';

export const INPUT_NAMES = ['离巨兽多近', '巨兽在蓄力', '近 × 蓄力', '自身能量', '虫王比我离巨兽远多少'];
export const OUTPUT_NAMES = ['推力（正 = 远离巨兽）', '冲刺（0 到 1）'];
export const NI = INPUT_NAMES.length, NO = OUTPUT_NAMES.length;

export const weightCount = hidden => NI * hidden + hidden + hidden * NO + NO;
const hiddenOf = w => (w.length - NO) / (NI + 1 + NO);

export function randomBrain(B) {
  const outStart = NI * B.hidden + B.hidden;
  return Array.from({ length: weightCount(B.hidden) }, (_, i) => gauss() * (i < outStart ? B.initHidden : B.initOut));
}
export const mutateBrain = (w, B) => w.map(v => v + (rnd() < B.mutRate ? gauss() * B.mutSize : 0));

// Returns [push in -1..1, sprint in 0..1].
export function think(w, inp) {
  const H = hiddenOf(w), h = new Array(H);
  let k = 0;
  for (let j = 0; j < H; j++) { let s = 0; for (let i = 0; i < NI; i++) s += inp[i] * w[k++]; s += w[k++]; h[j] = Math.tanh(s); }
  const o = new Array(NO);
  for (let j = 0; j < NO; j++) { let s = 0; for (let i = 0; i < H; i++) s += h[i] * w[k++]; s += w[k++]; o[j] = s; }
  return [Math.tanh(o[0]), 1 / (1 + Math.exp(-o[1]))];
}
