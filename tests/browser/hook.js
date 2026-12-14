// Test-only hook loaded by tests/shot.sh: jumps to a zone, sets genes, and fast-forwards, driven by the URL hash.
// #skip&zone=lake&genes=wing:.8,swim:.6&steps=600&debug
const wait = () => new Promise(r => { const t = () => (window.__swarm ? r(window.__swarm) : setTimeout(t, 20)); t(); });
wait().then(({ S, M, D }) => {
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
  if (h.get('elite')) S.bugs.slice(0, +h.get('elite')).forEach(b => { b.elite = true; });
  if (h.get('state') === 'reward') S.camp.onLordKilled(S.lord);
  if (h.get('state') === 'choose') { S.camp.onLordKilled(S.lord); S.camp.pickUpgrade(S.camp.offers.upgrades[0].id); }
  if (h.get('state') === 'dead') S.camp.onQueenDeath();
  if (h.get('tab')) { D.setOpen(true); D.setTab(h.get('tab')); }
  document.title = 'READY ' + document.title;
});
