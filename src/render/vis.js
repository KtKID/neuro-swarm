// Visual-only constants and the bug "body plan": which parts a genome grows and where.
// Nothing here changes gameplay. The same layout feeds the three.js swarm and the 2D portraits in the panel.
const TAU = Math.PI * 2;

export const VIS = {
  clear: 0x1b2617,
  ground: {   // per zone: base colour and speckles [colour, count, max radius]
    grass: { base: '#5f8f3e', speck: [['rgba(130,180,80,.55)', 1100, 4], ['rgba(40,80,30,.35)', 300, 7]] },
    ice: { base: '#cfe3ec', speck: [['rgba(255,255,255,.75)', 700, 4], ['rgba(140,180,205,.35)', 250, 9]] },
    swamp: { base: '#3e4a36', speck: [['rgba(110,80,130,.45)', 420, 10], ['rgba(70,110,60,.5)', 600, 5]] },
    rock: { base: '#7a6a58', speck: [['rgba(50,40,30,.45)', 520, 8], ['rgba(170,150,120,.35)', 400, 5]] },
    volcano: { base: '#3b2a26', speck: [['rgba(255,110,40,.18)', 300, 9], ['rgba(20,10,10,.5)', 600, 6]] },
    lake: { base: '#6f9a58', speck: [['rgba(150,200,100,.5)', 800, 4], ['rgba(50,90,60,.35)', 250, 8]] },
  },
  terrain: {
    water: { fill: '#2f7fb8', edge: '#8fd3ff', ripple: 'rgba(200,240,255,.35)' },
    lava: { fill: '#d84315', edge: '#ffb300', ripple: 'rgba(255,230,120,.45)' },
  },
  food: { grass: [0xd4ed9c, 2.4], ice: [0x9be7ff, 3.0], swamp: [0xd18be8, 2.7], nut: [0xc8a27a, 3.3], meat: [0xff5a4e, 2.6], algae: [0x4dd0e1, 2.5], ember: [0xffa726, 2.8] },
  bug: {
    base: 3.4, sizeGrow: 1.2, stretch: 0.35,
    show: { wing: 0.06, swim: 0.1, fur: 0.1, heat: 0.12, shell: 0.12, eggs: 0.3, jaw: 0.08 },
    grown: 0.25,   // a structure counts as "grown" in the panel above this gene value (eggs: show.eggs)
    color: { base: 0x7ccc4e, spd: [0xf2d23a, 0.35], shell: [0x8d6e63, 0.25], swim: [0x26a69a, 0.5], heat: [0xff7043, 0.5], fur: [0xeeeeee, 0.1] },
    part: { legs: 0x3b2a14, wings: 0xd6f0ff, paddles: 0x4dd0e1, fur: 0xf5f5f0, frill: 0xff7043, frillHot: 0xffca28, plates: 0x4e342e, eggs: 0xfff3c4, jaws: 0xc62828, antennae: 0x2b1d0e, eyes: 0x111111, elite: 0xffd54a },
    opacity: { wings: 0.5, fur: 0.75, plates: 0.8, elite: 0.9 },
    headShade: 0.72, thoraxShade: 0.88,
    flutter: { speed: 0.9, min: 0.55 },
    flight: { lift: 0.9, shadow: 0x000000, shadowAlpha: 0.28, shadowW: 1.1, shadowH: 0.6 },   // flyers: drawn lifted (× size) with a shadow
    legWiggle: { speed: 0.45, amp: 0.18 },
    // biting: the bug faces its target, lunges forward and snaps its jaws (jaws shown even without the gene)
    bite: { recent: 2, speed: 0.55, lunge: 0.9, minJaw: 0.45, open: 1.6, shut: 0.35 },
  },
  queen: { base: 9, sizeGrow: 1.1, ring: 0xffd54a, crown: 0xffd54a, hurt: 0xff1744, barGap: 8, barH: 4, barW: 2.6 },
  wasp: { scale: 7, body: 0xffb300, stripe: 0x3e2723, wing: 0xeceff1, barW: 16, barH: 2.5, barGap: 9, bar: 0xffca28, hurt: 0xffffff },
  hit: { sparkEvery: 3, sparkR: 5, sparkLife: 14, sparks: [0xffffff, 0xfff59d, 0xffab91], flash: 0xffffff, flashAmt: 0.45, flashFrames: 6 },
  boss: {
    beetle: { look: 'beetle', body: 0x4e342e, spot: 0x8d6e63, eye: 0xfff3e0, pupil: 0x111111, windGrow: 0.2 },
    frost: { look: 'spiky', body: 0xb3e5fc, spot: 0xffffff, eye: 0xffffff, pupil: 0x0d47a1, spike: 0xe1f5fe, aura: 0x81d4fa, auraAlpha: 0.18, auraEdge: 0xe1f5fe, auraEdgeAlpha: 0.7, windGrow: 0 },
    frog: { look: 'wide', body: 0x2e5d32, spot: 0x9c4dcc, eye: 0xfff59d, pupil: 0x111111, mouth: 0x1b3a1d, windGrow: 0.35 },
    golem: { look: 'rock', body: 0x616161, spot: 0x9e9e9e, eye: 0xffab40, pupil: 0x3e2723, windGrow: 0.15 },
    lizard: { look: 'long', body: 0xbf360c, spot: 0xffca28, eye: 0xfff59d, pupil: 0x111111, windGrow: 0.25 },
    pike: { look: 'fish', body: 0x37474f, spot: 0x90a4ae, eye: 0xffffff, pupil: 0x111111, fin: 0x546e7a, windGrow: 0.3 },
    ring: 0xff3d00, hpBar: 0xff7043, lordBar: 0xffd54a, hpBg: 0x000000, barGap: 10, barH: 5, wobble: 0.03, crown: 0xffd54a,
  },
  camera: { startH: 360, minH: 320, perSqrt: 15, maxH: 900, follow: 0.2, zoomLerp: 0.02 },
  fx: {
    kill: [[130, 0xffd54a, 50], [80, 0xff7043, 35]], lordKill: [[260, 0xffd54a, 80], [180, 0xffffff, 60], [120, 0xff7043, 45]],
    attack: [[1, 0x8d6e63, 22], [0.6, 0x5d4037, 18]], ambush: [[14, 0xff1744, 18]], waspKill: [[26, 0xffca28, 30], [14, 0xffffff, 20]], freeze: [[8, 0xe1f5fe, 16]], crush: [[12, 0x3e2723, 18]], burn: [[10, 0xffa000, 16]],
  },
  fxPool: 260, pickRing: 0x00e5ff, pickRingR: 9, wobbleSpeed: 0.3, wobbleBiters: 5, ringPulse: 0.4, ringAlpha: [0.35, 0.5],
};

// ---- part shapes, as polygons in unit space (x = forward). Used by three.js ShapeGeometry and by canvas 2D.
const circ = (cx, cy, rx, ry, n = 14, rot = 0) => {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    p.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return p;
};
const quad = (x0, y0, x1, y1, w) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = -dy / l * w, ny = dx / l * w; return [[x0 + nx, y0 + ny], [x1 + nx * 0.4, y1 + ny * 0.4], [x1 - nx * 0.4, y1 - ny * 0.4], [x0 - nx, y0 - ny]]; };
const band = (x0, x1, n = 6) => {   // a slice of the unit circle between x0 and x1
  const top = [], bot = [];
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = Math.sqrt(Math.max(0, 1 - x * x)) * 0.98; top.push([x, y]); bot.unshift([x, -y]); }
  return top.concat(bot);
};

export const PART_SHAPES = {
  body: [circ(0, 0, 1, 1, 16)],
  legs: [-0.38, 0, 0.38].flatMap(ox => [1, -1].map(s => quad(ox, 0.15 * s, ox * 1.3 - 0.25, s, 0.07))),
  wings: [circ(-0.45, 0.32, 0.75, 0.26, 12, 0.3), circ(-0.45, -0.32, 0.75, 0.26, 12, -0.3)],
  paddles: [circ(-0.2, 0.95, 0.42, 0.18, 10, 0.5), circ(-0.2, -0.95, 0.42, 0.18, 10, -0.5)],
  fur: [(() => { const p = []; for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, r = i % 2 ? 0.84 : 1; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return p; })()],
  frill: [1, -1].flatMap(s => [-0.7, -0.35, 0, 0.35].map(x => [[x - 0.16, 0.8 * s], [x, 1.35 * s], [x + 0.16, 0.8 * s]])),
  plates: [band(-0.75, -0.55), band(-0.3, -0.1), band(0.15, 0.35)],
  eggs: [circ(-0.3, 0, 0.17, 0.17, 8), circ(0.1, 0.3, 0.15, 0.15, 8), circ(0.1, -0.3, 0.15, 0.15, 8)],
  jaws: [1, -1].map(s => [[0, 0.18 * s], [1.05, 0.62 * s], [0.75, 0.12 * s], [0.3, 0.06 * s]]),
  antennae: [1, -1].map(s => quad(0.1, 0.35 * s, 1.5, 1.0 * s, 0.05)),
  eyes: [circ(0.38, 0.5, 0.26, 0.26, 8), circ(0.38, -0.5, 0.26, 0.26, 8)],
};

// Order matters: later parts are drawn on top.
export const PART_ORDER = ['legs', 'paddles', 'fur', 'frill', 'abdomen', 'eggs', 'plates', 'wings', 'thorax', 'head', 'jaws', 'antennae', 'eyes'];
export const PART_GEOM = { abdomen: 'body', thorax: 'body', head: 'body' };   // parts that reuse another part's shape

const mixHex = (a, b, t) => {
  const ar = a >> 16 & 255, ag = a >> 8 & 255, ab = a & 255, br = b >> 16 & 255, bg = b >> 8 & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
};
const shade = (c, k) => mixHex(0, c, k);

export function bodyColor(g) {
  const C = VIS.bug.color; let c = C.base;
  for (const k of ['spd', 'shell', 'swim', 'heat', 'fur']) c = mixHex(c, C[k][0], Math.min(1, g[k] * C[k][1] * 1.6));
  return c;
}

// Fill `out` with part records {part, x, y, sx, sy, color} in bug space (length unit ≈ 1, x forward).
// phase: per-bug animation phase (frame + offset); returns the number of records written.
// bite: 0 = not biting, otherwise 0..1 = how far the jaws are snapped shut this frame
export function bugLayout(g, out, phase = 0, bite = 0, fly = false) {
  const V = VIS.bug, S = V.show, P = V.part, k = 1 + g.spd * V.stretch, col = bodyColor(g);
  let n = 0;
  const put = (part, x, y, sx, sy, color) => { const r = out[n] || (out[n] = {}); r.part = part; r.x = x; r.y = y; r.sx = sx; r.sy = sy; r.color = color; n++; };
  const abX = -0.55 * k - g.fecund * 0.2, abRx = 0.55 + g.fecund * 0.4, abRy = 0.4 + g.fecund * 0.25;
  const headX = 0.55 * k, headR = 0.28;
  if (g.wing > S.wing) { const fl = fly ? V.flutter.min + (1 - V.flutter.min) * Math.abs(Math.sin(phase * V.flutter.speed)) : 1; put('wings', -0.05, 0, 0.55 + g.wing * 0.9, (0.45 + g.wing * 0.8) * fl, P.wings); }
  put('legs', 0, 0, 0.7 * k, (0.7 + g.spd * 0.6) * (1 + Math.sin(phase * V.legWiggle.speed) * V.legWiggle.amp), P.legs);
  if (g.swim > S.swim) put('paddles', abX, 0, abRx * (0.5 + g.swim * 0.8), abRy * (0.6 + g.swim * 0.9), P.paddles);
  if (g.fur > S.fur) put('fur', -0.2, 0, 1.0 * k + g.fur * 0.4, 0.45 + g.fecund * 0.2 + g.fur * 0.5, P.fur);
  if (g.heat > S.heat) put('frill', abX, 0, abRx, abRy * (0.8 + g.heat * 0.5), mixHex(P.frill, P.frillHot, g.heat));
  put('abdomen', abX, 0, abRx, abRy, col);
  if (g.fecund > S.eggs) put('eggs', abX, 0, abRx, abRy, P.eggs);
  if (g.shell > S.shell) put('plates', abX, 0, abRx * (0.9 + g.shell * 0.15), abRy * (0.9 + g.shell * 0.15), P.plates);
  put('thorax', 0, 0, 0.34 * k, 0.3 + g.size * 0.04, shade(col, V.thoraxShade));
  put('head', headX, 0, headR, headR * 1.08, shade(col, V.headShade));
  if (g.jaw > S.jaw || bite) {
    const j = Math.max(V.bite.minJaw, 0.3 + g.jaw * 0.9);
    put('jaws', headX + headR * 0.6, 0, j, j * (bite ? V.bite.open - (V.bite.open - V.bite.shut) * bite : 1), P.jaws);
  }
  put('antennae', headX, 0, 0.5, 0.45, P.antennae);
  put('eyes', headX, 0, headR, headR, P.eyes);
  return n;
}

// Which visible structures a genome has grown (for the player panel).
export function grownParts(g, flyMin) {
  const G = VIS.bug.grown, out = [];
  if (g.wing >= flyMin) out.push('能飞的翅膀'); else if (g.wing > G) out.push('薄翅（还飞不起来）');
  if (g.swim > G) out.push('划水足');
  if (g.fur > G) out.push('厚毛');
  if (g.heat > G) out.push('散热鳍');
  if (g.shell > G) out.push('甲片');
  if (g.fecund > VIS.bug.show.eggs) out.push('卵囊');
  if (g.jaw > G) out.push('大钳子');
  if (g.spd > 0.45) out.push('长腿');
  if (g.size > 0.45) out.push('大个子');
  if (g.life > 0.45) out.push('长寿');
  return out;
}

// Draw a bug portrait into a 2D canvas context (centered at cx, cy, `scale` px per unit, facing right).
export function drawBug2D(ctx, g, cx, cy, scale, opts = {}) {
  const recs = [], n = bugLayout(g, recs, opts.phase || 0, 0, opts.fly), V = VIS.bug;
  const hex = c => '#' + c.toString(16).padStart(6, '0');
  const alpha = { wings: V.opacity.wings, fur: V.opacity.fur, plates: V.opacity.plates };
  for (const part of PART_ORDER) for (let i = 0; i < n; i++) {
    const r = recs[i]; if (r.part !== part) continue;
    ctx.globalAlpha = alpha[part] ?? 1; ctx.fillStyle = hex(r.color);
    for (const poly of PART_SHAPES[PART_GEOM[part] || part]) {
      ctx.beginPath();
      poly.forEach(([x, y], j) => { const px = cx + (r.x + x * r.sx) * scale, py = cy - (r.y + y * r.sy) * scale; j ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  if (opts.elite) { ctx.strokeStyle = hex(V.part.elite); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, scale * 1.5, 0, TAU); ctx.stroke(); }
}
