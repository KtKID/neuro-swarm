// Words and numbers for attributes and traits: shared by the panel, its tooltips, toasts and the map guide.
import { breakdown, traitEffects, attrsOf } from '../sim/attrs.js';
import { esc } from './hud.js';

const sign = v => (v >= 0 ? '+' : '−') + Math.abs(v);
export function fmtAttr(C, key, v) {
  if (key === 'upkeep') return v.toFixed(2) + C.upkeepInfo.unit;
  if (key === 'fly') return v ? '会飞' : '不会飞';
  const A = C.attrs[key];
  if (A.pct) return Math.round(v * 100) + '%';
  return v.toFixed(A.digits ?? 2) + (A.unit && A.unit !== '能量' ? A.unit : '');
}
const fmtDelta = (C, key, v) => {
  if (key === 'upkeep') return sign(+v.toFixed(2)) + C.upkeepInfo.unit;
  const A = C.attrs[key];
  if (A.pct) return sign(Math.round(v * 100)) + '%';
  return sign(+v.toFixed(Math.max(1, A.digits ?? 2))) + (A.unit && A.unit !== '能量' ? A.unit : '');
};
export const attrName = (C, key) => key === 'upkeep' ? C.upkeepInfo.name : key === 'fly' ? C.flight.name : C.attrs[key].name;

// "厚毛 +1.0、体型 +0.2、散热鳍 −0.4" (amount per 1.0 of each trait)
export function sourcesText(C, key) {
  return Object.entries(C.attrs[key].from).map(([k, a]) => `${C.traits[k].name} ${sign(a)}`).join('、');
}

const FOOD_NAMES = { grass: '草籽', ice: '冰晶', swamp: '浆果', nut: '坚果', algae: '水藻', ember: '火晶', meat: '肉' };
export const foodName = k => FOOD_NAMES[k] || k;

// Tooltip for one attribute of a genome g: value, then base + what each trait adds.
export function attrTip(C, g, key, zone) {
  if (key === 'fly') return `<b>${C.flight.name}</b><div class="tip-desc">${esc(C.flight.desc)}</div>`;
  const bd = breakdown(C, g, key, zone), name = attrName(C, key), desc = key === 'upkeep' ? C.upkeepInfo.desc : C.attrs[key].desc;
  const rows = [['基础', fmtAttr(C, key, bd.base).replace(/^/, '')]]
    .concat(bd.parts.map(([label, amt]) => [label, fmtDelta(C, key, amt)]));
  const clamped = Math.abs(bd.raw - bd.total) > 1e-6 ? `<div class="tip-note">算出来是 ${fmtAttr(C, key, bd.raw)}，封顶为 ${fmtAttr(C, key, bd.total)}</div>` : '';
  return `<b>${esc(name)} ${fmtAttr(C, key, bd.total)}</b>
    <table>${rows.map(r => `<tr><td>${esc(r[0])}</td><td>${r[1]}</td></tr>`).join('')}</table>${clamped}
    <div class="tip-desc">${esc(desc)}</div>`;
}

// Tooltip for one trait at value v: every attribute it adds to, how much now and per 1.0.
export function traitTip(C, k, v, zone) {
  const T = C.traits[k], rows = [];
  for (const [key, amt, per] of traitEffects(C, k, v, zone)) {
    if (key === 'fly') { rows.push([C.flight.name, amt ? '会飞' : `还不会飞（要 ≥ ${per}）`, '']); continue; }
    rows.push([attrName(C, key), fmtDelta(C, key, amt), `每 1.0 ${fmtDelta(C, key, per)}`]);
  }
  for (const [food, ts] of Object.entries(C.food.traitScale)) if (ts[0] === k)
    rows.push([foodName(food) + '能量', '×' + (ts[1] + v * ts[2]).toFixed(2), `= ${ts[1]} + ${T.name} × ${ts[2]}`]);
  return `<b>${esc(T.name)} ${v.toFixed(2)}</b>
    <table>${rows.map(r => `<tr><td>${esc(r[0])}</td><td>${r[1]}</td><td class="tip-per">${r[2]}</td></tr>`).join('')}</table>
    <div class="tip-note">平均值超过 0.35 / 0.65 时叫「${esc(T.mut[0])}」/「${esc(T.mut[1])}」</div>`;
}

// One line for a mutation toast: what reaching this trait value gives.
export function mutEffect(C, k, v, zone) {
  return traitEffects(C, k, v, zone).filter(([key]) => key !== 'upkeep' && key !== 'fly').map(([key, amt]) => `${attrName(C, key)} ${fmtDelta(C, key, amt)}`).join('，');
}

export { attrsOf };
