// Boot: wire the simulation, rendering, input and HUD together, and run the frame loop.
import { createSim } from './sim.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';

const GAME = { fastSteps: 2, hintDelayMs: 4000, fpsSmooth: 0.05 };

const S = createSim();
const canvas = document.getElementById('cv');
const R = createRenderer(canvas, S);
const steer = createInput(canvas, () => setTimeout(() => { document.getElementById('hint').style.opacity = 0; }, GAME.hintDelayMs));
const H = createHud(S, R);

let fast = false, frame = 0, last = performance.now();
const restart = () => { S.reset(); R.camX = R.camY = 0; H.resetGoals(); };
H.onRestart = restart;
document.getElementById('restart').onclick = restart;
document.getElementById('fast').onclick = e => { fast = !fast; e.currentTarget.setAttribute('aria-pressed', fast); };

function loop(now) {
  frame++;
  H.fps = H.fps ? H.fps * (1 - GAME.fpsSmooth) + (1000 / Math.max(1, now - last)) * GAME.fpsSmooth : 60; last = now;
  const [qsx, qsy] = R.toScreen(S.queen.x, S.queen.y);
  const iv = steer(qsx, qsy);
  S.moveQueen(iv[0], iv[1]);
  for (let i = 0, n = fast ? GAME.fastSteps : 1; i < n; i++) S.step();
  for (const e of S.events) H.onEvent(e);
  S.events.length = 0;
  R.draw(frame);
  H.refresh(frame);
  if (location.hash === '#debug') H.setDebug(true);
requestAnimationFrame(loop);
}
if (location.hash === '#debug') H.setDebug(true);
requestAnimationFrame(loop);
