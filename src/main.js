// Boot: wire simulation, rendering, input, HUD, modals and the debug panel together, and run the frame loop.
import { createSim } from './sim/sim.js';
import { createRenderer } from './render/render.js';
import { createInput } from './ui/input.js';
import { createHud, $ } from './ui/hud.js';
import { createModals } from './ui/modals.js';
import { createDebug } from './ui/debug.js';

const GAME = { fastSteps: 3, hintDelayMs: 5000, fpsSmooth: 0.05 };

const S = createSim();
const canvas = $('cv');
const R = createRenderer(canvas, S);
const steer = createInput(canvas, () => setTimeout(() => { $('hint').style.opacity = 0; }, GAME.hintDelayMs));
const H = createHud(S, R);
const M = createModals(S);
const D = createDebug(S, R, H);

let fast = false, frame = 0, last = performance.now();
$('fast').onclick = e => { fast = !fast; e.currentTarget.setAttribute('aria-pressed', fast); };
$('info').onclick = () => { M.info = !M.info; M.update(true); };
window.addEventListener('keydown', e => { if (e.key === 'Escape' && M.info) { M.info = false; M.update(true); } });
$('restart').onclick = () => { if (confirm('放弃这一局，从第 1 层重新开始？')) { S.camp.restartRun(); M.update(true); } };

function loop(now) {
  frame++;
  H.fps = H.fps * (1 - GAME.fpsSmooth) + (1000 / Math.max(1, now - last)) * GAME.fpsSmooth; last = now;
  const paused = M.update();
  if (!paused) {
    const [qsx, qsy] = R.toScreen(S.queen.x, S.queen.y);
    const iv = steer(qsx, qsy);
    for (let i = 0, n = fast ? GAME.fastSteps : 1; i < n && S.camp.state === 'play'; i++) { S.moveQueen(iv[0], iv[1]); S.step(); }
  }
  for (const e of S.events) H.onEvent(e);
  S.events.length = 0;
  R.draw(frame);
  H.refresh(frame);
  D.refresh(frame);
  requestAnimationFrame(loop);
}
if (location.hash.includes('debug')) D.setOpen(true);
if (location.hash.includes('skip')) M.intro = false;
window.__swarm = { S, R, H, M, D };   // handy in the browser console
H.refreshNow();
requestAnimationFrame(loop);
