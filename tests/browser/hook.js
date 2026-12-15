// Test-only hook loaded by tests/shot.sh: jumps to a zone, sets genes, and fast-forwards, driven by the URL hash.
// #skip&zone=lake&genes=wing:.8,swim:.6&steps=600&debug
const wait = () => new Promise(r => { const t = () => (window.__swarm ? r(window.__swarm) : setTimeout(t, 20)); t(); });
wait().then(({ S, M, D, R }) => {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('zone')) S.loadLevel(h.get('zone'), []);
  if (h.get('genes')) {
    const g = Object.fromEntries(h.get('genes').split(',').map(p => p.split(':')).map(([k, v]) => [k, +v]));
    for (const b of S.bugs) for (const k in g) b.g[k] = Math.max(0, Math.min(1, g[k] + (Math.random() - 0.5) * 0.15));
  }
  const steps = +(h.get('steps') || 0), st = S.level.start;
  for (let t = 1; t <= steps && S.camp.state === 'play'; t++) {
    const a = t / 300, gx = st.x + 250 + Math.cos(a) * 200, gy = Math.sin(a * 1.7) * 300, q = S.queen, dx = gx - q.x, dy = gy - q.y, l = Math.hypot(dx, dy) || 1;
    S.moveQueen(dx / l, dy / l); S.step();
  }
  if (h.get('near')) {   // walk the queen into the nearest minor and let the swarm bite it for a while
    const m = S.mons.find(x => !x.lord && !x.dead);
    for (let t = 0; t < +h.get('near') && S.camp.state === 'play'; t++) {
      const q = S.queen, dx = m.x - q.x, dy = m.y - q.y, l = Math.hypot(dx, dy) || 1;
      S.moveQueen(l > m.r + 6 ? dx / l : 0, l > m.r + 6 ? dy / l : 0); S.step();
    }
  }
  if (h.get('scene') === 'bite') {   // staged fight: a harmless minor parked next to the queen, then freeze
    const m = S.mons.find(x => !x.lord), q = S.queen, W = S.wasps[0];
    m.x = q.x + m.r + 30; m.y = q.y; m.hp = m.maxHp;
    for (let t = 0; t < +(h.get('frames') || 90); t++) {
      m.cd = 9999; m.x = q.x + m.r + 30; m.y = q.y;
      if (W) { W.x = q.x - 40; W.y = q.y + 30; W.cd = 9999; }
      S.moveQueen(0, 0); S.step();
    }
    S.camp.state = 'frozen';
  }
  if (h.get('freeze')) S.camp.state = 'frozen';   // test-only: sim stops, drawing (and bite animation) goes on
  if (h.get('elite')) S.bugs.slice(0, +h.get('elite')).forEach(b => { b.elite = true; });
  if (h.get('state') === 'reward') S.camp.onLordKilled(S.lord);
  if (h.get('state') === 'choose') { S.camp.onLordKilled(S.lord); S.camp.pickUpgrade(S.camp.offers.upgrades[0].id); }
  if (h.get('state') === 'dead') S.camp.onQueenDeath();
  if (h.get('tip')) {   // show one panel tooltip, e.g. tip=attr:bite or tip=trait:jaw
    const { H } = window.__swarm, tip = document.getElementById('tip'), el = document.querySelector(`[data-tip="${h.get('tip')}"]`);
    setTimeout(() => { tip.innerHTML = H.tipFor(h.get('tip')); tip.hidden = false; const r = el.getBoundingClientRect(); tip.style.left = (r.left - 310) + 'px'; tip.style.top = r.top + 'px'; }, 200);
  }
  if (h.get('bump')) {   // e.g. bump=fur:0.05 — raise a trait on every bug after 1.2 s, to see the panel glow
    const [k, v] = h.get('bump').split(':');
    setTimeout(() => { for (const b of S.bugs) b.g[k] = Math.min(1, b.g[k] + +v); S.avg[k] += +v; S.refreshAttrs(); window.__swarm.H.refreshNow(); }, 1200);
  }
  if (h.get('info')) { M.info = true; M.update(true); }
  if (h.get('tab')) { D.setOpen(true); D.setTab(h.get('tab')); }
  const m = S.mons.find(x => !x.lord && !x.dead);
  if (h.get('near') && m) {   // keep chasing it while the page runs, so the screenshot shows the fight
    const move = S.moveQueen;
    S.moveQueen = () => { const q = S.queen, dx = m.x - q.x, dy = m.y - q.y, l = Math.hypot(dx, dy) || 1; move(l > m.r + 6 ? dx / l : 0, l > m.r + 6 ? dy / l : 0); };
  }
  setTimeout(() => {   // after a few drawn frames: report where the minor is on screen and how many bugs are biting
    const [sx, sy] = m ? R.toScreen(m.x, m.y) : [0, 0], biting = S.bugs.filter(b => S.t - b.biteAt <= 2).length;
    document.title = `READY minor@${sx | 0},${sy | 0} biting=${biting} ` + document.title;
  }, 300);
});
