// The player's HUD: level card, lord bar, the right-hand panel (genes, grown structures, queen, instincts,
// elites, buffs), toasts and the edge arrow pointing at the lord. Reads the simulation, never changes it.
import { TRAIT_KEYS, DEATH_NAMES } from '../config/index.js';
import { VIS, drawBug2D, grownParts } from '../render/vis.js';

export const UI = { refreshEvery: 15, toastMs: 2800, toastMax: 3, edgeMargin: 34, portraitScale: 34 };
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
  learnDodge: () => ['虫群学会了躲闪！', ''], forgetDodge: () => ['虫群忘了怎么躲闪', 'warn'],
  brave: () => ['虫群敢贴近巨兽了', ''], afraid: () => ['虫群开始怕巨兽', 'warn'],
  learnFlee: () => ['虫群学会了躲黄蜂！', ''], forgetFlee: () => ['虫群不再躲黄蜂', 'warn'],
  learnAvoid: () => ['虫群学会绕开危险地形！', ''], forgetAvoid: () => ['虫群不再绕开危险地形', 'warn'],
  queenDead: () => ['虫王倒下了', 'warn'],
  mut: (S, e) => [`<i style="background:${S.cfg.traits[e.trait].color}"></i>进化出「${esc(e.name)}」`, ''],
};

export function createHud(S, R) {
  const H = { fps: 60 };
  const T = () => S.cfg.traits;

  $('traits').innerHTML = TRAIT_KEYS.map(k => `<div class="tr" title="${esc(T()[k].good)}；代价：${esc(T()[k].cost)}"><span>${T()[k].name}</span><div class="bar"><i id="b-${k}" style="background:${T()[k].color}"></i><b id="a-${k}"></b></div><span class="num" id="v-${k}">0</span></div>`).join('');
  $('instincts').innerHTML = INSTINCTS.map(I => `<div class="ins" title="${I.desc}"><span>${I.name}</span><div class="bar"><i id="${I.key}-bar" style="background:${I.color}"></i>${I.center ? '<b style="left:50%"></b>' : ''}</div><span class="num" id="${I.key}-state">${I.mid}</span></div>`).join('');

  function portrait(c, g, elite) {
    const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
    drawBug2D(x, g, c.width / 2, c.height / 2, UI.portraitScale * (1 + g.size * 0.3), { elite });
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
    const saves = K.saves.map(([t]) => T()[t].name).join('、');
    const favor = z.favors.map(t => T()[t].name).join('、');
    if (S.camp.state !== 'play') return ['', ''];
    if (S.bugs.length < 60) return ['先把虫群养大', `四处走动吃东西，吃光的地方要过一阵才长回来。这里适合进化：${favor}`];
    const tip = K.attack === 'aura' ? '它周围有寒气，没毛的虫会冻死' : `看到红圈先把虫王撤出来；${saves ? `${saves}能扛住它的攻击` : '它的攻击躲不掉，只能靠数量'}`;
    return [`打败 ${lord.name}`, `跟着金色箭头。${tip}`];
  }

  function refreshMain() {
    const a = S.avg, st = S.queenStats(), q = S.queen, C = S.cfg, camp = S.camp;
    $('n').textContent = S.bugs.length;
    $('elites').textContent = S.eliteCount;
    $('gen').textContent = S.maxGen;
    $('layer').textContent = `第 ${camp.layer + 1} 层${camp.layer < camp.layerCount() ? ` / ${camp.layerCount()}` : ''}`;
    $('zone').textContent = S.level.zone.name; $('zone-blurb').textContent = S.level.zone.blurb;
    const [gt, gh] = goalText(); $('gt').textContent = gt; $('gh').textContent = gh;
    for (const k of TRAIT_KEYS) {
      $('b-' + k).style.width = (a[k] * 100).toFixed(1) + '%'; $('a-' + k).style.left = (T()[k].ancestor * 100) + '%';
      $('v-' + k).textContent = a[k].toFixed(2);
    }
    portrait($('pa'), ancestor(), false); portrait($('pn'), a, false);
    const parts = grownParts(a);
    $('parts').innerHTML = parts.length ? parts.map(p => `<span class="chip">${p}</span>`).join('') : '<span class="lab">还没长出新结构</span>';
    const fr = Math.max(0, q.hp / q.maxHp);
    $('qhp').textContent = `${Math.max(0, q.hp).toFixed(0)} / ${q.maxHp.toFixed(0)}`;
    $('qbar').style.width = (fr * 100) + '%'; $('qbar').style.background = fr > 0.5 ? '#66bb6a' : fr > 0.25 ? '#ffca28' : '#ef5350';
    $('qstats').innerHTML = [['移速', st.speed.toFixed(2)], ['咬合', (st.bite * 60).toFixed(1) + '/秒'], ['护甲', (st.armor * 100).toFixed(0) + '%'], ['耐寒', st.cold.toFixed(2)], ['耐热', st.heat.toFixed(2)], ['水性', st.swim.toFixed(2)]]
      .map(r => `<div>${r[0]} <b>${r[1]}</b></div>`).join('');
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

  H.refresh = frame => { refreshArrow(); if (frame % UI.refreshEvery === 0) refreshMain(); };
  H.refreshNow = refreshMain;
  return H;
}

export { VIS };
