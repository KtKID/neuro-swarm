// Zones: each level is one map of one zone. A zone sets the ground-wide hazard, the terrain patches,
// the food, the predators and which boss kind lives there (minors + one lord).
export const ZONES = {
  grass: {
    name: '草原', blurb: '安全的起点，适合先把虫群养大', hazard: null,
    terrain: [{ type: 'water', count: 4, r: [40, 80] }],
    food: [{ kind: 'grass', cap: 700 }, { kind: 'algae', cap: 60 }],
    wasps: 0, boss: 'beetle', favors: ['fecund', 'size'],
  },
  ice: {
    name: '冰原', blurb: '处处寒冷，没毛的会被冻死；冰晶很补', hazard: 'cold',
    terrain: [{ type: 'water', count: 3, r: [50, 90] }],
    food: [{ kind: 'ice', cap: 400 }, { kind: 'ice', cap: 160, where: 'gate' }, { kind: 'grass', cap: 120 }],   // the best ice grows inside the frost rings
    wasps: 0, boss: 'frost', favors: ['fur', 'size'],
  },
  swamp: {
    name: '毒沼', blurb: '到处有伏击，黄蜂专抓飞虫；水塘多，浆果多', hazard: 'ambush',
    terrain: [{ type: 'water', count: 7, r: [40, 100] }],
    food: [{ kind: 'swamp', cap: 480 }, { kind: 'algae', cap: 160 }],
    wasps: 5, boss: 'frog', favors: ['spd', 'swim'],
  },
  rock: {
    name: '岩区', blurb: '落石砸薄壳，坚果要大颚才咬得开', hazard: 'crush',
    terrain: [{ type: 'lava', count: 2, r: [30, 50] }],
    food: [{ kind: 'nut', cap: 520 }, { kind: 'grass', cap: 140 }],
    wasps: 0, boss: 'golem', favors: ['jaw', 'shell'],
  },
  volcano: {
    name: '火山', blurb: '地面滚烫，岩浆池会烧死不耐热的虫；火晶能量很高', hazard: 'heat',
    terrain: [{ type: 'lava', count: 7, r: [40, 110] }],
    food: [{ kind: 'ember', cap: 460 }, { kind: 'nut', cap: 160 }],
    wasps: 0, boss: 'lizard', favors: ['heat', 'wing'],
  },
  lake: {
    name: '湖泊', blurb: '大片深水，只有小岛是陆地；水藻遍地，但不会游的会淹死', hazard: null,
    terrain: [{ type: 'water', count: 11, r: [150, 240] }],
    food: [{ kind: 'algae', cap: 420 }, { kind: 'grass', cap: 320 }],
    wasps: 3, boss: 'pike', favors: ['swim', 'wing'],
  },
};
