import { createSim } from '../sim.js';
function run(label, tweak) {
  const S = createSim(); tweak && tweak(S.cfg);
  let eaten = 0;
  for (let t = 0; t < 3600; t++) {
    const q = S.queen, gx = Math.cos(t / 300) * 250, gy = Math.sin(t / 300) * 380, dx = gx - q.x, dy = gy - q.y, l = Math.hypot(dx, dy);
    S.moveQueen(l > 4 ? dx / l : 0, l > 4 ? dy / l : 0); S.step();
  }
  const sprint = S.bugs.reduce((s, b) => s + (b.lastOut ? b.lastOut[1] : 0), 0) / S.bugs.length;
  console.log(label.padEnd(28), 'n', String(S.bugs.length).padStart(4), 'starve', S.deaths.starve || 0, 'births', S.counters.births, 'avgE', S.avgEnergy.toFixed(2), 'avgSprint', sprint.toFixed(2));
}
run('default');
run('sprintCost=0', c => c.brain.sprintCost = 0);
run('sprint off (base 0, mul 0)', c => { c.brain.sprintBase = 0; c.brain.sprintSpdMul = 0; c.brain.sprintCost = 0; });
run('queen static at 0,0');
