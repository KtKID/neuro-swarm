// All tunable numbers live here. Nothing else in the game hard-codes a gameplay value.
// Units: distances in world units, rates "per frame" (60 frames = 1 second), probabilities 0..1.

export const DEFAULTS = {
  world: {
    halfW: 800, halfH: 500,          // world spans [-halfW, halfW] x [-halfH, halfH]
    iceEdgeX: -330,                  // x < iceEdgeX is ice
    eastEdgeX: 330,                  // x > eastEdgeX is swamp (y > 0) or rock (y <= 0)
  },
  swarm: {
    cap: 1400, startCount: 24, startEnergy: 5, startSpread: 60,
    rescueMin: 8, rescueSpread: 20,
    lifeMin: 1700, lifeRand: 900,
    baseSpeed: 1.7, steerLerp: 0.25, jitter: 0.6,
    formBase: 14, formPerSqrt: 7, formSpin: 0.004,
    followDist: 30, followMax: 1,
    chargeRange: 100, chargeFollowDist: 25, chargeFollowMax: 1.6,
    strayExtra: 110, strayPull: 2.5, straySpeed: 2.6,
    foodSense: 55, foodPull: 1.2, eatDist: 5,
  },
  genes: {
    ancestor: { spd: 0.15, size: 0.15, jaw: 0.05, fur: 0.05, shell: 0.05 },
    startSpread: 0.04, mutation: 0.04, rescueMutation: 0.05,
    splitEnergy: 8, baseCost: 0.006, upkeep: 0.025, furUpkeepInIce: 0.2,
  },
  zones: {
    coldDrain: 0.045, coldSizeRelief: 0.3,
    ambushRate: 0.0045, crushRate: 0.0012,
  },
  food: {
    value: { grass: 5, ice: 8, swamp: 6, nut: 10, meat: 3 },
    cap: { grass: 650, ice: 420, swamp: 300, nut: 360 },
    chance: { grass: 1, ice: 0.9, swamp: 0.8, nut: 0.8 },
    spawnTries: 5, startTries: 300,
    nutJawBase: 0.15, nutJawMul: 1.1,
  },
  predators: {
    count: 8, spawn: [400, 750, 60, 460],
    senseR: 140, catchR: 8, catchBase: 0.9, shellRelief: 0.4,
    cdHit: 10, cdMiss: 4, speed: 2.9, wander: 0.4,
    leashX: 340, leashY: 20, leashPush: 3,
    fleeR: 70, fleePush: 3, fleeSpeedMul: 2.6,
  },
  brain: {
    hidden: 5, initHidden: 0.8, initOut: 0.25,
    mutRate: 0.2, mutSize: 0.3,
    senseR: 150, energyNorm: 10, queenNorm: 100,
    pushWeight: 1.5, sprintBase: 0.6, sprintSpdMul: 1.4, sprintCost: 0.008,
    behaviorR: 70, memorySize: 40, inheritP: 0.01,
  },
  queen: {
    baseSpeed: 1.3, spdSpeed: 1.8, baseHp: 100, sizeHp: 150,
    biteBase: 0.05, biteJaw: 0.6, biteSizeBase: 0.6, armorPerShell: 0.7,
    regenGrass: 0.3, regenElse: 0.03,
    coldDmg: 0.05, ambushRate: 0.006, ambushDmg: 5, crushRate: 0.004, crushDmg: 5,
    predR: 14, predDmg: 0.5, biteReach: 14, rockContactDmg: 0.07, frostAuraDmg: 0.08, levelDmgMul: 0.15,
    downFrames: 120, downLossP: 0.3, hurtFrames: 8, hurtThreshold: 0.3, boundsPad: 10,
  },
  bosses: {
    perType: 2, startR: 34, baseR: 30, rPerLvl: 3, rMaxBonus: 20,
    hpBase: 60, hpPerLvl: 40, firstCd: 120, respawn: 300, lvlMul: 0.2,
    biteReach: 16, biteDmgBase: 0.01, biteDmgJaw: 0.06, biteSizeBase: 0.6,
    biteEnergyBase: 0.035, biteEnergyJaw: 0.08,
    dropBase: 30, dropPerLvl: 10, dropSpread: 1.8,
    warnFrames: 30, attackReach: 50, hitFrac: 0.35, minWarned: 3, queenHurtFrames: 12,
    rock: { period: 180, shellSave: 0.6, queenDmg: 10, spawn: [420, 720, -440, -80] },
    swamp: { period: 140, queenDmg: 8, huntR: 240, speed: 0.7, windSpeed: 0.15, wander: 0.2, spawn: [400, 740, 70, 440], bounds: [345, 785, 20, 485] },
    ice: { auraR: 70, auraKill: 0.002, spawn: [-760, -420, -420, 420] },
  },
  metrics: {
    every: 30, minSamples: 30, emaReact: 0.2, emaDodge: 0.15,
    learnOn: 0.35, learnOff: 0.12, braveOn: 0.3, afraidOn: -0.3, boldReset: 0.1,
    mutTh: [0.35, 0.65], mutHyst: 0.12,
    historyEvery: 60, historyLen: 61,
  },
};

// Chinese label for every parameter, shown in the debug panel.
export const LABELS = {
  world: ['世界', { halfW: '半宽', halfH: '半高', iceEdgeX: '冰原右边界 x', eastEdgeX: '毒沼/岩区左边界 x' }],
  swarm: ['虫群行为', {
    cap: '数量上限', startCount: '开局数量', startEnergy: '初始能量', startSpread: '开局分布半径',
    rescueMin: '保底数量', rescueSpread: '保底补虫散布', lifeMin: '寿命下限（帧）', lifeRand: '寿命随机加成（帧）',
    baseSpeed: '基础速度', steerLerp: '转向平滑', jitter: '随机抖动',
    formBase: '队形基础半径', formPerSqrt: '队形半径 × √数量', formSpin: '队形旋转速度',
    followDist: '跟随拉力距离', followMax: '跟随拉力上限',
    chargeRange: '冲锋判定距离（虫王到巨兽）', chargeFollowDist: '冲锋时拉力距离', chargeFollowMax: '冲锋时拉力上限',
    strayExtra: '掉队判定距离', strayPull: '掉队回追拉力', straySpeed: '掉队回追速度',
    foodSense: '觅食范围', foodPull: '觅食拉力', eatDist: '吃到的距离',
  }],
  genes: ['基因与能量', {
    ancestor: '祖先基因', startSpread: '开局基因散布', mutation: '繁殖变异幅度', rescueMutation: '保底补虫变异幅度',
    splitEnergy: '分裂所需能量', baseCost: '基础消耗/帧', upkeep: '特征维持消耗 × 特征值', furUpkeepInIce: '冰原里厚毛维持系数',
  }],
  zones: ['区域危险', { coldDrain: '冰原寒冷消耗', coldSizeRelief: '体型减寒系数', ambushRate: '毒沼伏击概率/帧', crushRate: '岩区落石概率/帧' }],
  food: ['食物', { value: '能量值', cap: '数量上限', chance: '每次生成概率', spawnTries: '每帧生成尝试次数', startTries: '开局生成次数', nutJawBase: '坚果基础系数', nutJawMul: '坚果 × 大颚系数' }],
  predators: ['毒沼捕食者', {
    count: '数量', spawn: '出生范围 [x0,x1,y0,y1]', senseR: '感知范围', catchR: '捕捉距离', catchBase: '捕捉基础概率', shellRelief: '甲壳减免',
    cdHit: '抓到后冷却', cdMiss: '扑空后冷却', speed: '速度', wander: '游荡转向', leashX: '活动区左边界', leashY: '活动区下边界', leashPush: '回区推力',
    fleeR: '虫子逃跑距离', fleePush: '逃跑推力', fleeSpeedMul: '逃跑速度 × 腿长',
  }],
  brain: ['小脑子（神经网络）', {
    hidden: '隐藏层神经元（改后需重新开始）', initHidden: '初始权重幅度：隐藏层', initOut: '初始权重幅度：输出层',
    mutRate: '权重变异比例', mutSize: '权重变异幅度', senseR: '感知巨兽范围', energyNorm: '能量归一化', queenNorm: '虫王距离归一化',
    pushWeight: '推力权重', sprintBase: '冲刺基础加速', sprintSpdMul: '冲刺 × 腿长', sprintCost: '冲刺消耗',
    behaviorR: '行为统计范围（巨兽半径外）', memorySize: '虫王记忆容量', inheritP: '继承记忆概率',
  }],
  queen: ['虫王', {
    baseSpeed: '基础移速', spdSpeed: '移速 × 腿长', baseHp: '基础血量', sizeHp: '血量 × 体型',
    biteBase: '咬合基础', biteJaw: '咬合 × 大颚', biteSizeBase: '咬合体型基数', armorPerShell: '护甲 × 甲壳',
    regenGrass: '草原回血/帧', regenElse: '其他区域回血/帧',
    coldDmg: '冰原寒冷伤害/帧', ambushRate: '毒沼受伏概率/帧', ambushDmg: '伏击伤害', crushRate: '岩区落石概率/帧', crushDmg: '落石伤害',
    predR: '被捕食者咬的距离', predDmg: '捕食者伤害/帧', biteReach: '咬巨兽距离', rockContactDmg: '贴身岩甲兽伤害/帧', frostAuraDmg: '寒气伤害/帧', levelDmgMul: '巨兽等级伤害系数',
    downFrames: '倒地时长（帧）', downLossP: '倒下时虫群损失比例', hurtFrames: '受伤闪烁帧', hurtThreshold: '受伤闪烁阈值', boundsPad: '地图边缘留白',
  }],
  bosses: ['巨兽', {
    perType: '每种数量（需重新开始）', startR: '初始半径', baseR: '基础半径', rPerLvl: '半径/等级', rMaxBonus: '半径成长上限',
    hpBase: '基础血量', hpPerLvl: '血量/等级', firstCd: '首次攻击冷却', respawn: '复活时间（帧）', lvlMul: '等级伤害系数',
    biteReach: '虫子可咬距离', biteDmgBase: '虫子咬伤基础', biteDmgJaw: '虫子咬伤 × 大颚', biteSizeBase: '虫子咬伤体型基数',
    biteEnergyBase: '咬巨兽回能基础/帧', biteEnergyJaw: '咬巨兽回能 × 大颚',
    dropBase: '掉落数量基础', dropPerLvl: '掉落数量/等级', dropSpread: '掉落散布 × 半径',
    warnFrames: '蓄力时长（帧）', attackReach: '攻击范围（半径外）', hitFrac: '范围内命中比例', minWarned: '躲开率统计最少样本', queenHurtFrames: '虫王受击闪烁帧',
    rock: '岩甲兽', swamp: '沼泽巨蛙', ice: '霜鬃兽',
  }],
  metrics: ['统计与提示', {
    every: '统计间隔（帧）', minSamples: '最少样本', emaReact: '躲闪平滑系数', emaDodge: '躲开率平滑系数',
    learnOn: '学会躲闪阈值', learnOff: '忘记躲闪阈值', braveOn: '敢靠近阈值', afraidOn: '怕巨兽阈值', boldReset: '胆量回中阈值',
    mutTh: '变异提示阈值', mutHyst: '变异提示回滞', historyEvery: '死因统计快照间隔（帧）', historyLen: '快照保留个数',
  }],
};

// Sub-labels for nested boss sections.
export const SUBLABELS = {
  rock: { period: '攻击周期（帧）', shellSave: '甲壳抗砸 × 甲壳', queenDmg: '砸中虫王伤害', spawn: '出生范围' },
  swamp: { period: '攻击周期（帧）', queenDmg: '咬中虫王伤害', huntR: '追击虫王距离', speed: '移动速度', windSpeed: '蓄力时速度', wander: '游荡转向', spawn: '出生范围', bounds: '活动范围' },
  ice: { auraR: '寒气范围（半径外）', auraKill: '寒气冻死概率/帧', spawn: '出生范围' },
  ancestor: { spd: '腿长', size: '体型', jaw: '大颚', fur: '厚毛', shell: '甲壳' },
  value: { grass: '草籽', ice: '冰晶', swamp: '浆果', nut: '坚果', meat: '肉' },
  cap: { grass: '草籽', ice: '冰晶', swamp: '浆果', nut: '坚果' },
  chance: { grass: '草籽', ice: '冰晶', swamp: '浆果', nut: '坚果' },
};

export const TRAITS = ['spd', 'size', 'jaw', 'fur', 'shell'];
export const TRAIT_NAMES = { spd: '腿长', size: '体型', jaw: '大颚', fur: '厚毛', shell: '甲壳' };
export const MUT_NAMES = { spd: ['细长腿', '疾行足'], size: ['大个子', '巨躯'], jaw: ['小钳子', '巨颚'], fur: ['绒毛', '厚毛'], shell: ['薄壳', '重甲'] };
export const BOSS_NAMES = { rock: '岩甲兽', ice: '霜鬃兽', swamp: '沼泽巨蛙' };
export const BOSS_DROP = { rock: 'nut', ice: 'ice', swamp: 'swamp' };
export const DEATH_NAMES = {
  starve: '饿死', old: '老死', ambush: '毒沼伏击', crush: '岩区落石', predator: '捕食者', frogBite: '巨蛙咬',
  rockStomp: '岩甲兽砸', frost: '寒气冻死', queenDown: '虫王倒下连带', replaced: '满员被顶替',
};

export const cloneCfg = c => JSON.parse(JSON.stringify(c));
