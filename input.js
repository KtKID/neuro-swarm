// Player input -> a steering vector for the queen. Mouse: point where to go. Touch: drag like a joystick. Keys: WASD / arrows.
export const INPUT = { mouseDead: 24, mouseFull: 140, dragDead: 10, dragFull: 80 };

export function createInput(canvas, onFirstUse) {
  let mouse = null, drag = null, used = false; const keys = {};
  const first = () => { if (!used) { used = true; onFirstUse && onFirstUse(); } };
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mouse = [e.clientX, e.clientY]; else if (drag) drag.cur = [e.clientX, e.clientY]; first(); });
  canvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { drag = { s: [e.clientX, e.clientY], cur: [e.clientX, e.clientY] }; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} } first(); });
  canvas.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') drag = null; });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') mouse = null; });
  window.addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; keys[e.key.toLowerCase()] = true; first(); });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse = null; drag = null; });

  // qsx, qsy: the queen's position on screen
  return (qsx, qsy) => {
    const x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
    const y = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
    if (x || y) { const l = Math.hypot(x, y); return [x / l, y / l]; }
    if (drag) {
      const dx = drag.cur[0] - drag.s[0], dy = drag.cur[1] - drag.s[1], l = Math.hypot(dx, dy);
      if (l < INPUT.dragDead) return [0, 0];
      const m = Math.min(1, l / INPUT.dragFull); return [dx / l * m, -dy / l * m];
    }
    if (mouse) {
      const dx = mouse[0] - qsx, dy = mouse[1] - qsy, l = Math.hypot(dx, dy);
      if (l < INPUT.mouseDead) return [0, 0];
      const m = Math.min(1, (l - INPUT.mouseDead) / INPUT.mouseFull); return [dx / l * m, -dy / l * m];
    }
    return [0, 0];
  };
}
