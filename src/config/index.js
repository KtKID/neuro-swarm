// One config object per run. Upgrades and unlocks modify the run's copy, never DEFAULTS.
import { SIM } from './sim.js';
import { TRAITS, TRAIT_KEYS } from './traits.js';
import { ATTRS, ATTR_KEYS, FLIGHT, UPKEEP } from './attributes.js';
import { ZONES } from './zones.js';
import { BOSS_KINDS, BOSSES } from './bosses.js';
import { CAMPAIGN, UNLOCKS, UPGRADES } from './campaign.js';

export const DEFAULTS = {
  ...SIM,
  traits: TRAITS,
  attrs: ATTRS,
  flight: FLIGHT,
  upkeepInfo: UPKEEP,
  zones: ZONES,
  bossKinds: BOSS_KINDS,
  bosses: BOSSES,
  campaign: CAMPAIGN,
  unlocks: UNLOCKS,
  upgrades: UPGRADES,
};

export { TRAIT_KEYS, ATTR_KEYS };
export const cloneCfg = c => JSON.parse(JSON.stringify(c));

// Apply a list of [path, 'mul' | 'add', value] mods to a config.
export function applyMods(cfg, mods) {
  for (const [path, op, v] of mods) {
    const keys = path.split('.'), last = keys.pop();
    const obj = keys.reduce((o, k) => o[k], cfg);
    obj[last] = op === 'mul' ? obj[last] * v : obj[last] + v;
  }
}

export const DEATH_NAMES = {
  starve: '饿死', old: '老死', ambush: '伏击', crush: '落石', wasp: '黄蜂', drown: '淹死', burn: '岩浆烧死',
  frost: '寒气冻死', replaced: '满员被顶替', queenFall: '虫王倒下',
};
export const ZONE_GROUND = ['grass', 'ice', 'swamp', 'rock', 'volcano', 'lake'];
