// The player's HUD: level card, lord bar, the right-hand panel (genes, grown structures, queen, instincts,
// elites, buffs), toasts and the edge arrow pointing at the lord. Reads the simulation, never changes it.
import { TRAIT_KEYS, DEATH_NAMES } from '../config/index.js';
import { VIS, drawBug2D, grownParts } from '../render/vis.js';
import { attrTip, traitTip, fmtAttr, attrName, mutEffect } from './attrtext.js';

export const UI = {
  refreshEvery: 15, toastMs: 2800, toastMax: 3, edgeMargin: 34, portraitScale: 34,
  // panel glow when a value improves by at least this step since the last glow (traits, then attributes by key)
  growStep: { trait: 0.01, bite: 0.05, speed: 0.02, split: 0.1, life: 1, upkeep: 0.05, fly: 0.02, other: 0.01 }, growMs: 1100,
  hpLabelGap: 2, gateReady: 0.3,   // goal text says "ready to fight" once this share can pass the lord's gate
                  // world units between a bar and its number
  dmgEvery: 20, dmgMin: 0.5, dmgMs: 900, dmgMax: 40,   // floating damage numbers: how often, smallest shown, how long, how many at once
};
export const $ = id => document.getElementById(id);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const f2 = v => (typeof v === 'number' ? v.toFixed(2) : v);
export const deathName = (C, k) => k.startsWith('boss:') ? `被${C.bossKinds[k.slice(5)]?.name || '巨兽'}打死` : DEATH_NAMES[k] || k;

// The learned behaviours: each reads one number from metrics.js.
export const INSTINCTS = [
  { key: 'bold', name: '胆量', desc: '巨兽没蓄力时敢贴上去咬', color: '#ffb74d', center: true, on: I => I.state.bold === 1, off: I => I.state.bold === -1, onText: '敢上', offText: '怕它', mid: '中立' },
  { key: 'dodge', name: '躲闪', desc: '巨兽蓄力时自己散开', color: '#4fc3f7', on: I => I.state.dodge, onText: '学会了', mid: '没学会' },
  { key: 'flee', name: '躲黄蜂', desc: '看见黄蜂就跑', color: '#ffd54f', on: I => I.state.flee, onText: '学会了', mid: '没学会' },
  { key: 'avoid', name: '避险', desc: '绕开会要命的水和岩浆', color: '#81c784', on: I => I.state.avoid, onText: '学会了', mid: '没学会' },
];

const TOASTS = {
  levelStart: (S, e) => [`第 ${e.layer + 1} 层 · ${S.cfg.zones[e.zone].name}`, 'big'],
  levelClear: (S, e) => [`击败 ${e.name}！`, 'kill'],
  kill: (S, e) => (e.lord ? null : [`吞掉了 ${e.name}（${e.lvl} 级）`, 'kill']),
  firstElite: () => ['第一只精英诞生了（金圈）', ''],
  gate: (S, e) => { const gt = S.cfg.bossKinds[S.lord.kind].gate; return [`${Math.round(e.share * 100)}% 的虫${S.cfg.attrs[gt.attr].name}够了，能冲进${gt.ring}`, '']; },
  waspKill: S => (S.counters.waspKills === 1 || S.counters.waspKills % 5 === 0 ? [`咬死了黄蜂（本层第 ${S.counters.waspKills} 只）`, 'kill'] : null),
  learnDodge: () => ['虫群学会了躲闪！', ''], forgetDodge: () => ['虫群忘了怎么躲闪', 'warn'],
  brave: () => ['虫群敢贴近巨兽了', ''], afraid: () => ['虫群开始怕巨兽', 'warn'],
  learnFlee: () => ['虫群学会了躲黄蜂！', ''], forgetFlee: () => ['虫群不再躲黄蜂', 'warn'],
  learnAvoid: () => ['虫群学会绕开危险地形！', ''], forgetAvoid: () => ['虫群不再绕开危险地形', 'warn'],
  queenDead: () => ['虫王倒下了', 'warn'],
  mut: (S, e) => [`<i style="background:${S.cfg.traits[e.trait].color}"></i>进化出「${esc(e.name)}」<small>${esc(S.cfg.traits[e.trait].name)} ${S.avg[e.trait].toFixed(2)}：${esc(mutEffect(S.cfg, e.trait, S.avg[e.trait], S.level.zone))}</small>`, ''],
};

export function createHud(S, R) {
  const H = { fps: 60 };
  const T = () => S.cfg.traits;

  $('traits').innerHTML = TRAIT_KEYS.map(k => `<div class="tr" data-tip="trait:${k}"><span>${T()[k].name}</span><div class="bar"><i id="b-${k}" style="background:${T()[k].color}"></i><b id="a-${k}"></b></div><span class="num" id="v-${k}">0</span></div>`).join('');
  $('instincts').innerHTML = INSTINCTS.map(I => `<div class="ins" title="${I.desc}"><span>${I.name}</span><div class="bar"><i id="${I.key}-bar" style="background:${I.color}"></i>${I.center ? '<b style="left:50%"></b>' : ''}</div><span class="num" id="${I.key}-state">${I.mid}</span></div>`).join('');

  // attributes shown in the panel (全群平均 = attributes of the average genome); fly is shown as the share that can fly
  const ATTR_ROWS = ['bite', 'speed', 'evade', 'armor', 'cold', 'hot', 'swim', 'fly', 'split', 'life', 'upkeep'];
  $('attrs').innerHTML = ATTR_ROWS.map(k => `<div data-tip="attr:${k}"><span>${attrName(S.cfg, k)}</span><b id="at-${k}"></b></div>`).join('');
  const QROWS = [['speed', '移速'], ['bite', '咬合'], ['armor', '护甲'], ['fly', '飞行']];
  $('qstats').innerHTML = QROWS.map(([k, n]) => `<div data-tip="queen:${k}">${n} <b id="qs-${k}"></b></div>`).join('');

  // tooltips: built when hovered, from live numbers
  const tip = $('tip');
  function tipHtml(spec) {
    const [kind, k] = spec.split(':'), C = S.cfg, z = S.level.zone;
    if (kind === 'trait') return traitTip(C, k, S.avg[k], z);
    if (kind === 'attr') return k === 'fly' ? attrTip(C, S.avg, 'fly', z) + `<div class="tip-note">现在全群 ${Math.round((S.flyShare || 0) * 100)}% 会飞；平均翅膀 ${S.avg[C.flight.trait].toFixed(2)}</div>` : attrTip(C, S.avg, k, z);
    const st = S.queenStats(), Q = C.queen;
    return { speed: `<b>虫王移速 ${st.speed.toFixed(2)}</b><div class="tip-desc">= 全群平均移速 ${S.avgAt.speed.toFixed(2)} × ${Q.speedMul}。水里会变慢，除非全群平均会飞。</div>`,
      bite: `<b>虫王咬合 ${(st.bite * 60).toFixed(1)}/秒</b><div class="tip-desc">= 全群平均攻击 ${S.avgAt.bite.toFixed(2)}/秒 × ${Q.biteMul}${C.bosses.biteDmgMul !== 1 ? ` × 强化 ${C.bosses.biteDmgMul.toFixed(2)}` : ''}。贴着巨兽或黄蜂就会咬。</div>`,
      armor: `<b>虫王护甲 ${Math.round(st.armor * 100)}%</b><div class="tip-desc">= 全群平均护甲。她受到的伤害 × (1 − 护甲)。</div>`,
      fly: `<b>虫王${st.fly ? '会飞' : '不会飞'}</b><div class="tip-desc">全群平均翅膀 ≥ ${C.flight.min} 时虫王也会飞，不怕水和岩浆。</div>` }[k];
  }
  let tipSpec = null;
  const showTip = (el, x, y) => {
    tipSpec = el.dataset.tip; tip.innerHTML = tipHtml(tipSpec); tip.hidden = false;
    const r = tip.getBoundingClientRect(), left = Math.max(8, Math.min(x - r.width - 14, window.innerWidth - r.width - 8));
    tip.style.left = left + 'px'; tip.style.top = Math.max(8, Math.min(y - 10, window.innerHeight - r.height - 8)) + 'px';
  };
  document.querySelector('.side').addEventListener('mousemove', e => { const el = e.target.closest('[data-tip]'); if (el) showTip(el, e.clientX, e.clientY); else { tip.hidden = true; tipSpec = null; } });
  document.querySelector('.side').addEventListener('mouseleave', () => { tip.hidden = true; tipSpec = null; });
  H.tipFor = spec => tipHtml(spec);   // for tests

  function portrait(c, g, elite, fly) {
    const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
    drawBug2D(x, g, c.width / 2, c.height / 2, UI.portraitScale * (1 + g.size * 0.3), { elite, fly });
  }
  const ancestor = () => Object.fromEntries(TRAIT_KEYS.map(k => [k, T()[k].ancestor]));

  H.toast = (html, cls) => {
    const box = $('toasts'); while (box.children.length >= UI.toastMax) box.firstChild.remove();
    const d = document.createElement('div'); d.className = 'toast ' + (cls || ''); d.innerHTML = html; box.appendChild(d);
    setTimeout(() => d.remove(), UI.toastMs);
  };
  H.onEvent = e => { const f = TOASTS[e.type]; const t = f && f(S, e); if (t) H.toast(t[0], t[1]); R.effects(e); };

  function goalText() {
    const z = S.level.zone, lord = S.lord, K = S.cfg.bossKinds[z.boss];
    const saves = K.saves.map(([a]) => S.cfg.attrs[a].name).join('、');
    const favor = z.favors.map(t => T()[t].name).join('、');
    if (S.camp.state !== 'play') return ['', ''];
    if (S.bugs.length < 60) return ['先把虫群养大', `四处走动吃东西，吃光的地方要过一阵才长回来。这里适合进化：${favor}`];
    const gate = K.gate, g = S.gate;
    if (gate && g && g.share < UI.gateReady) { const an = S.cfg.attrs[gate.attr].name; return [`把${an}练到 ${gate.min}`, `能${gate.verb}的虫只有 ${Math.round(g.share * 100)}%，到 ${Math.round(UI.gateReady * 100)}% 再打。在${gate.ring}外到处吃，环境会淘汰${an}低的虫。`]; }
    if (gate) return [`打败 ${lord.name}`, `跟着金色箭头。虫王站在${gate.ring}外靠近它，够格的虫会自己冲进去咬。`];
    const tip = K.attack === 'aura' ? '它周围有寒气，没毛的虫会冻死' : `看到红圈先把虫王撤出来；${saves ? `${saves}能扛住它的攻击` : '它的攻击躲不掉，只能靠数量'}`;
    return [`打败 ${lord.name}`, `跟着金色箭头。${tip}`];
  }

  // a soft glow + a small floating "+0.01" when a value moves the good way by at least `step`
  const growBase = new Map(); let growLevel = null;
  function grew(key, v, better, step, row, label) {
    if (!growBase.has(key)) { growBase.set(key, v); return; }
    const d = (v - growBase.get(key)) * better;
    if (d < -step) { growBase.set(key, v); return; }          // got worse: move the baseline quietly
    if (d < step) return;
    growBase.set(key, v);
    row.classList.remove('grow'); void row.offsetWidth; row.classList.add('grow');
    const tag = document.createElement('span'); tag.className = 'grow-tag'; tag.textContent = label(d);
    row.appendChild(tag); setTimeout(() => { tag.remove(); row.classList.remove('grow'); }, UI.growMs);
  }

  function refreshMain() {
    const a = S.avg, st = S.queenStats(), q = S.queen, C = S.cfg, camp = S.camp;
    $('n').textContent = S.bugs.length;
    $('elites').textContent = S.eliteCount;
    $('gen').textContent = S.maxGen;
    $('layer').textContent = `第 ${camp.layer + 1} 层${camp.layer < camp.layerCount() ? ` / ${camp.layerCount()}` : ''}`;
    $('zone').textContent = S.level.zone.name; $('zone-blurb').textContent = S.level.zone.blurb;
    const [gt, gh] = goalText(); $('gt').textContent = gt; $('gh').textContent = gh;
    if (growLevel !== S.level) { growLevel = S.level; growBase.clear(); }   // new level: new baseline, no flood of glows
    for (const k of TRAIT_KEYS) {
      $('b-' + k).style.width = (a[k] * 100).toFixed(1) + '%'; $('a-' + k).style.left = (T()[k].ancestor * 100) + '%';
      $('v-' + k).textContent = a[k].toFixed(2);
      grew('t:' + k, a[k], 1, UI.growStep.trait, $('v-' + k).parentElement, d => '+' + d.toFixed(2));
    }
    portrait($('pa'), ancestor(), false); portrait($('pn'), a, false, S.avgAt.fly);
    const parts = grownParts(a, C.flight.min);
    $('parts').innerHTML = parts.length ? parts.map(p => `<span class="chip">${p}</span>`).join('') : '<span class="lab">还没长出新结构</span>';
    const fr = Math.max(0, q.hp / q.maxHp);
    $('qhp').textContent = `${Math.max(0, q.hp).toFixed(0)} / ${q.maxHp.toFixed(0)}`;
    $('qbar').style.width = (fr * 100) + '%'; $('qbar').style.background = fr > 0.5 ? '#66bb6a' : fr > 0.25 ? '#ffca28' : '#ef5350';
    const at = S.avgAt;
    for (const k of ATTR_ROWS) {
      const v = k === 'fly' ? S.flyShare || 0 : k === 'upkeep' ? at.upkeep * 60 : at[k];
      $('at-' + k).textContent = k === 'fly' ? `${Math.round(v * 100)}% 会飞` : fmtAttr(C, k, v);
      const better = k === 'upkeep' ? C.upkeepInfo.better : k === 'fly' ? 1 : C.attrs[k].better || 1;
      const pct = k === 'fly' || (C.attrs[k] && C.attrs[k].pct);
      grew('a:' + k, v, better, UI.growStep[k] ?? UI.growStep.other, $('at-' + k).parentElement,
        d => (better < 0 ? '−' : '+') + (pct ? Math.round(d * 100) + '%' : k === 'fly' ? '' : d.toFixed(k === 'life' ? 0 : 2)));
    }
    $('qs-speed').textContent = st.speed.toFixed(2); $('qs-bite').textContent = (st.bite * 60).toFixed(1) + '/秒';
    $('qs-armor').textContent = Math.round(st.armor * 100) + '%'; $('qs-fly').textContent = st.fly ? '会飞' : '不会';
    if (tipSpec && !tip.hidden) tip.innerHTML = tipHtml(tipSpec);
    const I = S.inst;
    for (const ins of INSTINCTS) {
      const v = I[ins.key], w = ins.center ? Math.max(0, Math.min(100, 50 + v * 50)) : Math.max(0, Math.min(100, v * 100));
      $(ins.key + '-bar').style.width = w + '%';
      $(ins.key + '-state').textContent = ins.on(I) ? ins.onText : ins.off && ins.off(I) ? ins.offText : ins.mid;
      $(ins.key + '-state').className = 'num' + (ins.on(I) ? ' good' : '');
    }
    $('elite-info').textContent = S.eliteCount ? `${S.eliteCount} 只，平均还能活 ${(S.eliteLifeLeft / 60).toFixed(0)} 秒 · 打完领主最多带 ${C.elites.carryMax} 只去下一层` : `靠咬巨兽、躲开攻击、参与击杀攒功绩，攒够 ${C.elites.deedsToPromote.toFixed(1)} 点就晋升`;
    $('buffs').innerHTML = camp.buffs.length ? camp.buffs.map(b => `<span class="chip${b.fixed ? ' gold' : ''}" title="${esc(b.desc)}">${esc(b.name)}</span>`).join('') : '<span class="lab">打败领主获得</span>';
    // lord bar
    const lord = S.lord, lb = $('lordbar');
    lb.hidden = !lord || camp.state !== 'play';
    const g = S.gate, lg = lord && S.cfg.bossKinds[lord.kind].gate;
    if (lord && g) {
      const eta = g.dps > 0 ? Math.ceil(Math.max(0, lord.hp) / g.dps) : null;
      $('lord-gate').innerHTML = (lg
        ? `能${lg.verb}（${S.cfg.attrs[lg.attr].name} ≥ ${lg.min}）：<b>${Math.round(g.share * 100)}%</b>（${g.able} 只）`
        : `所有虫都能参战`) + ` · 满围攻 <b>${g.dps.toFixed(1)}/秒</b>` + (eta === null ? ' · <span class="no">现在打不动</span>' : ` · 约 ${eta} 秒`);
    }
    if (lord) { $('lord-name').textContent = lord.name; $('lord-hp').style.width = Math.max(0, lord.hp / lord.maxHp * 100) + '%'; $('lord-num').textContent = `${Math.max(0, lord.hp).toFixed(0)} / ${lord.maxHp.toFixed(0)}`; }
  }

  function refreshArrow() {
    const el = $('arrow'), lord = S.lord;
    if (!lord || lord.dead > 0 || S.camp.state !== 'play') { el.style.display = 'none'; return; }
    const [sx, sy] = R.toScreen(lord.x, lord.y), m = UI.edgeMargin;
    const side = document.querySelector('.side'), right = side && getComputedStyle(side).display !== 'none' ? side.getBoundingClientRect().left - m : R.W - m;
    if (sx > m && sx < right && sy > m && sy < R.H - m) { el.style.display = 'none'; return; }
    const cx = (m + right) / 2, cy = R.H / 2, dx = sx - cx, dy = sy - cy, k = Math.min((right - m) / 2 / Math.abs(dx || 1), (R.H / 2 - m) / Math.abs(dy || 1));
    el.style.display = 'flex'; el.style.left = (cx + dx * k) + 'px'; el.style.top = (cy + dy * k) + 'px';
    el.querySelector('i').style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
    el.querySelector('span').textContent = lord.name;
  }

  // HP numbers above the bars of every monster except the lord (the lord's number is in the bottom bar)
  const labelBox = $('labels'), labels = [];
  function refreshLabels() {
    const V = VIS, BV = V.boss, WV = V.wasp, list = [];
    if (S.camp.state === 'play') {
      for (const m of S.mons) if (!m.dead && !m.lord) list.push([m.x, m.y + m.r * 1.2 + BV.barGap + BV.barH / 2 + UI.hpLabelGap, m.hp, m.maxHp, 'boss']);
      for (const p of S.wasps) if (!p.dead) list.push([p.x, p.y + WV.barGap + WV.barH / 2 + UI.hpLabelGap, p.hp, p.maxHp, 'wasp']);
    }
    while (labels.length < list.length) { const d = document.createElement('span'); labelBox.appendChild(d); labels.push(d); }
    labels.forEach((d, i) => {
      const it = list[i];
      if (!it) { d.style.display = 'none'; return; }
      const [sx, sy] = R.toScreen(it[0], it[1]);
      if (sx < -40 || sy < -20 || sx > R.W + 40 || sy > R.H + 20) { d.style.display = 'none'; return; }
      d.style.display = ''; d.className = 'hpnum ' + it[4];
      d.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-100%)`;
      const t = `${Math.max(0, Math.ceil(it[2]))} / ${Math.round(it[3])}`; if (d.textContent !== t) d.textContent = t;
    });
  }

  // floating "-N" over anything being bitten (reads the sim's running damage totals, never changes them)
  const seen = new Map();
  function floatDamage(frame) {
    if (frame % UI.dmgEvery || S.camp.state !== 'play') return;
    const targets = [...S.mons.filter(m => !m.dead), ...S.wasps.filter(p => !p.dead)];
    for (const t of targets) {
      const total = t.dmgAcc || 0, last = seen.get(t) ?? total, d = total - last;
      seen.set(t, total);
      if (d < UI.dmgMin || labelBox.childElementCount > UI.dmgMax + labels.length) continue;
      const r = t.r || VIS.wasp.scale, [sx, sy] = R.toScreen(t.x + (Math.random() - 0.5) * r, t.y + r * 0.6);
      const el = document.createElement('span'); el.className = 'dmg' + (t.lord ? ' lord' : '');
      el.textContent = '-' + (d >= 10 ? Math.round(d) : d.toFixed(1));
      el.style.left = sx + 'px'; el.style.top = sy + 'px';
      labelBox.appendChild(el); setTimeout(() => el.remove(), UI.dmgMs);
    }
  }

  H.refresh = frame => { refreshArrow(); refreshLabels(); floatDamage(frame); if (frame % UI.refreshEvery === 0) refreshMain(); };
  H.refreshNow = refreshMain;
  return H;
}

export { VIS };
