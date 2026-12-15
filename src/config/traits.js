// Traits: the genome. Each is a number 0..1 on each bug, inherited with mutation and selected by the world.
// A trait does nothing by itself: it adds to attributes (attributes.js), and attributes are what the game reads.
// Adding a trait: add it here, add its amounts to attributes.js, and give it a look in render/vis.js.
export const TRAITS = {
  spd:    { name: '腿长度', color: '#f6c343', ancestor: 0.15, upkeep: 1,   mut: ['细长腿', '疾行足'] },
  size:   { name: '体型',   color: '#b39ddb', ancestor: 0.15, upkeep: 1,   mut: ['大个子', '巨躯'] },
  jaw:    { name: '咬合力', color: '#ef5350', ancestor: 0.05, upkeep: 1,   mut: ['小钳子', '巨颚'] },
  fur:    { name: '厚毛',   color: '#e3f2fd', ancestor: 0.05, upkeep: 1,   mut: ['绒毛', '厚毛'] },
  shell:  { name: '甲壳',   color: '#a1887f', ancestor: 0.05, upkeep: 1,   mut: ['薄壳', '重甲'] },
  fecund: { name: '繁殖力', color: '#f48fb1', ancestor: 0.05, upkeep: 0.8, mut: ['卵囊', '虫潮'] },
  life:   { name: '长寿',   color: '#c5e1a5', ancestor: 0.1,  upkeep: 0.6, mut: ['长命', '老寿星'] },
  wing:   { name: '翅膀',   color: '#b3e5fc', ancestor: 0.03, upkeep: 2.0, mut: ['薄翅', '飞行'] },
  heat:   { name: '散热鳍', color: '#ff7043', ancestor: 0.03, upkeep: 1,   mut: ['热鳞', '熔岩甲'] },
  swim:   { name: '划水足', color: '#4dd0e1', ancestor: 0.03, upkeep: 1,   mut: ['蹼足', '游泳健将'] },
};
export const TRAIT_KEYS = Object.keys(TRAITS);
