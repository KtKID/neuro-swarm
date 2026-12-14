// The genome. Every trait is a number 0..1 on each bug, inherited with mutation and selected by the world.
// Adding a trait: add an entry here, give it an effect in sim/ (search for its key) and a look in render/vis.js.
export const TRAITS = {
  spd:    { name: '腿长', color: '#f6c343', ancestor: 0.15, upkeep: 1,   mut: ['细长腿', '疾行足'],   good: '跑得快，冲刺和逃命更快', cost: '维持消耗' },
  size:   { name: '体型', color: '#b39ddb', ancestor: 0.15, upkeep: 1,   mut: ['大个子', '巨躯'],     good: '咬巨兽更狠，略微抗寒，虫王血更厚', cost: '维持消耗' },
  jaw:    { name: '大颚', color: '#ef5350', ancestor: 0.05, upkeep: 1,   mut: ['小钳子', '巨颚'],     good: '咬开坚果，咬巨兽伤害高、回能量多', cost: '维持消耗' },
  fur:    { name: '厚毛', color: '#e3f2fd', ancestor: 0.05, upkeep: 1,   mut: ['绒毛', '厚毛'],       good: '抗寒，冰原和寒气里活得下去', cost: '在热的地方更难受' },
  shell:  { name: '甲壳', color: '#a1887f', ancestor: 0.05, upkeep: 1,   mut: ['薄壳', '重甲'],       good: '扛住践踏、落石和黄蜂', cost: '维持消耗' },
  fecund: { name: '繁殖', color: '#f48fb1', ancestor: 0.05, upkeep: 0.8, mut: ['卵囊', '虫潮'],       good: '能量更少就能分裂，数量涨得快', cost: '寿命更短' },
  life:   { name: '长寿', color: '#c5e1a5', ancestor: 0.1,  upkeep: 0.6, mut: ['长命', '老寿星'],     good: '活得更久；挨饿时靠寿命硬撑，熬过饥荒，也更容易熬成精英、被带去下一层', cost: '分裂需要更多能量' },
  wing:   { name: '翅膀', color: '#b3e5fc', ancestor: 0.03, upkeep: 2.0, mut: ['薄翅', '飞行'],       good: '飞越水面和岩浆，躲开地面践踏，移动更快', cost: '消耗高，更招黄蜂' },
  heat:   { name: '耐热', color: '#ff7043', ancestor: 0.03, upkeep: 1,   mut: ['热鳞', '熔岩甲'],     good: '扛住火山高温和岩浆，能吃火晶', cost: '更怕冷' },
  swim:   { name: '水性', color: '#4dd0e1', ancestor: 0.03, upkeep: 1,   mut: ['蹼足', '游泳健将'],   good: '下水不掉能量、游得快，能吃水藻', cost: '陆地上稍慢' },
};
export const TRAIT_KEYS = Object.keys(TRAITS);
