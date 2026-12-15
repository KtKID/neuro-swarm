// Core simulation numbers. Units: world units, per-frame rates (60 frames = 1 s), probabilities 0..1.
export const SIM = {
  world: { halfW: 800, halfH: 500 },
  swarm: {
    cap: 900, rescueMin: 15, rescueSpread: 20, startSpread: 60,
    lifeMin: 1700, lifeRand: 900, startEnergy: 6,
    baseSpeed: 1.7, steerLerp: 0.25, jitter: 0.6,
    formBase: 14, formPerSqrt: 7, formSpin: 0.004,
    followDist: 30, followMax: 1,
    chargeRange: 100, chargeRing: 2, chargeDepth: 12, siegeFill: 1.2, chargeFollowDist: 25, chargeFollowMax: 1.6,
    strayExtra: 110, strayPull: 2.5, straySpeed: 2.6, keepUp: 1.15, strayBoost: 1.3,
    foodSense: 55, foodPull: 1.2, eatDist: 5,
  },
  genes: {
    startSpread: 0.04, mutation: 0.06, rescueMutation: 0.05,
    splitEnergy: 12, splitMin: 6, matureAge: 250, hungerBurn: 3, baseCost: 0.004, upkeep: 0.016,
    fecundSplitCut: 0.45, fecundLifeCut: 0.2,
    lifeGeneMul: 2.0,          // lifespan × (1 + 长寿 × this)
    lifeSplitAdd: 3,           // extra energy needed to split × 长寿 (the r/K trade-off)
  },
  hazards: {
    cold: { drain: 0.07, freeze: 0.0006, sizeRelief: 0.3, heatPenalty: 0.8, furUpkeepFactor: 0.2 },
    heat: { drain: 0.04, furPenalty: 0.8, heatUpkeepFactor: 0.3 },
    ambush: { rate: 0.0008 },
    crush: { rate: 0.0012, wingRelief: 0.7 },
  },
  terrain: {
    waterDrain: 0.03, waterDrown: 0.0015, waterSlow: 0.5, swimWaterBonus: 0.4, swimLandSlow: 0.2,
    lavaHeat: 0.06, lavaBurn: 0.008, wingRelief: 0.85, wingSpeed: 0.5,
    tries: 60,               // placement attempts per patch
  },
  food: {
    value: { grass: 8, ice: 12, swamp: 9, nut: 14, meat: 4, algae: 11, ember: 13 },
    // [trait, base, per trait]: these foods are only worth much to bugs with the right trait
    traitScale: { nut: ['jaw', 0.15, 1.1], algae: ['swim', 0.2, 1.0], ember: ['heat', 0.15, 1.1] },
    where: { algae: 'water', ember: 'land', grass: 'land', ice: 'land', swamp: 'land', nut: 'land' },
    valueMul: 1, capMul: 1.8, gateInset: 4, regrow: 600, regrowRand: 1, placeTries: 12,
  },
  wasps: {
    senseR: 140, catchR: 8, catchBase: 0.6, shellRelief: 0.4,
    flyerPreference: 1.0, flyerCatch: 0.6, maxCatch: 0.95,
    cdHit: 90, cdMiss: 4, speed: 2.9, wander: 0.4,
    hp: 5, biteReach: 9, queenBiteMul: 1, respawn: 900, drops: 4, spawnMinX: 0,
  },
  brain: {
    hidden: 6, initHidden: 0.8, initOut: 0.25,
    mutRate: 0.2, mutSize: 0.3,
    senseR: 150, waspSenseR: 120, hazardSenseR: 90,
    energyNorm: 10, queenNorm: 100,
    bossPush: 1.5, waspPush: 2.5, hazardPush: 2.0,
    sprintBase: 0.6, sprintSpdMul: 1.4, sprintCost: 0.005,
    behaviorR: 70, hazardMin: 0.25, memorySize: 40, inheritP: 0.01,
  },
  queen: {
    baseSpeed: 1.3, spdSpeed: 1.8, wingSpeed: 0.6,
    baseHp: 100, sizeHp: 150,
    biteBase: 0.05, biteJaw: 0.6, biteSizeBase: 0.6, armorPerShell: 0.7,
    regenSafe: 0.3, regenElse: 0.04,
    coldDmg: 0.015, heatDmg: 0.015, waterDmg: 0.05, lavaDmg: 0.3,
    ambushRate: 0.002, ambushDmg: 5, crushRate: 0.002, crushDmg: 5,
    waspR: 14, waspDmg: 0.12, biteReach: 14, touchDmg: 0.07, levelDmgMul: 0.15,
    hurtFrames: 8, hurtThreshold: 0.3, boundsPad: 10,
  },
  elites: {
    deedsToPromote: 6, deedBite: 0.02, deedDodge: 2, deedKill: 4,
    lifeBonus: 1800, lifePerDeed: 40, lifeCapMul: 4,
    biteMul: 1.5, carryMax: 30, minCarry: 6, newborns: 40,
  },
  metrics: {
    gateSteps: [0.1, 0.3, 0.6],   // toast when this share of the swarm can pass the lord's gate
    every: 30, minSamples: 30, ema: 0.2, emaDodge: 0.15,
    learnOn: 0.35, learnOff: 0.12, braveOn: 0.3, afraidOn: -0.3, boldReset: 0.1,
    fleeOn: 0.3, fleeOff: 0.1, avoidOn: 0.3, avoidOff: 0.1,
    mutTh: [0.35, 0.65], mutHyst: 0.12, historyEvery: 60, historyLen: 61,
  },
};
