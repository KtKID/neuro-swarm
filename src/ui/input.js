// Player input -> a steering vector for the queen. Keys: WASD / arrows. Touch (phones): drag like a joystick.
// The mouse does not steer.
export const INPUT = { dragDead: 10, dragFull: 80 };

export function createInput(canvas, onFirstUse) {
  let drag = null, used = false; const keys = {};
  const first = () => { if (!used) { used = true; onFirstUse && onFirstUse(); } };
  canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; drag = { s: [e.clientX, e.clientY], cur: [e.clientX, e.clientY] }; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} first(); });
  canvas.addEventListener('pointermove', e => { if (drag && e.pointerType !== 'mouse') drag.cur = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  window.addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; keys[e.key.toLowerCase()] = true; first(); });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; drag = null; });

  return () => {
    const x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
    const y = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
    if (x || y) { const l = Math.hypot(x, y); return [x / l, y / l]; }
    if (drag) {
      const dx = drag.cur[0] - drag.s[0], dy = drag.cur[1] - drag.s[1], l = Math.hypot(dx, dy);
      if (l < INPUT.dragDead) return [0, 0];
      const m = Math.min(1, l / INPUT.dragFull); return [dx / l * m, -dy / l * m];
    }
    return [0, 0];
  };
}
