// three.js rendering. Reads the simulation state, never changes it. Visual numbers live in vis.js.
/* global THREE */
import { VIS, PART_SHAPES, PART_ORDER, PART_GEOM, bugLayout } from './vis.js';

const TAU = Math.PI * 2;
const mat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o ?? 1, depthTest: false, depthWrite: false });
const shapeGeo = polys => new THREE.ShapeGeometry(polys.map(p => { const s = new THREE.Shape(); p.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; }));
const ell = (cx, cy, rx, ry) => { const s = new THREE.Shape(); s.absellipse(cx, cy, rx, ry, 0, TAU, false, 0); return s; };

export function createRenderer(canvas, S) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(VIS.clear);
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
  const R = { renderer, scene, cam, W: 1, H: 1, camX: 0, camY: 0, viewH: VIS.camera.startH, viewW: 1, pick: null, levelRef: null };
  R.resize = () => { R.W = window.innerWidth; R.H = window.innerHeight; renderer.setSize(R.W, R.H, false); };
  window.addEventListener('resize', R.resize); R.resize();

  // ---- ground: painted into a texture whenever a new level loads
  const Wd = S.cfg.world, gw = Wd.halfW * 2, gh = Wd.halfH * 2;
  const gc = document.createElement('canvas'); gc.width = gw; gc.height = gh;
  const g2 = gc.getContext('2d'), groundTex = new THREE.CanvasTexture(gc);
  const tx = x => x + Wd.halfW, ty = y => Wd.halfH - y;
  function paintGround() {
    const G = VIS.ground[S.level.zoneKey] || VIS.ground.grass;
    g2.fillStyle = G.base; g2.fillRect(0, 0, gw, gh);
    for (const [c, n, r] of G.speck) { g2.fillStyle = c; for (let i = 0; i < n; i++) { g2.beginPath(); g2.arc(Math.random() * gw, Math.random() * gh, Math.random() * r + 1, 0, TAU); g2.fill(); } }
    for (const p of S.terrain) {
      const T = VIS.terrain[p.type], x = tx(p.x), y = ty(p.y);
      const grad = g2.createRadialGradient(x, y, p.r * 0.2, x, y, p.r);
      grad.addColorStop(0, p.type === 'lava' ? T.edge : T.fill); grad.addColorStop(0.75, T.fill); grad.addColorStop(1, T.edge);
      g2.fillStyle = grad; g2.beginPath(); g2.arc(x, y, p.r, 0, TAU); g2.fill();
      g2.strokeStyle = T.ripple; g2.lineWidth = 2;
      for (let i = 0; i < p.r / 12; i++) { const a = Math.random() * TAU, d = Math.random() * p.r * 0.8; g2.beginPath(); g2.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 3 + Math.random() * 8, 0, Math.PI); g2.stroke(); }
    }
    groundTex.needsUpdate = true;
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), new THREE.MeshBasicMaterial({ map: groundTex }));
  scene.add(ground);

  // ---- instanced layers (renderOrder decides what sits on top; every material is transparent so order holds)
  const inst = (geo, m, count, order) => {
    const im = new THREE.InstancedMesh(geo, m, count);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
    im.renderOrder = order; im.frustumCulled = false; im.count = 0; scene.add(im); return im;
  };
  const FOODMAX = 4000, BUGMAX = 1400;   // capacity only; the swarm cap lives in config
  const foodMesh = inst(new THREE.CircleGeometry(1, 6), mat(0xffffff), FOODMAX, 1);
  const shadowMesh = inst(new THREE.CircleGeometry(1, 14), mat(VIS.bug.flight.shadow, VIS.bug.flight.shadowAlpha), BUGMAX + 1, 2);
  const eliteMesh = inst(new THREE.RingGeometry(1.3, 1.55, 18), mat(VIS.bug.part.elite, VIS.bug.opacity.elite), BUGMAX, 2);
  const parts = {};
  PART_ORDER.forEach((p, i) => { parts[p] = inst(shapeGeo(PART_SHAPES[PART_GEOM[p] || p]), mat(0xffffff, VIS.bug.opacity[p]), BUGMAX + 1, 3 + i); });
  const TOP = 3 + PART_ORDER.length;

  // wasps
  const wingMesh = inst(new THREE.ShapeGeometry([ell(-0.1, 0.55, 0.45, 0.28), ell(-0.1, -0.55, 0.45, 0.28)]), mat(VIS.wasp.wing, 0.75), 64, TOP + 1);
  const waspBody = inst(new THREE.ShapeGeometry([ell(0.55, 0, 0.32, 0.3), ell(-0.35, 0, 0.6, 0.36)]), mat(0xffffff), 64, TOP + 2);   // colour per instance (flashes when bitten)
  const stripeShapes = [-0.15, -0.5].map(x => [[x - 0.07, -0.34], [x + 0.07, -0.34], [x + 0.07, 0.34], [x - 0.07, 0.34]]);
  const stripeMesh = inst(shapeGeo([...stripeShapes, [[-0.9, 0.08], [-1.3, 0], [-0.9, -0.08]]]), mat(VIS.wasp.stripe), 64, TOP + 3);
  const waspBarBg = inst(new THREE.PlaneGeometry(1, 1), mat(VIS.boss.hpBg, 0.55), 64, TOP + 30);
  const waspBarFg = inst(new THREE.PlaneGeometry(1, 1), mat(VIS.wasp.bar), 64, TOP + 31);

  // ---- bosses: built from a few looks in vis.js
  const bossViews = new Map();
  const bpart = (grp, geo, c, order, o) => { const m = new THREE.Mesh(geo, mat(c, o)); m.renderOrder = order; grp.add(m); return m; };
  function bossView(m) {
    if (bossViews.has(m)) return bossViews.get(m);
    const L = VIS.boss[m.kind], grp = new THREE.Group(), o = TOP + 4;
    const body = { beetle: [1.1, 0.9], spiky: [1, 1], wide: [1.15, 0.9], rock: [1, 1], long: [1.3, 0.62], fish: [1.3, 0.55] }[L.look];
    if (L.look === 'spiky') {
      for (let i = 0; i < 10; i++) { const sp = bpart(grp, shapeGeo([[[0.85, -0.16], [1.35, 0], [0.85, 0.16]]]), L.spike, o); sp.rotation.z = i * TAU / 10; }
      grp.userData.aura = bpart(grp, new THREE.CircleGeometry(1, 40), L.aura, 1, L.auraAlpha);
      grp.userData.auraEdge = bpart(grp, new THREE.RingGeometry(0.97, 1, 64), L.auraEdge, 2, L.auraEdgeAlpha);   // the gate line
    }
    if (L.look === 'long') { bpart(grp, shapeGeo([[[-1.1, 0.25], [-2.1, 0], [-1.1, -0.25]]]), L.body, o); for (const [x, s] of [[0.6, 1], [0.6, -1], [-0.6, 1], [-0.6, -1]]) bpart(grp, shapeGeo([[[x - 0.12, 0.4 * s], [x + 0.25, 0.95 * s], [x + 0.12, 0.4 * s]]]), L.body, o); }
    if (L.look === 'fish') { bpart(grp, shapeGeo([[[-1.1, 0], [-1.8, 0.6], [-1.6, 0], [-1.8, -0.6]]]), L.fin, o); bpart(grp, shapeGeo([[[-0.3, 0.45], [0.2, 0.85], [0.4, 0.45]], [[-0.3, -0.45], [0.2, -0.85], [0.4, -0.45]]]), L.fin, o); }
    if (L.look === 'beetle') bpart(grp, shapeGeo([[[1.0, 0.12], [1.6, 0], [1.0, -0.12]]]), L.body, o);
    const bodyGeo = L.look === 'rock'
      ? shapeGeo([[[1, 0], [0.6, 0.85], [-0.2, 1], [-0.95, 0.5], [-0.9, -0.45], [-0.15, -1], [0.7, -0.8]]])
      : new THREE.CircleGeometry(1, 32);
    const b = bpart(grp, bodyGeo, L.body, o + 1); b.scale.set(body[0], body[1], 1); grp.userData.body = b;
    for (let i = 0; i < 6; i++) { const sp = bpart(grp, new THREE.CircleGeometry(0.15, 10), L.spot, o + 2); const a = i * TAU / 6; sp.position.set(Math.cos(a) * 0.5 * body[0] - 0.1, Math.sin(a) * 0.5 * body[1], 0); }
    if (L.look === 'beetle') { const line = bpart(grp, new THREE.PlaneGeometry(1.1, 0.05), 0x1b0f0a, o + 2); line.position.set(-0.45, 0, 0); }
    const ey = L.look === 'wide' ? 0.45 : 0.3 * body[1], er = L.look === 'wide' ? 0.28 : 0.18, ex = L.look === 'long' || L.look === 'fish' ? 0.85 : 0.45;
    for (const s of [-1, 1]) {
      const e = bpart(grp, new THREE.CircleGeometry(er, 14), L.eye, o + 3); e.position.set(ex, s * ey, 0);
      const p = bpart(grp, new THREE.CircleGeometry(er * 0.45, 10), L.pupil, o + 4); p.position.set(ex + er * 0.3, s * ey, 0);
    }
    if (L.look === 'wide') { const mo = bpart(grp, new THREE.PlaneGeometry(0.08, 0.9), L.mouth, o + 4); mo.position.set(0.95, 0, 0); }
    if (m.lord) for (let i = -1; i <= 1; i++) { const c = bpart(grp, shapeGeo([[[-0.2, 0], [0, 0.45], [0.2, 0]]]), VIS.boss.crown, o + 5); c.position.set(-0.2 + i * 0.35, 0, 0); c.rotation.z = -Math.PI / 2; }
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(VIS.boss.hpBg, 0.5)); bg.renderOrder = o + 6;
    const fg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(m.lord ? VIS.boss.lordBar : VIS.boss.hpBar)); fg.renderOrder = o + 7;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 56), mat(VIS.boss.ring, 0.8)); ring.renderOrder = 2;
    scene.add(grp, bg, fg, ring);
    const v = { grp, bg, fg, ring }; bossViews.set(m, v); return v;
  }
  function clearBosses() { for (const v of bossViews.values()) scene.remove(v.grp, v.bg, v.fg, v.ring); bossViews.clear(); }

  // ---- queen extras (her body is drawn as the last instance of the bug parts)
  const QO = TOP + 20;
  const qRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.75, 40), mat(VIS.queen.ring)); qRing.renderOrder = 2;
  const qCrown = new THREE.Mesh(shapeGeo([[[-0.5, 0], [-0.55, 0.5], [-0.25, 0.25], [0, 0.6], [0.25, 0.25], [0.55, 0.5], [0.5, 0]]]), mat(VIS.queen.crown)); qCrown.renderOrder = QO;
  const qbBg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(0x000000, 0.55)); qbBg.renderOrder = QO + 1;
  const qbFg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(0x66bb6a)); qbFg.renderOrder = QO + 2;
  scene.add(qRing, qCrown, qbBg, qbFg);
  const pickRing = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24), mat(VIS.pickRing)); pickRing.renderOrder = QO + 3; scene.add(pickRing);

  // ---- pooled effect rings
  const fx = [], ringGeo = new THREE.RingGeometry(0.82, 1, 40);
  R.burst = (x, y, r, col, life) => {
    let f = fx.find(f => f.t <= 0);
    if (!f) { if (fx.length >= VIS.fxPool) return; f = { m: new THREE.Mesh(ringGeo, mat(col)) }; f.m.renderOrder = QO + 4; scene.add(f.m); fx.push(f); }
    f.m.material.color.set(col); f.x = x; f.y = y; f.r = r; f.t = f.life = life; f.m.visible = true;
  };

  const dummy = new THREE.Object3D(), col = new THREE.Color(), cHurt = new THREE.Color(VIS.queen.hurt), flashColor = new THREE.Color(VIS.hit.flash);
  const setInst = (im, i, x, y, a, sx, sy) => { dummy.position.set(x, y, 0); dummy.rotation.set(0, 0, a); dummy.scale.set(sx, sy, 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); };
  const recs = [], counts = {};
  // place one bug's parts at instance slots; returns nothing, bumps counts[part]
  let nShadow = 0;
  function drawBug(g, x, y, a, s, phase, hurt, bite = 0, fly = false) {
    if (fly) {   // a shadow on the ground, the bug itself lifted above it
      const F = VIS.bug.flight;
      setInst(shadowMesh, nShadow++, x, y, a, s * F.shadowW, s * F.shadowH);
      y += s * F.lift;
    }
    const n = bugLayout(g, recs, phase, bite, fly), ca = Math.cos(a), sa = Math.sin(a);
    for (let i = 0; i < n; i++) {
      const r = recs[i], im = parts[r.part], k = counts[r.part]++;
      setInst(im, k, x + (r.x * ca - r.y * sa) * s, y + (r.x * sa + r.y * ca) * s, a, r.sx * s, r.sy * s);
      col.setHex(r.color); if (hurt) col.lerp(cHurt, 0.6); im.setColorAt(k, col);
    }
  }

  R.draw = frame => {
    const V = VIS, Cm = V.camera, q = S.queen, n0 = S.bugs.length, W = S.cfg.world;
    if (R.levelRef !== S.level) { R.levelRef = S.level; paintGround(); clearBosses(); }
    R.camX += (q.x - R.camX) * Cm.follow; R.camY += (q.y - R.camY) * Cm.follow;
    R.viewH += (Math.min(Cm.maxH, Cm.minH + Math.sqrt(n0) * Cm.perSqrt) - R.viewH) * Cm.zoomLerp;
    R.viewW = R.viewH * R.W / R.H;
    R.camX = R.viewW >= W.halfW * 2 ? 0 : Math.max(-W.halfW + R.viewW / 2, Math.min(W.halfW - R.viewW / 2, R.camX));
    R.camY = R.viewH >= W.halfH * 2 ? 0 : Math.max(-W.halfH + R.viewH / 2, Math.min(W.halfH - R.viewH / 2, R.camY));
    cam.left = R.camX - R.viewW / 2; cam.right = R.camX + R.viewW / 2; cam.top = R.camY + R.viewH / 2; cam.bottom = R.camY - R.viewH / 2; cam.updateProjectionMatrix();

    // swarm
    for (const p of PART_ORDER) counts[p] = 0;
    nShadow = 0;
    let ne = 0;
    const n = Math.min(BUGMAX, n0), B = V.bug;
    for (let i = 0; i < n; i++) {
      const b = S.bugs[i], s = B.base * (1 + b.g.size * B.sizeGrow);
      if (b.biteAt !== undefined && S.t - b.biteAt <= B.bite.recent) {
        // biting: face the target, lunge in and out, snap the jaws; every few frames a spark where it hits
        const a = Math.atan2(b.biteY - b.y, b.biteX - b.x), snap = Math.abs(Math.sin(frame * B.bite.speed + i));
        const lx = b.x + Math.cos(a) * snap * B.bite.lunge * s, ly = b.y + Math.sin(a) * snap * B.bite.lunge * s;
        drawBug(b.g, lx, ly, a, s, frame + i * 1.7, false, snap, b.at.fly);
        if ((frame + i) % V.hit.sparkEvery === 0 && snap > 0.8) {
          const H = V.hit, hx = lx + Math.cos(a) * s * 1.4, hy = ly + Math.sin(a) * s * 1.4;
          R.burst(hx, hy, H.sparkR, H.sparks[(frame + i) % H.sparks.length], H.sparkLife);
        }
      } else drawBug(b.g, b.x, b.y, b.a, s, frame + i * 1.7, false, 0, b.at.fly);
      if (b.elite) setInst(eliteMesh, ne++, b.x, b.y, 0, s, s);
    }
    // queen = the swarm's average genome, drawn big
    const alive = S.camp.state !== 'dead', a = S.avg, QV = V.queen, qs = QV.base * (1 + a.size * QV.sizeGrow);
    if (alive) drawBug(a, q.x, q.y, q.a, qs, frame, q.hurt > 0, 0, S.avgAt.fly);
    for (const p of PART_ORDER) { const im = parts[p]; im.count = counts[p]; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
    eliteMesh.count = ne; eliteMesh.instanceMatrix.needsUpdate = true;
    shadowMesh.count = nShadow; shadowMesh.instanceMatrix.needsUpdate = true;
    qRing.visible = qCrown.visible = qbBg.visible = qbFg.visible = alive;
    if (alive) {
      qRing.position.set(q.x, q.y, 0); qRing.scale.set(qs, qs, 1);
      const ca = Math.cos(q.a), sa = Math.sin(q.a);
      qCrown.position.set(q.x - ca * qs * 0.1, q.y - sa * qs * 0.1, 0); qCrown.rotation.z = q.a - Math.PI / 2; qCrown.scale.set(qs * 0.5, qs * 0.5, 1);
      const fr = Math.max(0, q.hp / q.maxHp), bw = qs * QV.barW, by = q.y + qs * 1.6 + QV.barGap;
      qbBg.position.set(q.x, by, 0); qbBg.scale.set(bw, QV.barH, 1);
      qbFg.position.set(q.x - bw / 2 * (1 - fr), by, 0); qbFg.scale.set(bw * fr + 0.001, QV.barH, 1);
      qbFg.material.color.setHex(fr > 0.5 ? 0x66bb6a : fr > 0.25 ? 0xffca28 : 0xef5350);
    }

    // food (eaten spots are regrowing and hidden)
    let fn = 0;
    for (const f of S.food) { if (f.gone || fn >= FOODMAX) continue; const fc = V.food[f.kind]; setInst(foodMesh, fn, f.x, f.y, 0, fc[1], fc[1]); col.setHex(fc[0]); foodMesh.setColorAt(fn, col); fn++; }
    foodMesh.count = fn; foodMesh.instanceMatrix.needsUpdate = true; foodMesh.instanceColor.needsUpdate = true;

    // wasps
    let nw = 0;
    const WV = V.wasp;
    for (const p of S.wasps) {
      if (p.dead) continue;
      for (const m of [wingMesh, waspBody, stripeMesh]) setInst(m, nw, p.x, p.y, p.a, WV.scale, WV.scale * (m === wingMesh ? 0.7 + 0.3 * Math.abs(Math.sin(frame * 1.3 + nw)) : 1));
      const hurt = p.hitAt !== undefined && S.t - p.hitAt < V.hit.flashFrames;
      col.setHex(WV.body); if (hurt) col.lerp(new THREE.Color(WV.hurt), V.hit.flashAmt); waspBody.setColorAt(nw, col);
      const fr = Math.max(0, p.hp / p.maxHp), by = p.y + WV.barGap;
      setInst(waspBarBg, nw, p.x, by, 0, WV.barW, WV.barH);
      setInst(waspBarFg, nw, p.x - WV.barW / 2 * (1 - fr), by, 0, WV.barW * fr + 0.001, WV.barH);
      nw++;
    }
    for (const m of [wingMesh, waspBody, stripeMesh, waspBarBg, waspBarFg]) { m.count = nw; m.instanceMatrix.needsUpdate = true; }
    waspBody.instanceColor.needsUpdate = true;

    // bosses
    const BK = S.cfg.bosses;
    for (const m of S.mons) {
      const v = bossView(m), live = m.dead === 0, BV = V.boss, L = BV[m.kind], KD = S.cfg.bossKinds[m.kind];
      v.grp.visible = v.bg.visible = v.fg.visible = live;
      const wind = live && S.isWarn(m); v.ring.visible = wind;
      if (!live) continue;
      const wob = 1 + Math.sin(frame * V.wobbleSpeed) * BV.wobble * Math.min(1, m.bit / V.wobbleBiters);
      let sc = m.r * wob;
      if (wind) { const k = Math.max(0, Math.min(1, (BK.warnFrames - m.cd) / BK.warnFrames)); sc *= 1 + k * L.windGrow; }
      v.grp.position.set(m.x, m.y, 0); v.grp.scale.set(sc, sc, 1);
      const flash = m.bit > 0 ? V.hit.flashAmt * Math.abs(Math.sin(frame * V.bug.bite.speed)) * Math.min(1, m.bit / V.wobbleBiters) : 0;
      v.grp.userData.body.material.color.setHex(L.body).lerp(flashColor, flash);
      if (v.grp.userData.aura) { const k = (m.r + KD.auraR) / m.r; v.grp.userData.aura.scale.set(k, k, 1); v.grp.userData.auraEdge.scale.set(k, k, 1); }
      v.grp.rotation.z = KD.move === 'static' ? 0 : L.look === 'wide' ? Math.atan2(q.y - m.y, q.x - m.x) : m.a;
      if (wind) { const R2 = m.r + BK.attackReach * (m.lord ? BK.lord.reachMul : 1); v.ring.position.set(m.x, m.y, 0); v.ring.scale.set(R2, R2, 1); v.ring.material.opacity = V.ringAlpha[0] + V.ringAlpha[1] * Math.abs(Math.sin(frame * V.ringPulse)); }
      const fr = Math.max(0, m.hp / m.maxHp), bh = m.lord ? BV.barH * 1.6 : BV.barH;
      v.bg.position.set(m.x, m.y + m.r * 1.2 + BV.barGap, 0); v.bg.scale.set(m.r * 2, bh, 1);
      v.fg.position.set(m.x - m.r * (1 - fr), m.y + m.r * 1.2 + BV.barGap, 0); v.fg.scale.set(m.r * 2 * fr + 0.001, bh, 1);
    }

    pickRing.visible = !!R.pick && !R.pick.dead;
    if (pickRing.visible) { pickRing.position.set(R.pick.x, R.pick.y, 0); pickRing.scale.set(V.pickRingR, V.pickRingR, 1); }

    for (const f of fx) { if (f.t <= 0) continue; f.t--; const k = 1 - f.t / f.life; f.m.position.set(f.x, f.y, 0); f.m.scale.set(f.r * (0.3 + k), f.r * (0.3 + k), 1); f.m.material.opacity = 1 - k; if (f.t <= 0) f.m.visible = false; }
    renderer.render(scene, cam);
  };

  // turn simulation events into effect rings
  R.effects = e => {
    const F = VIS.fx, ring = list => list.forEach(([r, c, life]) => R.burst(e.x, e.y, r, c, life));
    if (e.type === 'kill') ring(e.lord ? F.lordKill : F.kill);
    else if (e.type === 'attack') F.attack.forEach(([k, c, life]) => R.burst(e.x, e.y, e.r * k, c, life));
    else if (F[e.type] && e.x !== undefined) ring(F[e.type]);
  };
  R.toScreen = (x, y) => [(x - (R.camX - R.viewW / 2)) / R.viewW * R.W, ((R.camY + R.viewH / 2) - y) / R.viewH * R.H];
  R.toWorld = (sx, sy) => [R.camX + (sx / R.W - 0.5) * R.viewW, R.camY - (sy / R.H - 0.5) * R.viewH];
  return R;
}
