// Boss kinds. Behaviour is assembled from parts:
//   move:   'static' | 'wander' | 'hunt' (chases the queen) | 'water' (hunts but stays in water)
//   attack: 'burst' (winds up, then hits random bugs in reach) | 'aura' (constant frost around it)
//   saves:  [trait, mul] pairs; each gives a hit bug an independent chance to shrug the hit off
export const BOSS_KINDS = {
  beetle: { name: '草原甲虫', move: 'wander', attack: 'burst', period: 170, saves: [['armor', 1]], flierDodge: 0.5, queenDmg: 7, speed: 0.35 },
  // saves: [attribute, mul]: a hit bug survives with chance attribute × mul. flierDodge: flyers dodge ground stomps.
  // gate: only bugs whose attribute reaches `min` can enter the ring (body + auraR) and bite; the rest are held at its edge.
  frost:  { name: '霜鬃兽',   move: 'static', attack: 'aura',  auraR: 70, auraKill: 0, queenAura: 0.08, saves: [],
            gate: { attr: 'cold', min: 0.4, ring: '寒气圈', verb: '进圈' } },
  frog:   { name: '沼泽巨蛙', move: 'hunt',   attack: 'burst', period: 140, saves: [['evade', 0.6]], queenDmg: 8, speed: 0.7, huntR: 240 },
  golem:  { name: '岩甲兽',   move: 'static', attack: 'burst', period: 180, saves: [['armor', 1]], flierDodge: 0.5, queenDmg: 10, touch: true },
  lizard: { name: '熔岩蜥',   move: 'wander', attack: 'burst', period: 150, saves: [['hot', 0.8]], queenDmg: 9, speed: 0.5 },
  pike:   { name: '湖中巨鲶', move: 'water',  attack: 'burst', period: 130, saves: [['swim', 0.6]], queenDmg: 9, speed: 0.9, huntR: 300 },
};

// Shared boss numbers. Minors respawn stronger; the lord is the level's goal.
export const BOSSES = {
  minorsPerLevel: 2, startR: 34, baseR: 30, rPerLvl: 3, rMaxBonus: 20,
  hpBase: 60, hpPerLvl: 40, hpPerLayer: 1.1, firstCd: 120, respawn: 300, lvlMul: 0.2,
  biteReach: 16, biteSpacing: 6, biteDmgMul: 1,   // a bug's bite = its 攻击 attribute × biteDmgMul
  biteEnergy: 0.5,   // energy a bug gains per point of damage it bites
  dropBase: 30, dropPerLvl: 10, dropSpread: 1.8,
  warnFrames: 40, attackReach: 50, hitFrac: 0.25, minWarned: 3, queenHurtFrames: 12,
  wanderTurn: 0.2, turnRate: 0.06, blockedFrames: 40, windSlow: 0.2,
  minorArea: [-0.2, 0.9, 0.85],   // minors spawn in x ∈ [a, b] × halfW, |y| < c × halfH
  waterJitter: 30,
  lord: { prefix: '领主·', hpMul: 6, rMul: 1.8, dmgMul: 1.4, periodMul: 0.85, reachMul: 1.3, dropMul: 3, lvl: 2 },
};
