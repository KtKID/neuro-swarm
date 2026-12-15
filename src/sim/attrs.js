// Traits -> attributes. Pure functions over (config, genome, zone); the panel uses the same breakdown.
import { TRAIT_KEYS } from '../config/index.js';

const clampAttr = (A, v) => Math.max(A.min ?? -Infinity, Math.min(A.max ?? Infinity, v));
export const flies = (C, g) => g[C.flight.trait] >= C.flight.min;

// Upkeep factor of one trait in this zone (fur is cheap where it's cold, heat fins where it's hot).
function upkeepFactor(C, k, zone) {
  const H = C.hazards;
  let f = C.traits[k].upkeep;
  if (zone && k === 'fur' && zone.hazard === 'cold') f *= H.cold.furUpkeepFactor;
  if (zone && k === 'heat' && zone.hazard === 'heat') f *= H.heat.heatUpkeepFactor;
  return f;
}

// All attributes of one genome. upkeep is per frame; bite is per second (as shown); fly is true/false.
export function attrsOf(C, g, zone) {
  const out = {};
  for (const key in C.attrs) {
    const A = C.attrs[key];
    let v = A.base;
    for (const k in A.from) v += g[k] * A.from[k];
    if (key === 'speed' && flies(C, g)) v += C.flight.speed;
    out[key] = clampAttr(A, v);
  }
  out.fly = flies(C, g);
  let up = 0;
  for (const k of TRAIT_KEYS) up += upkeepFactor(C, k, zone) * g[k];
  out.upkeep = C.genes.baseCost + C.genes.upkeep * up;
  return out;
}

// How each trait adds to one attribute: { base, parts: [[label, amount, traitKey?]], raw, total }.
export function breakdown(C, g, key, zone) {
  if (key === 'upkeep') {
    const parts = TRAIT_KEYS.map(k => [C.traits[k].name, C.genes.upkeep * upkeepFactor(C, k, zone) * g[k] * 60, k]).filter(p => p[1] > 1e-4);
    const base = C.genes.baseCost * 60;
    return { base, parts, raw: base + parts.reduce((s, p) => s + p[1], 0), total: attrsOf(C, g, zone).upkeep * 60 };
  }
  const A = C.attrs[key], parts = [];
  for (const k in A.from) parts.push([C.traits[k].name, g[k] * A.from[k], k]);
  if (key === 'speed' && flies(C, g)) parts.push([C.flight.name, C.flight.speed]);
  const raw = A.base + parts.reduce((s, p) => s + p[1], 0);
  return { base: A.base, parts, raw, total: clampAttr(A, raw) };
}

// What one trait adds to every attribute, at value v (for the trait tooltip).
export function traitEffects(C, k, v, zone) {
  const out = [];
  for (const key in C.attrs) { const amt = C.attrs[key].from[k]; if (amt) out.push([key, amt * v, amt]); }
  if (k === C.flight.trait) out.push(['fly', v >= C.flight.min, C.flight.min]);
  out.push(['upkeep', C.genes.upkeep * upkeepFactor(C, k, zone) * v * 60, C.genes.upkeep * upkeepFactor(C, k, zone) * 60]);
  return out;
}
