// Fast sanity checks (about 10 s): every zone runs without NaN or runaway populations, and the campaign
// state machine goes reward -> choose -> next layer, death -> retry, restart.  Usage: node tests/check.js
import { createSim } from '../src/sim/sim.js';
import { TRAIT_KEYS } from '../src/config/index.js';

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FAIL ') + msg); if (!cond) fails++; };
const roam = (S, t) => { const a = t / 500, gx = Math.cos(a) * 600, gy = Math.sin(a * 1.7) * 380, q = S.queen, dx = gx - q.x, dy = gy - q.y, l = Math.hypot(dx, dy) || 1; S.moveQueen(dx / l, dy / l); };

console.log('zones (2 game-minutes each, bosses removed, queen roaming):');
for (const zone of Object.keys(createSim().cfg.zones)) {
  const S = createSim(); S.loadLevel(zone, []); S.mons.length = 0; S.lord = null;
  let peak = 0, low = Infinity;
  for (let t = 1; t <= 7200 && S.camp.state === 'play'; t++) { roam(S, t); S.step(); S.events.length = 0; if (t > 1800) { peak = Math.max(peak, S.bugs.length); low = Math.min(low, S.bugs.length); } }
  const finite = TRAIT_KEYS.every(k => Number.isFinite(S.avg[k])) && Number.isFinite(S.queen.hp);
  ok(finite && peak <= S.cfg.swarm.cap, `${zone.padEnd(8)} n=${S.bugs.length} (min ${low}, peak ${peak}) queen ${S.queen.hp.toFixed(0)}/${S.queen.maxHp.toFixed(0)} state=${S.camp.state}`);
}

console.log('campaign flow:');
{
  const S = createSim();
  ok(S.camp.state === 'play' && S.camp.layer === 0 && S.camp.zoneKey === 'grass', 'starts on layer 1 in the grass');
  for (let t = 0; t < 600; t++) { roam(S, t); S.step(); }
  S.bugs.slice(0, 12).forEach(b => { b.elite = true; b.deeds = 20; });
  S.lord.hp = 0; S.step();
  ok(S.camp.state === 'reward' && S.camp.offers.upgrades.length === S.cfg.campaign.upgradeChoices, 'killing the lord offers a fixed unlock + 3 upgrades');
  const before = S.cfg.attrs.split.base;
  S.camp.pickUpgrade(S.camp.offers.upgrades[0].id);
  ok(S.cfg.attrs.split.base === before - 1, 'beetle unlock applied (split energy −1)');
  ok(S.camp.state === 'choose' && S.camp.choices.length === 2, 'two zones offered for layer 2');
  const zone = S.camp.choices[0];
  S.camp.chooseZone(zone);
  ok(S.camp.layer === 1 && S.camp.zoneKey === zone && S.bugs.filter(b => b.elite).length === 12, `layer 2 (${zone}) starts with the 12 carried elites`);
  ok(S.bugs.length === 12 + S.cfg.elites.newborns, `plus ${S.cfg.elites.newborns} newborns`);
  S.queen.hp = -1; S.step();
  ok(S.camp.state === 'dead', 'queen death stops the level');
  S.camp.retryLayer();
  ok(S.camp.state === 'play' && S.camp.layer === 1 && S.camp.zoneKey === zone && S.bugs.filter(b => b.elite).length === 12, 'retry restores the layer with the same carried elites');
  ok(S.cfg.attrs.split.base === before - 1, 'retry keeps earned upgrades');
  S.camp.restartRun();
  ok(S.camp.layer === 0 && S.cfg.attrs.split.base === before && S.camp.buffs.length === 0, 'restart wipes the run');
}
{
  const S = createSim(), L = S.cfg.campaign.layers.length;
  for (let i = 0; i < L; i++) { S.lord.hp = 0; S.step(); S.camp.pickUpgrade(S.camp.offers.upgrades[0].id); if (S.camp.state === 'choose') S.camp.chooseZone(S.camp.choices[0]); }
  ok(S.camp.state === 'victory', `clearing all ${L} layers wins`);
  S.camp.continueEndless(); ok(S.camp.state === 'choose', 'endless mode offers another layer');
  S.camp.chooseZone(S.camp.choices[0]); ok(S.camp.layer === L && S.level.diff > 1 + S.cfg.campaign.diffPerLayer * (L - 1), 'endless layer is harder');
}
console.log('queen vs bosses (every zone, queen parked on each minor for 20 s):');
for (const zone of Object.keys(createSim().cfg.zones)) {
  const S = createSim(); S.loadLevel(zone, []);
  let finite = true;
  for (const m of S.mons.filter(m => !m.lord)) for (let t = 0; t < 1200 && S.camp.state === 'play'; t++) {
    S.queen.x = m.x - m.r - 8; S.queen.y = m.y; S.step(); S.events.length = 0;
    if (!Number.isFinite(S.queen.hp) || !Number.isFinite(m.hp)) finite = false;
  }
  ok(finite, `${zone.padEnd(8)} queen hp ${S.queen.hp.toFixed(0)}, state ${S.camp.state}`);
}
console.log('attributes:');
{
  const { attrsOf, breakdown, traitEffects } = await import('../src/sim/attrs.js');
  const S = createSim(), C = S.cfg, z = C.zones.ice;
  const g = Object.fromEntries(TRAIT_KEYS.map(k => [k, Math.random()]));
  const at = attrsOf(C, g, z);
  let sumsOk = true;
  for (const key of [...Object.keys(C.attrs), 'upkeep']) {
    const bd = breakdown(C, g, key, z), total = key === 'upkeep' ? at.upkeep * 60 : at[key];
    if (Math.abs(bd.base + bd.parts.reduce((s, p) => s + p[1], 0) - bd.raw) > 1e-9 || Math.abs(bd.total - total) > 1e-9) { sumsOk = false; console.log('   mismatch', key, bd, total); }
  }
  ok(sumsOk, 'every attribute = base + its trait parts (as shown in the tooltip), clamped');
  ok(TRAIT_KEYS.every(k => traitEffects(C, k, 0.5, z).length > 1), 'every trait adds to at least one attribute besides upkeep');
  ok(attrsOf(C, { ...g, wing: C.flight.min }, z).fly && !attrsOf(C, { ...g, wing: C.flight.min - 0.01 }, z).fly, `flight starts exactly at wing ${C.flight.min}`);
  const fast = attrsOf(C, { ...g, wing: C.flight.min }, z).speed - attrsOf(C, { ...g, wing: C.flight.min - 0.01 }, z).speed;
  ok(fast > C.flight.speed * 0.9, `flyers are faster (+${fast.toFixed(2)})`);
}
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
