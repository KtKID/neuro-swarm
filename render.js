// Three.js rendering. Reads the simulation state, never changes it. Visual-only constants live in VIS.
/* global THREE */
import { TAU } from './util.js';

export const VIS = {
  clear: 0x24361f,
  zoneColor: { ice: '#cfe6ef', grass: '#5f8f3e', swamp: '#3f4a37', rock: '#7a6a58' },
  speckle: {
    ice: ['rgba(255,255,255,.7)', 500, 3], grass: ['rgba(120,170,70,.6)', 900, 4],
    swamp: ['rgba(110,80,130,.45)', 350, 9], rock: ['rgba(60,50,40,.45)', 420, 7],
  },
  labels: [
    { zone: 'ice', title: '冰原', sub: '寒冷，没毛会冻死 · 冰晶很补', dark: true, dy: 0.86 },
    { zone: 'grass', title: '草原', sub: '安全 · 食物普通 · 虫王回血', dy: 0.86 },
    { zone: 'swamp', title: '毒沼', sub: '伏击和黄蜂，跑得慢会被抓 · 浆果多', dy: 0.86 },
    { zone: 'rock', title: '岩区', sub: '坚果要大颚才咬得开 · 巨兽出没', dy: 0.12 },
  ],
  food: { grass: [0xd4ed9c, 2.4], ice: [0x9be7ff, 3.2], swamp: [0xd18be8, 2.8], nut: [0xc8a27a, 3.4], meat: [0xff5a4e, 2.6] },
  bug: {
    base: 3.0, sizeGrow: 1.3, spdLen: 0.9, width: 0.62, spdThin: 0.15,
    furFrom: 0.12, furGrow: 1.6, jawFrom: 0.06, jawGrow: 1.5, jawAt: 0.85, legSpread: 0.9,
    green: 0x7ccc4e, yellow: 0xf2d23a, bronze: 0x6b4423, legColor: 0x3b2a14, jawColor: 0xd32f2f,
    spdYellow: 0.6,
  },
  queen: { base: 12, sizeGrow: 1.2, ring: 0xffd54a, hurt: 0xff1744, barY: 1.9, barGap: 6, barH: 4, barW: 2.4 },
  pred: { scale: 7, body: 0xffb300, stripe: 0x3e2723, wing: 0xeceff1 },
  boss: {
    rock: { body: 0x4e342e, spot: 0x6d4c41, eye: 0xfff3e0, pupil: 0x111111, css: '#8d6e63', windGrow: 0.2 },
    ice: { body: 0xb3e5fc, spot: 0xffffff, eye: 0xffffff, pupil: 0x0d47a1, css: '#4fc3f7', spike: 0xe1f5fe, aura: 0x81d4fa, auraAlpha: 0.18 },
    swamp: { body: 0x2e5d32, spot: 0x9c4dcc, eye: 0xfff59d, pupil: 0x111111, mouth: 0x1b3a1d, css: '#7cb342', windGrow: 0.35 },
    ring: 0xff3d00, hpBar: 0xff7043, hpBg: 0x000000, barGap: 10, barH: 5, wobble: 0.03,
  },
  camera: { startH: 340, minH: 300, perSqrt: 16, maxH: 1000, follow: 0.2, zoomLerp: 0.02 },
  fx: {
    kill: [[130, 0xffd54a, 50], [80, 0xff7043, 35]], snap: [[1, 0x9ccc65, 22]], stomp: [[1, 0x8d6e63, 22], [0.6, 0x5d4037, 18]],
    ambush: [[14, 0xff1744, 18]], crush: [[12, 0x3e2723, 18]], queenDown: [[90, 0xef5350, 40]],
  },
  fxPool: 80, pickRing: 0x00e5ff, pickRingR: 9, wobbleSpeed: 0.3, wobbleBiters: 5, ringPulse: 0.4, ringAlpha: [0.35, 0.5],
};

const mat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o ?? 1, depthTest: false, depthWrite: false });

export function createRenderer(canvas, S) {
  const C = () => S.cfg;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(VIS.clear);
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
  const R = { renderer, scene, cam, W: 1, H: 1, camX: 0, camY: 0, viewH: VIS.camera.startH, viewW: 1, pick: null };
  R.resize = () => { R.W = window.innerWidth; R.H = window.innerHeight; renderer.setSize(R.W, R.H, false); };
  window.addEventListener('resize', R.resize); R.resize();

  // --- ground, painted once into a texture
  const Wd = C().world, gw = Wd.halfW * 2, gh = Wd.halfH * 2;
  const gc = document.createElement('canvas'); gc.width = gw; gc.height = gh;
  const g2 = gc.getContext('2d');
  const tx = x => x + Wd.halfW, ty = y => Wd.halfH - y;
  const rects = {
    ice: [-Wd.halfW, Wd.iceEdgeX, -Wd.halfH, Wd.halfH], grass: [Wd.iceEdgeX, Wd.eastEdgeX, -Wd.halfH, Wd.halfH],
    swamp: [Wd.eastEdgeX, Wd.halfW, 0, Wd.halfH], rock: [Wd.eastEdgeX, Wd.halfW, -Wd.halfH, 0],
  };
  for (const z in rects) {
    const [x0, x1, y0, y1] = rects[z];
    g2.fillStyle = VIS.zoneColor[z]; g2.fillRect(tx(x0), ty(y1), x1 - x0, y1 - y0);
    const [col, n, r] = VIS.speckle[z]; g2.fillStyle = col;
    for (let i = 0; i < n; i++) { g2.beginPath(); g2.arc(tx(x0 + Math.random() * (x1 - x0)), ty(y0 + Math.random() * (y1 - y0)), Math.random() * r + 1, 0, TAU); g2.fill(); }
  }
  const groundTex = new THREE.CanvasTexture(gc);
  const paintLabels = () => {
    g2.textAlign = 'center';
    for (const L of VIS.labels) {
      const [x0, x1, y0, y1] = rects[L.zone], x = (x0 + x1) / 2, y = y0 + (y1 - y0) * L.dy;
      g2.fillStyle = L.dark ? 'rgba(20,40,60,.75)' : 'rgba(255,255,255,.85)';
      g2.font = '40px "ZCOOL KuaiLe", sans-serif'; g2.fillText(L.title, tx(x), ty(y));
      g2.font = '17px "Noto Sans SC", sans-serif'; g2.fillText(L.sub, tx(x), ty(y) + 28);
    }
    groundTex.needsUpdate = true;
  };
  document.fonts && document.fonts.ready.then(paintLabels);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), new THREE.MeshBasicMaterial({ map: groundTex }));
  scene.add(ground);

  // --- instanced layers (renderOrder decides what sits on top)
  const inst = (geo, m, count, order) => {
    const im = new THREE.InstancedMesh(geo, m, count);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
    im.renderOrder = order; im.frustumCulled = false; im.count = 0; scene.add(im); return im;
  };
  const FOODMAX = 4000, BUGMAX = 4000;
  const foodMesh = inst(new THREE.CircleGeometry(1, 6), mat(0xffffff), FOODMAX, 1);
  const furMesh = inst(new THREE.CircleGeometry(1, 9), mat(0xffffff, 0.7), BUGMAX, 2);
  const legGeo = new THREE.BufferGeometry();
  { const v = []; for (const s of [-1, 1]) for (const ox of [-0.45, 0, 0.45]) v.push(ox, 0, 0, ox - 0.35, s * 1.25, 0, ox + 0.08, s * 1.25, 0); legGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); }
  const legMesh = inst(legGeo, mat(VIS.bug.legColor, 0.85), BUGMAX, 3);
  const jawShape = s => { const p = new THREE.Shape(); p.moveTo(0, 0.18 * s); p.lineTo(1.05, 0.62 * s); p.lineTo(0.75, 0.12 * s); p.lineTo(0.3, 0.06 * s); p.closePath(); return p; };
  const jawGeo = new THREE.ShapeGeometry([jawShape(1), jawShape(-1)]);
  const jawMesh = inst(jawGeo, mat(VIS.bug.jawColor), BUGMAX, 4);
  const bodyMesh = inst(new THREE.CircleGeometry(1, 12), mat(0xffffff), BUGMAX, 5);

  // predators: wasps (wings, striped amber body, stinger)
  const ell = (cx, cy, rx, ry) => { const s = new THREE.Shape(); s.absellipse(cx, cy, rx, ry, 0, TAU, false, 0); return s; };
  const wingMesh = inst(new THREE.ShapeGeometry([ell(-0.1, 0.55, 0.45, 0.28), ell(-0.1, -0.55, 0.45, 0.28)]), mat(VIS.pred.wing, 0.75), 64, 6);
  const waspBody = inst(new THREE.ShapeGeometry([ell(0.55, 0, 0.32, 0.3), ell(-0.35, 0, 0.6, 0.36)]), mat(VIS.pred.body), 64, 7);
  const stripeShapes = [-0.15, -0.5].map(x => { const s = new THREE.Shape(); s.moveTo(x - 0.07, -0.34); s.lineTo(x + 0.07, -0.34); s.lineTo(x + 0.07, 0.34); s.lineTo(x - 0.07, 0.34); s.closePath(); return s; });
  const sting = new THREE.Shape(); sting.moveTo(-0.9, 0.08); sting.lineTo(-1.3, 0); sting.lineTo(-0.9, -0.08); sting.closePath();
  const stripeMesh = inst(new THREE.ShapeGeometry([...stripeShapes, sting]), mat(VIS.pred.stripe), 64, 8);

  // bosses
  const bossViews = new Map();
  function bossView(m) {
    if (bossViews.has(m.id)) return bossViews.get(m.id);
    const L = VIS.boss[m.type], grp = new THREE.Group();
    if (m.type === 'ice') {
      for (let i = 0; i < 10; i++) { const sh = new THREE.Shape(); sh.moveTo(0.85, -0.16); sh.lineTo(1.35, 0); sh.lineTo(0.85, 0.16); sh.closePath(); const sp = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat(L.spike)); sp.rotation.z = i * TAU / 10; sp.renderOrder = 9; grp.add(sp); }
      const aura = new THREE.Mesh(new THREE.CircleGeometry(1, 40), mat(L.aura, L.auraAlpha)); aura.renderOrder = 1; grp.add(aura); grp.userData.aura = aura;
    }
    const body = new THREE.Mesh(new THREE.CircleGeometry(1, 32), mat(L.body)); body.renderOrder = 9; grp.add(body);
    if (m.type === 'swamp') body.scale.set(1.15, 0.9, 1);
    for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), mat(L.spot)); const a = i * TAU / 6; sp.position.set(Math.cos(a) * 0.55 - 0.1, Math.sin(a) * 0.5, 0); sp.renderOrder = 10; grp.add(sp); }
    const ey = m.type === 'swamp' ? 0.45 : 0.3, er = m.type === 'swamp' ? 0.28 : 0.2;
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.CircleGeometry(er, 16), mat(L.eye)); e.position.set(0.45, s * ey, 0); e.renderOrder = 10; grp.add(e);
      const p = new THREE.Mesh(new THREE.CircleGeometry(er * 0.45, 12), mat(L.pupil)); p.position.set(0.52, s * ey, 0); p.renderOrder = 11; grp.add(p);
    }
    if (m.type === 'swamp') { const mo = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.9), mat(L.mouth)); mo.position.set(0.95, 0, 0); mo.renderOrder = 11; grp.add(mo); }
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(VIS.boss.hpBg, 0.5)); bg.renderOrder = 12;
    const fg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(VIS.boss.hpBar)); fg.renderOrder = 13;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 56), mat(VIS.boss.ring, 0.8)); ring.renderOrder = 4;
    scene.add(grp, bg, fg, ring);
    const v = { grp, bg, fg, ring }; bossViews.set(m.id, v); return v;
  }

  // queen
  const queen = new THREE.Group(), qIn = new THREE.Group(); queen.add(qIn);
  const qPart = (geo, c, o, order) => { const m = new THREE.Mesh(geo, mat(c, o)); m.renderOrder = order; qIn.add(m); return m; };
  const qRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.8, 40), mat(VIS.queen.ring)); qRing.renderOrder = 14; queen.add(qRing);
  const qFur = qPart(new THREE.CircleGeometry(1, 16), 0xffffff, 0.7, 14);
  const qLegs = qPart(legGeo, VIS.bug.legColor, 0.95, 15);
  const qBody = qPart(new THREE.CircleGeometry(1, 24), 0xffffff, 1, 16);
  const qStripes = [0, 1, 2].map(() => qPart(new THREE.PlaneGeometry(1, 1), 0x2a1a0a, 0.55, 17));
  const qJaw = qPart(jawGeo, VIS.bug.jawColor, 1, 17);
  const qCrown = qPart(new THREE.CircleGeometry(0.22, 3), VIS.queen.ring, 1, 18);
  const qbBg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(0x000000, 0.55)); qbBg.renderOrder = 19;
  const qbFg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(0x66bb6a)); qbFg.renderOrder = 20;
  scene.add(queen, qbBg, qbFg);

  // highlight ring for the bug shown in the debug panel
  const pickRing = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24), mat(VIS.pickRing)); pickRing.renderOrder = 21; scene.add(pickRing);

  // pooled effect rings
  const fx = [], ringGeo = new THREE.RingGeometry(0.82, 1, 40);
  R.burst = (x, y, r, col, life) => {
    let f = fx.find(f => f.t <= 0);
    if (!f) { if (fx.length >= VIS.fxPool) return; f = { m: new THREE.Mesh(ringGeo, mat(col)) }; f.m.renderOrder = 22; scene.add(f.m); fx.push(f); }
    f.m.material.color.set(col); f.x = x; f.y = y; f.r = r; f.t = f.life = life; f.m.visible = true;
  };

  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const cGreen = new THREE.Color(VIS.bug.green), cYellow = new THREE.Color(VIS.bug.yellow), cBronze = new THREE.Color(VIS.bug.bronze), cHurt = new THREE.Color(VIS.queen.hurt);
  const setInst = (im, i, x, y, a, sx, sy) => { dummy.position.set(x, y, 0); dummy.rotation.set(0, 0, a); dummy.scale.set(sx, sy, 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); };
  R.bugColor = (g, out) => out.copy(cGreen).lerp(cYellow, g.spd * VIS.bug.spdYellow).lerp(cBronze, g.shell);
  // shape of one bug from its genes (shared by the swarm, the queen and the 2D portraits)
  R.bugShape = g => {
    const V = VIS.bug, L = 1 + g.spd * V.spdLen, Wd2 = V.width - g.spd * V.spdThin;
    const fo = g.fur > V.furFrom ? (g.fur - V.furFrom) * V.furGrow : 0;
    const js = g.jaw > V.jawFrom ? g.jaw * V.jawGrow : 0;
    return { L, W: Wd2, fo, js, legs: Wd2 * (1 + g.spd * V.legSpread) };
  };

  R.draw = (frame) => {
    const V = VIS, Cm = V.camera, q = S.queen, n0 = S.bugs.length, W = S.cfg.world;
    R.camX += (q.x - R.camX) * Cm.follow; R.camY += (q.y - R.camY) * Cm.follow;
    R.viewH += (Math.min(Cm.maxH, Cm.minH + Math.sqrt(n0) * Cm.perSqrt) - R.viewH) * Cm.zoomLerp;
    R.viewW = R.viewH * R.W / R.H;
    R.camX = R.viewW >= W.halfW * 2 ? 0 : Math.max(-W.halfW + R.viewW / 2, Math.min(W.halfW - R.viewW / 2, R.camX));
    R.camY = R.viewH >= W.halfH * 2 ? 0 : Math.max(-W.halfH + R.viewH / 2, Math.min(W.halfH - R.viewH / 2, R.camY));
    cam.left = R.camX - R.viewW / 2; cam.right = R.camX + R.viewW / 2; cam.top = R.camY + R.viewH / 2; cam.bottom = R.camY - R.viewH / 2; cam.updateProjectionMatrix();

    // bugs
    const n = Math.min(BUGMAX, n0);
    for (let i = 0; i < n; i++) {
      const b = S.bugs[i], g = b.g, s = V.bug.base * (1 + g.size * V.bug.sizeGrow), sh = R.bugShape(g), L = s * sh.L, Wb = s * sh.W;
      setInst(bodyMesh, i, b.x, b.y, b.a, L, Wb); bodyMesh.setColorAt(i, R.bugColor(g, col));
      setInst(furMesh, i, b.x, b.y, b.a, sh.fo ? L * 0.95 + s * sh.fo : 0, sh.fo ? Wb + s * sh.fo : 0);
      const js = s * sh.js; setInst(jawMesh, i, b.x + Math.cos(b.a) * L * V.bug.jawAt, b.y + Math.sin(b.a) * L * V.bug.jawAt, b.a, js, js);
      setInst(legMesh, i, b.x, b.y, b.a, L, s * sh.legs);
    }
    for (const m of [bodyMesh, furMesh, jawMesh, legMesh]) { m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }

    // food
    const fn = Math.min(FOODMAX, S.food.length);
    for (let i = 0; i < fn; i++) { const f = S.food[i], fc = V.food[f.kind]; setInst(foodMesh, i, f.x, f.y, 0, fc[1], fc[1]); col.setHex(fc[0]); foodMesh.setColorAt(i, col); }
    foodMesh.count = fn; foodMesh.instanceMatrix.needsUpdate = true; foodMesh.instanceColor.needsUpdate = true;

    // wasps
    S.preds.forEach((p, i) => { for (const m of [wingMesh, waspBody, stripeMesh]) setInst(m, i, p.x, p.y, p.a, V.pred.scale, V.pred.scale); });
    for (const m of [wingMesh, waspBody, stripeMesh]) { m.count = S.preds.length; m.instanceMatrix.needsUpdate = true; }

    // bosses
    for (const m of S.mons) {
      const v = bossView(m), alive = m.dead === 0, B = V.boss;
      v.grp.visible = v.bg.visible = v.fg.visible = alive;
      const wind = alive && S.isWarn(m); v.ring.visible = wind;
      if (!alive) continue;
      const wob = 1 + Math.sin(frame * V.wobbleSpeed) * B.wobble * Math.min(1, m.bit / V.wobbleBiters);
      let sc = m.r * wob;
      if (wind) { const k = Math.max(0, Math.min(1, (S.cfg.bosses.warnFrames - m.cd) / S.cfg.bosses.warnFrames)); sc *= 1 + k * B[m.type].windGrow; }
      v.grp.position.set(m.x, m.y, 0); v.grp.scale.set(sc, sc, 1);
      if (v.grp.userData.aura) { const k = (m.r + S.cfg.bosses.ice.auraR) / m.r; v.grp.userData.aura.scale.set(k, k, 1); }
      if (m.type === 'swamp') v.grp.rotation.z = Math.atan2(q.y - m.y, q.x - m.x);
      if (wind) { const R2 = m.r + S.cfg.bosses.attackReach; v.ring.position.set(m.x, m.y, 0); v.ring.scale.set(R2, R2, 1); v.ring.material.opacity = V.ringAlpha[0] + V.ringAlpha[1] * Math.abs(Math.sin(frame * V.ringPulse)); }
      const fr = Math.max(0, m.hp / m.maxHp);
      v.bg.position.set(m.x, m.y + m.r + B.barGap, 0); v.bg.scale.set(m.r * 2, B.barH, 1);
      v.fg.position.set(m.x - m.r * (1 - fr), m.y + m.r + B.barGap, 0); v.fg.scale.set(m.r * 2 * fr + 0.001, B.barH, 1);
    }

    // queen
    const alive = q.down === 0, a = S.avg, sh = R.bugShape(a), QV = V.queen;
    queen.visible = qbBg.visible = qbFg.visible = alive;
    if (alive) {
      qBody.scale.set(sh.L, sh.W, 1); R.bugColor(a, qBody.material.color); if (q.hurt > 0) qBody.material.color.lerp(cHurt, 0.6);
      qFur.scale.set(sh.fo ? sh.L * 0.95 + sh.fo : 0.001, sh.fo ? sh.W + sh.fo : 0.001, 1);
      qLegs.scale.set(sh.L, sh.legs, 1);
      qStripes.forEach((m, i) => { m.visible = a.shell > 0.2; m.position.set((i - 1) * sh.L * 0.35, 0, 0); m.scale.set(0.07 + a.shell * 0.06, sh.W * 1.7, 1); });
      const js = sh.js || 0.001; qJaw.scale.set(js, js, 1); qJaw.position.set(sh.L * V.bug.jawAt, 0, 0);
      qCrown.position.set(-sh.L * 0.2, 0, 0); qIn.rotation.z = q.a;
      const qs = QV.base * (1 + a.size * QV.sizeGrow);
      qRing.scale.set(sh.L * 0.95, sh.L * 0.95, 1);
      queen.position.set(q.x, q.y, 0); queen.scale.set(qs, qs, 1);
      const fr = Math.max(0, q.hp / q.maxHp), bw = qs * QV.barW, by = q.y + qs * sh.L * QV.barY + QV.barGap;
      qbBg.position.set(q.x, by, 0); qbBg.scale.set(bw, QV.barH, 1);
      qbFg.position.set(q.x - bw / 2 * (1 - fr), by, 0); qbFg.scale.set(bw * fr + 0.001, QV.barH, 1);
      qbFg.material.color.setHex(fr > 0.5 ? 0x66bb6a : fr > 0.25 ? 0xffca28 : 0xef5350);
    }

    // picked bug ring
    pickRing.visible = !!R.pick;
    if (R.pick) { pickRing.position.set(R.pick.x, R.pick.y, 0); pickRing.scale.set(V.pickRingR, V.pickRingR, 1); }

    for (const f of fx) { if (f.t <= 0) continue; f.t--; const k = 1 - f.t / f.life; f.m.position.set(f.x, f.y, 0); f.m.scale.set(f.r * (0.3 + k), f.r * (0.3 + k), 1); f.m.material.opacity = 1 - k; if (f.t <= 0) f.m.visible = false; }
    renderer.render(scene, cam);
  };
  R.toScreen = (x, y) => [(x - (R.camX - R.viewW / 2)) / R.viewW * R.W, ((R.camY + R.viewH / 2) - y) / R.viewH * R.H];
  R.toWorld = (sx, sy) => [R.camX + (sx / R.W - 0.5) * R.viewW, R.camY - (sy / R.H - 0.5) * R.viewH];
  return R;
}
