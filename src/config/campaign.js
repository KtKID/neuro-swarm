// The climb: layers of zone choices, the fixed unlock each lord gives, and the pick-one-of-three upgrades.
// A "mod" is [config path, 'mul' | 'add', value]; it is applied to the running config of this run.
export const CAMPAIGN = {
  layers: [
    ['grass'],
    ['ice', 'swamp'],
    ['rock', 'lake', 'swamp', 'ice'],
    ['volcano', 'lake', 'rock'],
    ['volcano', 'lake', 'ice', 'swamp', 'rock'],
  ],
  offersPerLayer: 2,          // how many zone choices are shown (unvisited zones first)
  upgradeChoices: 3,
  diffPerLayer: 0.35,         // boss hp and damage grow by this much per layer
  startX: 0.85,               // start position as a fraction of halfW, on the left side
  lordX: 0.8,                 // lord position, right side
  startClear: 160,            // no terrain this close to the start
};

export const UNLOCKS = {
  beetle: { name: '甲虫之心', desc: '分裂所需能量 −1', mods: [['attrs.split.base', 'add', -1]] },
  frost:  { name: '霜之心', desc: '寒冷消耗 −40%，厚毛维持消耗减半', mods: [['hazards.cold.drain', 'mul', 0.6], ['traits.fur.upkeep', 'mul', 0.5]] },
  frog:   { name: '蛙之毒', desc: '虫群咬巨兽伤害 +30%', mods: [['bosses.biteDmgMul', 'mul', 1.3]] },
  golem:  { name: '岩之心', desc: '甲壳维持消耗减半，落石 −40%', mods: [['traits.shell.upkeep', 'mul', 0.5], ['hazards.crush.rate', 'mul', 0.6]] },
  lizard: { name: '熔核', desc: '散热鳍维持消耗减半，岩浆灼烧 −40%', mods: [['traits.heat.upkeep', 'mul', 0.5], ['terrain.lavaBurn', 'mul', 0.6]] },
  pike:   { name: '潮汐', desc: '划水足维持消耗减半，水中更快', mods: [['traits.swim.upkeep', 'mul', 0.5], ['terrain.waterSlow', 'add', 0.15]] },
};

export const UPGRADES = [
  { id: 'queenHp',   name: '虫王厚甲', desc: '虫王血量上限 +30%',        mods: [['attrs.queenHp.base', 'mul', 1.3], ['attrs.queenHp.from.size', 'mul', 1.3]] },
  { id: 'queenSpd',  name: '虫王疾行', desc: '虫王移速 +15%',            mods: [['queen.speedMul', 'mul', 1.15]] },
  { id: 'regen',     name: '回春',     desc: '虫王回血 +50%',            mods: [['queen.regenSafe', 'mul', 1.5], ['queen.regenElse', 'mul', 1.5]] },
  { id: 'eliteLife', name: '精英长寿', desc: '精英寿命加成 +50%',        mods: [['elites.lifeBonus', 'mul', 1.5], ['elites.lifePerDeed', 'mul', 1.5]] },
  { id: 'eliteCarry',name: '精英卫队', desc: '带入下一层的精英 +10',     mods: [['elites.carryMax', 'add', 10]] },
  { id: 'eliteFast', name: '少年老成', desc: '晋升精英所需功绩 −30%',    mods: [['elites.deedsToPromote', 'mul', 0.7]] },
  { id: 'mutation',  name: '活跃基因', desc: '变异幅度 +25%，进化更快',  mods: [['genes.mutation', 'mul', 1.25], ['brain.mutSize', 'mul', 1.25]] },
  { id: 'food',      name: '丰饶',     desc: '所有食物能量 +20%',        mods: [['food.valueMul', 'mul', 1.2]] },
  { id: 'cap',       name: '虫巢扩建', desc: '虫群上限 +200',            mods: [['swarm.cap', 'add', 200]] },
  { id: 'bite',      name: '利齿',     desc: '咬巨兽伤害 +25%',          mods: [['bosses.biteDmgMul', 'mul', 1.25]] },
  { id: 'memory',    name: '传承',     desc: '新虫继承虫王记忆的概率 ×3', mods: [['brain.inheritP', 'mul', 3]] },
  { id: 'brood',     name: '大窝',     desc: '每层开局多孵 20 只',       mods: [['elites.newborns', 'add', 20]] },
  { id: 'upkeep',    name: '节俭',     desc: '所有特征维持消耗 −15%',    mods: [['genes.upkeep', 'mul', 0.85]] },
];
