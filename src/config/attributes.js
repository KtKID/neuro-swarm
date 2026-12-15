// Attributes: what a bug can actually do. Every rule in the game reads attributes, never raw traits.
// Each attribute = base + Σ (trait value × amount per unit of that trait), then clamped to [min, max].
// So one trait can feed several attributes, and several traits can feed one (e.g. 攻击 from 咬合力 and 体型),
// and the panel can say exactly how much each trait adds.
//   from:  { traitKey: amount added per 1.0 of the trait }   (negative = the trait hurts this attribute)
//   pct:   shown as a percentage;  better: -1 = lower is an improvement (the panel glows when it improves)
export const ATTRS = {
  bite:    { name: '攻击',     unit: '/秒', base: 0.3, from: { jaw: 3.6, size: 1.6 }, min: 0, digits: 2,
             desc: '每只虫咬一秒造成的伤害。精英 ×1.5，强化另算。' },
  speed:   { name: '移速',     unit: '',    base: 1.5, from: { spd: 0.8, wing: 0.4 }, min: 0.5, digits: 2,
             desc: '巡航和冲刺的快慢（像素/帧）。会飞的再 +0.4。虫王的移速是全群平均 × 0.95。' },
  evade:   { name: '闪避',     unit: '',    base: 0,   from: { spd: 0.9 }, min: 0, max: 0.95, pct: true,
             desc: '躲开伏击、黄蜂和巨蛙扑咬的本事。' },
  armor:   { name: '护甲',     unit: '',    base: 0,   from: { shell: 0.7, size: 0.15 }, min: 0, max: 0.9, pct: true,
             desc: '扛住践踏、落石和黄蜂。虫王的护甲也是它，减少她受到的伤害。' },
  cold:    { name: '抗寒',     unit: '',    base: 0,   from: { fur: 1.0, size: 0.2, heat: -0.4 }, min: 0, max: 1, digits: 2,
             desc: '冰原掉能量、冻死，以及霜鬃兽寒气圈的门槛。' },
  hot:     { name: '抗热',     unit: '',    base: 0,   from: { heat: 1.0, fur: -0.4 }, min: 0, max: 1, digits: 2,
             desc: '火山的高温和岩浆。' },
  swim:    { name: '水中行动', unit: '',    base: 0,   from: { swim: 1.0 }, min: 0, max: 1, digits: 2,
             desc: '下水不掉能量、不淹死、游得快。不会飞的虫只能靠它过水。' },
  split:   { name: '分裂门槛', unit: '能量', base: 12, from: { fecund: -5.4, life: 3 }, min: 6, digits: 1, better: -1,
             desc: '攒够这么多能量就分裂成两只。越低，繁殖越快。' },
  life:    { name: '寿命',     unit: '秒',  base: 36, from: { life: 72, fecund: -8 }, min: 10, digits: 0,
             desc: '自然寿命（每只 ±20% 随机）。挨饿时寿命按 3 倍流逝，所以寿命也是挨饿时的缓冲。' },
  queenHp: { name: '虫王血量', unit: '',    base: 100, from: { size: 150 }, min: 1, digits: 0, queenOnly: true,
             desc: '虫王的血量上限，由全群平均体型决定。' },
};
export const ATTR_KEYS = Object.keys(ATTRS);

// Flight is a yes/no attribute: a bug with enough wing flies.
export const FLIGHT = {
  trait: 'wing', min: 0.5, speed: 0.4, name: '飞行',
  desc: '翅膀 ≥ 0.5 的虫会飞：无视水和岩浆（不减速、不掉能量、不会淹死烧死），移速 +0.4，落石砸中率减半。代价：黄蜂专挑会飞的抓。',
};

// Energy upkeep is its own attribute: every trait costs energy each frame (traits.js: upkeep per unit).
export const UPKEEP = {
  name: '能量消耗', unit: '/秒', better: -1,
  desc: '每秒花掉的能量 = 基础消耗 + 每个特征的维持消耗。用不上的特征就是负担，会慢慢退化。',
};
