// The climb: play a level -> kill its lord -> take the lord's unlock and pick one upgrade -> choose the next zone.
// Only the queen's memory and the swarm's best (elites, by deeds) cross to the next level: that crossing is
// itself a selection event, and it favours long-lived bugs that had time to earn deeds.
import { DEFAULTS, cloneCfg, applyMods } from '../config/index.js';
import { sampleN, rnd, pick } from './util.js';

export function createCampaign(S) {
  const camp = { state: 'play', layer: 0, zoneKey: null, visited: [], buffs: [], offers: null, choices: null, snapshot: null, endless: false };
  const K = () => S.cfg.campaign;

  const strip = b => ({ g: { ...b.g }, w: b.w.slice(), deeds: b.deeds, elite: b.elite, gen: b.gen, lifeLeft: b.life - b.age, baseLife: b.baseLife });

  // The swarm's best by deeds; never fewer than minCarry so a weak run can still continue.
  function selectCarry() {
    const E = S.cfg.elites;
    const ranked = S.bugs.slice().sort((a, b) => (b.elite - a.elite) || (b.deeds - a.deeds));
    const elites = ranked.filter(b => b.elite).slice(0, E.carryMax);
    const carry = elites.length >= E.minCarry ? elites : ranked.slice(0, E.minCarry);
    return carry.map(strip);
  }

  function offersFor(layer) {
    const layers = K().layers, all = Object.keys(S.cfg.zones);
    const pool = layer < layers.length ? layers[layer] : all;
    const fresh = pool.filter(z => !camp.visited.includes(z)), rest = pool.filter(z => camp.visited.includes(z));
    return sampleN(fresh, K().offersPerLayer).concat(sampleN(rest, Math.max(0, K().offersPerLayer - fresh.length)));
  }

  function enter(zoneKey, carry) {
    camp.zoneKey = zoneKey; camp.state = 'play';
    if (!camp.visited.includes(zoneKey)) camp.visited.push(zoneKey);
    camp.snapshot = { cfg: cloneCfg(S.cfg), carry: JSON.parse(JSON.stringify(carry)), memory: S.memory.map(w => w.slice()), layer: camp.layer, zoneKey, visited: camp.visited.slice(), buffs: camp.buffs.slice() };
    S.loadLevel(zoneKey, carry);
    S.events.push({ type: 'levelStart', zone: zoneKey, layer: camp.layer });
  }

  camp.startRun = () => {
    S.cfg = cloneCfg(S.baseCfg); S.memory = [];
    Object.assign(camp, { layer: 0, visited: [], buffs: [], offers: null, choices: null, endless: false });
    S.resetRunStats();
    enter(K().layers[0][0], []);
  };

  camp.onLordKilled = lord => {
    camp.state = 'reward'; S.runStats.lords++;
    camp.offers = { unlock: { kind: lord.kind, ...S.cfg.unlocks[lord.kind] }, upgrades: sampleN(S.cfg.upgrades, K().upgradeChoices) };
    S.events.push({ type: 'levelClear', layer: camp.layer, name: lord.name });
  };

  camp.pickUpgrade = id => {
    if (camp.state !== 'reward') return;
    const up = camp.offers.upgrades.find(u => u.id === id) || camp.offers.upgrades[0];
    applyMods(S.cfg, camp.offers.unlock.mods); applyMods(S.cfg, up.mods);
    camp.buffs.push({ name: camp.offers.unlock.name, desc: camp.offers.unlock.desc, fixed: true }, { name: up.name, desc: up.desc });
    const last = camp.layer + 1 >= K().layers.length;
    if (last && !camp.endless) { camp.state = 'victory'; return; }
    camp.choices = offersFor(camp.layer + 1); camp.state = 'choose';
  };

  camp.chooseZone = zoneKey => {
    if (camp.state !== 'choose') return;
    const carry = selectCarry();
    camp.layer++; S.runStats.maxLayer = Math.max(S.runStats.maxLayer, camp.layer);
    enter(zoneKey, carry);
  };

  camp.continueEndless = () => {
    if (camp.state !== 'victory') return;
    camp.endless = true; camp.choices = offersFor(camp.layer + 1); camp.state = 'choose';
  };

  camp.onQueenDeath = () => { if (camp.state === 'play') { camp.state = 'dead'; S.events.push({ type: 'queenDead' }); } };

  camp.retryLayer = () => {
    const s = camp.snapshot; if (!s) return camp.startRun();
    S.cfg = cloneCfg(s.cfg); S.memory = s.memory.map(w => w.slice());
    Object.assign(camp, { layer: s.layer, visited: s.visited.slice(), buffs: s.buffs.slice() });
    S.runStats.retries++;
    enter(s.zoneKey, JSON.parse(JSON.stringify(s.carry)));
  };

  camp.restartRun = () => camp.startRun();
  camp.layerCount = () => K().layers.length;
  return camp;
}

export { DEFAULTS, rnd, pick };
