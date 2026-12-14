// Everything drawn in HTML on top of the game: stats, goals, the trait panel, toasts, edge arrows and the debug panel.
import { DEFAULTS, LABELS, SUBLABELS, TRAITS, TRAIT_NAMES, DEATH_NAMES, BOSS_NAMES, cloneCfg } from './config.js';
import { queenFormulas } from './queen.js';
import { INPUT_NAMES, OUTPUT_NAMES } from './brain.js';
import { VIS } from './render.js';

export const UI = { refreshEvery: 15, toastMs: 2600, toastMax: 3, edgeMargin: 30, edgeInset: 60, portraitBase: 30, portraitSize: 0.9 };
const TRAIT_COLORS = { spd: '#f6c343', size: '#b39ddb', jaw: '#ef5350', fur: '#e3f2fd', shell: '#a1887f' };
const ZONE_NAMES = { grass: '草原', ice: '冰原', swamp: '毒沼', rock: '岩区' };
const FOOD_NAMES = { grass: '草籽', ice: '冰晶', swamp: '浆果', nut: '坚果', meat: '肉' };

const GOALS = [
  { t: '先吃起来：虫群达到 100 只', h: '在草原里来回走，吃浅绿色的点。草原能给虫王回血', ok: S => S.bugs.length >= 100 },
  { t: '去冰原，长出绒毛', h: '往左走。冰晶很补，但没毛的会冻死', ok: S => S.avg.fur > 0.35 },
  { t: '打败霜鬃兽', h: '它周围有寒气，先长毛再靠近', ok: S => S.killsBy.ice >= 1 },
  { t: '去毒沼，进化出细长腿', h: '往右上走，跑得慢的会被伏击和黄蜂抓走', ok: S => S.avg.spd > 0.35 },
  { t: '让虫群敢靠近巨兽', h: '带虫群去咬巨蛙或岩甲兽。贴身咬能回能量，敢靠近的虫会越来越多', ok: S => S.bold === 1 },
  { t: '让虫群学会躲闪', h: '巨兽蓄力时会出现红圈。把虫王撤出来，看虫群会不会自己散开', ok: S => S.learned },
  { t: '打败沼泽巨蛙和岩甲兽', h: '跟着屏幕边上的箭头走', ok: S => S.killsBy.swamp >= 1 && S.killsBy.rock >= 1 },
  { t: '虫群达到 1000 只', h: '哪里食物多就去哪里', ok: S => S.bugs.length >= 1000 },
];

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f2 = v => (typeof v === 'number' ? v.toFixed(2) : v);

export function createHud(S, R) {
  const H = { goal: 0, debugOpen: false, tab: 'live' };

  // ---------- main HUD
  $('traits').innerHTML = TRAITS.map(k => `<div class="tr"><span>${TRAIT_NAMES[k]}</span><div class="bar"><i id="b-${k}" style="background:${TRAIT_COLORS[k]}"></i><b id="a-${k}"></b></div><span class="num" id="v-${k}">0</span></div>`).join('');
  $('arrows').innerHTML = Object.keys(BOSS_NAMES).map(t => `<div class="arw" id="ar-${t}" style="background:${VIS.boss[t].css}"><i></i><span>${BOSS_NAMES[t]}</span></div>`).join('');

  function portrait(c, g) {
    const x = c.getContext('2d'), w = c.width, h = c.height, sh = R.bugShape(g), s = UI.portraitBase * (1 + g.size * UI.portraitSize);
    const L = s * sh.L, Wd = s * sh.W;
    x.clearRect(0, 0, w, h); x.save(); x.translate(w / 2 - 6, h / 2);
    if (sh.fo) { x.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; x.beginPath(); x.arc(Math.cos(a) * L * 0.8, Math.sin(a) * Wd * 0.8, s * sh.fo * 0.9 + 2, 0, 7); x.fill(); } }
    x.strokeStyle = '#3b2a14'; x.lineWidth = 2;
    for (const sd of [-1, 1]) for (const ox of [-0.45, 0, 0.45]) { x.beginPath(); x.moveTo(ox * L, 0); x.lineTo((ox - 0.35) * L, sd * s * sh.legs * 1.25); x.stroke(); }
    const col = new THREE.Color(); R.bugColor(g, col);
    x.fillStyle = '#' + col.getHexString(); x.beginPath(); x.ellipse(0, 0, L, Wd, 0, 0, 7); x.fill();
    if (g.shell > 0.25) { x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1.5; for (let i = -1; i <= 1; i++) { x.beginPath(); x.moveTo(i * L * 0.35, -Wd * 0.9); x.lineTo(i * L * 0.35, Wd * 0.9); x.stroke(); } }
    if (sh.js) { x.fillStyle = '#d32f2f'; const j = s * sh.js; for (const sd of [-1, 1]) { x.beginPath(); x.moveTo(L * 0.85, sd * 0.18 * j); x.lineTo(L * 0.85 + 1.05 * j, sd * 0.62 * j); x.lineTo(L * 0.85 + 0.75 * j, sd * 0.12 * j); x.closePath(); x.fill(); } }
    x.restore();
  }

  H.toast = (html, cls) => {
    const d = document.createElement('div'); d.className = 'toast ' + (cls || ''); d.innerHTML = html;
    const box = $('toasts'); box.appendChild(d); while (box.children.length > UI.toastMax) box.firstChild.remove();
    setTimeout(() => d.remove(), UI.toastMs);
  };
  const showGoal = () => { const g = GOALS[H.goal]; $('gt').textContent = g ? g.t : '全部完成！'; $('gh').textContent = g ? g.h : '接下来自由进化，试试把虫群练成某种极端形态'; };
  H.resetGoals = () => { H.goal = 0; showGoal(); };
  showGoal();

  function refreshMain() {
    $('n').textContent = S.bugs.length; $('gen').textContent = S.maxGen; $('kills').textContent = S.kills;
    for (const k of TRAITS) {
      $('b-' + k).style.width = (S.avg[k] * 100).toFixed(0) + '%';
      $('a-' + k).style.left = (S.cfg.genes.ancestor[k] * 100).toFixed(0) + '%';
      $('v-' + k).textContent = S.avg[k].toFixed(2);
    }
    portrait($('pa'), S.cfg.genes.ancestor); portrait($('pn'), S.avg);
    const q = S.queen, st = S.queenStats();
    $('qhp').textContent = q.down > 0 ? '倒下了' : Math.min(Math.ceil(q.hp), Math.round(q.maxHp)) + ' / ' + Math.round(q.maxHp);
    $('qbar').style.width = (q.down > 0 ? 0 : q.hp / q.maxHp * 100).toFixed(0) + '%';
    $('qstats').innerHTML = [['移速', st.speed.toFixed(1), '腿长'], ['咬合', (st.bite * 10).toFixed(1), '大颚·体型'], ['耐寒', Math.round(st.cold * 100) + '%', '厚毛'], ['护甲', Math.round(st.armor * 100) + '%', '甲壳']]
      .map(r => `<div>${r[0]} <b>${r[1]}</b> <span class="src">${r[2]}</span></div>`).join('');
    // two instincts: boldness (approach when calm) and dodging (run when it winds up)
    const boldPct = Math.round((Math.max(-1, Math.min(1, S.boldEMA)) + 1) * 50);
    $('bold-bar').style.width = boldPct + '%';
    $('bold-state').textContent = S.bold === 1 ? '敢靠近' : S.bold === -1 ? '怕巨兽' : '中立';
    $('dodge-bar').style.width = Math.round(Math.max(0, Math.min(1, S.reactEMA)) * 100) + '%';
    $('dodge-state').textContent = S.learned ? '已学会' : S.reactEMA > 0.15 ? '正在学' : '还没学会';
    $('ins-text').textContent = `蓄力时躲开 ${Math.round(S.dodgeEMA * 100)}% · 虫王记忆 ${S.memory.length} 个 · 继承概率 ${+(S.cfg.brain.inheritP * 100).toFixed(2)}%`;
    const g = GOALS[H.goal];
    if (g && g.ok(S)) { H.toast('目标完成 · ' + esc(g.t.split('：')[0]), 'kill'); H.goal++; showGoal(); }
  }

  function refreshArrows() {
    const q = S.queen;
    for (const t of Object.keys(BOSS_NAMES)) {
      const el = $('ar-' + t);
      const m = S.mons.filter(m => m.type === t && m.dead === 0).sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y))[0];
      if (!m) { el.style.display = 'none'; continue; }
      const [sx, sy] = R.toScreen(m.x, m.y), M = UI.edgeMargin;
      if (sx > M && sx < R.W - M && sy > M && sy < R.H - M) { el.style.display = 'none'; continue; }
      const ang = Math.atan2(sy - R.H / 2, sx - R.W / 2), mx = R.W / 2 - UI.edgeInset, my = R.H / 2 - UI.edgeInset;
      const k = Math.min(Math.abs(mx / Math.cos(ang)), Math.abs(my / Math.sin(ang)));
      el.style.display = 'flex'; el.style.left = (R.W / 2 + Math.cos(ang) * k) + 'px'; el.style.top = (R.H / 2 + Math.sin(ang) * k) + 'px';
      el.firstChild.style.transform = 'rotate(' + ang + 'rad)';
    }
  }

  H.onEvent = e => {
    if (e.type === 'mut') H.toast(`<i style="background:${TRAIT_COLORS[e.trait]}"></i>新变异 · ${esc(e.name)}`);
    const fx = VIS.fx[e.type];   // ring bursts: radius is absolute, or a multiple of the attack radius for snap/stomp
    if (fx) for (const [r, c, life] of fx) R.burst(e.x, e.y, e.r ? e.r * r : r, c, life);
    if (e.type === 'kill') H.toast(`吞掉了 ${e.lvl} 级${esc(e.name)}！`, 'kill');
    else if (e.type === 'queenDown') H.toast(`虫王倒下了！虫群损失 ${Math.round(S.cfg.queen.downLossP * 100)}%`, 'warn');
    else if (e.type === 'queenUp') H.toast('虫王在草原复活了');
    else if (e.type === 'learn') H.toast('虫群学会了：巨兽蓄力时散开！', 'kill');
    else if (e.type === 'forget') H.toast('虫群的躲闪本能退化了……', 'warn');
    else if (e.type === 'brave') H.toast('虫群敢冲上去咬巨兽了！', 'kill');
    else if (e.type === 'afraid') H.toast('虫群开始怕巨兽，不敢靠近了……', 'warn');
  };

  // ---------- debug panel
  $('dbg-toggle').onclick = () => setDebug(!H.debugOpen);
  window.addEventListener('keydown', e => { if (e.key === '`' && e.target.tagName !== 'INPUT') setDebug(!H.debugOpen); });
  function setDebug(open) {
    H.debugOpen = open; document.body.classList.toggle('dbg', open);
    $('dbg-toggle').setAttribute('aria-pressed', open);
    if (open) { buildParams(); refreshDebug(); }
  }
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
    H.tab = b.dataset.tab;
    document.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-selected', x === b));
    document.querySelectorAll('.dbg-pane').forEach(p => p.hidden = p.id !== 'pane-' + H.tab);
    refreshDebug();
  });

  const table = (head, rows) => `<table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const kv = pairs => `<dl>${pairs.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;

  function perMinute() {
    const h = S.history; if (h.length < 2) return { births: 0, deaths: {} };
    const a = h[0], b = h[h.length - 1], mins = (b.t - a.t) / 3600 || 1, d = {};
    for (const k in b.deaths) d[k] = Math.round(((b.deaths[k] || 0) - (a.deaths[k] || 0)) / mins);
    return { births: Math.round((b.births - a.births) / mins), deaths: d };
  }

  function liveHtml() {
    const q = S.queen, rate = perMinute(), fps = H.fps ? H.fps.toFixed(0) : '—';
    const sections = [];
    sections.push(['运行', kv([['帧数', S.t], ['画面帧率', fps], ['冲锋中（虫王贴近巨兽）', S.charge ? '是' : '否'], ['队形半径', S.formR.toFixed(0)]])]);
    sections.push(['虫群', kv([['数量', S.bugs.length], ['最高代数', S.maxGen], ['平均能量', S.avgEnergy.toFixed(2)], ['每分钟出生', rate.births],
      ['累计保底补虫', S.counters.rescued], ['累计继承记忆', S.counters.inherited]])]);
    sections.push(['基因（平均 / 最小 / 最大 / 祖先）', table(['特征', '平均', '最小', '最大', '祖先'], TRAITS.map(k => [TRAIT_NAMES[k], f2(S.avg[k]), f2(S.range.lo[k]), f2(S.range.hi[k]), f2(S.cfg.genes.ancestor[k])]))]);
    const causes = Object.keys(DEATH_NAMES);
    sections.push(['死因（累计 / 近一分钟每分钟）', table(['死因', '累计', '每分钟'], causes.map(k => [DEATH_NAMES[k], S.deaths[k] || 0, rate.deaths[k] || 0]))
      + `<p class="note">饿死所在区域：${Object.entries(S.starveZone).map(([z, v]) => `${ZONE_NAMES[z] || z} ${v}`).join(' · ') || '无'}</p>`]);
    sections.push(['食物（现有 / 上限）', table(['种类', '数量', '上限', '能量'], Object.keys(FOOD_NAMES).map(k => [FOOD_NAMES[k], S.F.count[k] || 0, S.cfg.food.cap[k] ?? '—', S.cfg.food.value[k]]))]);
    const dmg = Object.entries(q.lastDmg || {}).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(' · ') || '无';
    sections.push(['虫王', kv([['位置', `${q.x.toFixed(0)}, ${q.y.toFixed(0)}`], ['所在区域', ZONE_NAMES[q.zone] || q.zone], ['血量', `${q.hp.toFixed(1)} / ${q.maxHp.toFixed(0)}`],
      ['倒地剩余帧', q.down], ['累计倒下', S.downs], ['本帧受伤来源', dmg]])
      + table(['属性', '公式', '结果'], queenFormulas(S.cfg, S.avg))]);
    sections.push(['本能（小脑子的统计）', kv([['胆量（平时推力取反，正 = 敢靠近）', f2(S.boldEMA)], ['躲闪（蓄力时推力 − 平时推力）', f2(S.reactEMA)],
      ['最近平时推力', f2(S.lastCalmPush)], ['最近蓄力时推力', f2(S.lastWindPush)], ['蓄力时躲开率', Math.round(S.dodgeEMA * 100) + '%'],
      ['虫王记忆', `${S.memory.length} / ${S.cfg.brain.memorySize}`], ['继承概率', S.cfg.brain.inheritP]])]);
    sections.push(['巨兽', table(['名称', '等级', '血量', '冷却', '状态', '咬它', '上次 命中/预警/躲开', '位置'], S.mons.map(m => [
      m.name, m.lvl, m.dead ? '—' : `${m.hp.toFixed(0)}/${m.maxHp}`, m.dead ? `复活 ${m.dead}` : m.type === 'ice' ? '寒气' : m.cd,
      m.dead ? '死亡' : S.isWarn(m) ? '<b class="hot">蓄力</b>' : '平静', m.bit, m.type === 'ice' ? '—' : `${m.lastHits}/${m.lastWarned}/${m.lastDodged}`, `${m.x.toFixed(0)}, ${m.y.toFixed(0)}`]))]);
    sections.push(['毒沼黄蜂', table(['#', '状态', '冷却', '击杀', '位置'], S.preds.map((p, i) => [i + 1, p.state, p.cd, p.kills, `${p.x.toFixed(0)}, ${p.y.toFixed(0)}`]))]);
    return sections.map(([t, h]) => `<section><h4>${t}</h4>${h}</section>`).join('');
  }

  function bugHtml() {
    const q = S.queen; let b = null, bd = Infinity;
    for (const x of S.bugs) { const d = Math.hypot(x.x - q.x, x.y - q.y); if (d < bd) { bd = d; b = x; } }
    R.pick = b;
    if (!b) return '<p class="note">没有虫子</p>';
    const io = b.lastIn ? table(['输入', '值'], INPUT_NAMES.map((n, i) => [n, f2(b.lastIn[i])])) + table(['输出', '值'], OUTPUT_NAMES.map((n, i) => [n, f2(b.lastOut[i])])) : '';
    return `<p class="note">离虫王最近的那只（画面上的青色圈）。</p>` + kv([['代数', b.gen], ['能量', f2(b.e)], ['年龄 / 寿命', `${b.age} / ${b.life.toFixed(0)}`],
      ['所在区域', ZONE_NAMES[b.zone] || '—'], ['被哪只巨兽预警', b.warnBy >= 0 ? b.warnBy : '无'], ['脑子参数个数', b.w.length]])
      + table(['特征', '值'], TRAITS.map(k => [TRAIT_NAMES[k], f2(b.g[k])])) + io;
  }

  // parameters: every number in the config, editable, applied immediately
  const getAt = (obj, path) => path.reduce((o, k) => o[k], obj);
  const setAt = (obj, path, v) => { const last = path[path.length - 1]; getAt(obj, path.slice(0, -1))[last] = v; };
  function inputFor(path, v) {
    const id = 'p-' + path.join('-');
    return `<input type="number" step="any" id="${id}" data-path="${path.join('.')}" value="${v}" aria-label="${path.join('.')}">`;
  }
  function rowsFor(path, obj, labels) {
    return Object.entries(obj).map(([k, v]) => {
      const p = path.concat(k), label = (labels && labels[k]) || (SUBLABELS[path[path.length - 1]] || {})[k] || k;
      if (Array.isArray(v)) return `<div class="prow"><label>${esc(label)}<small>${k}</small></label><span class="multi">${v.map((x, i) => inputFor(p.concat(i), x)).join('')}</span></div>`;
      if (typeof v === 'object') return `<div class="pgroup"><div class="pgtitle">${esc(label)}</div>${rowsFor(p, v, SUBLABELS[k])}</div>`;
      return `<div class="prow"><label>${esc(label)}<small>${k}</small></label>${inputFor(p, v)}</div>`;
    }).join('');
  }
  function buildParams() {
    $('pane-params').innerHTML = `<div class="pbtns"><button id="p-reset">恢复默认</button><button id="p-copy">复制参数 JSON</button><button id="p-restart">用当前参数重新开始</button></div><p class="note" id="p-msg">改完立刻生效。标了"需重新开始"的参数要点重新开始才会用上。</p>`
      + Object.entries(LABELS).map(([sec, [title, labels]]) => `<details><summary>${esc(title)} <small>${sec}</small></summary>${rowsFor([sec], S.cfg[sec], labels)}</details>`).join('');
    $('pane-params').querySelectorAll('input[data-path]').forEach(inp => inp.addEventListener('change', () => {
      const v = parseFloat(inp.value);
      if (!Number.isFinite(v)) { inp.value = getAt(S.cfg, inp.dataset.path.split('.')); return; }
      setAt(S.cfg, inp.dataset.path.split('.').map(k => (/^\d+$/.test(k) ? +k : k)), v);
      inp.classList.add('changed');
    }));
    $('p-reset').onclick = () => { const d = cloneCfg(DEFAULTS); for (const k in d) S.cfg[k] = d[k]; buildParams(); $('p-msg').textContent = '已恢复默认参数。'; };
    $('p-copy').onclick = () => { navigator.clipboard.writeText(JSON.stringify(S.cfg, null, 2)).then(() => { $('p-msg').textContent = '已复制到剪贴板。'; }, () => { $('p-msg').textContent = '浏览器不允许复制。'; }); };
    $('p-restart').onclick = () => { H.onRestart && H.onRestart(); $('p-msg').textContent = '已用当前参数重新开始。'; };
  }

  function refreshDebug() {
    if (!H.debugOpen) { R.pick = null; return; }
    if (H.tab === 'live') $('pane-live').innerHTML = liveHtml();
    if (H.tab === 'bug') $('pane-bug').innerHTML = bugHtml(); else R.pick = null;
  }

  H.setDebug = setDebug;
  H.setTab = t => document.querySelector(`[data-tab="${t}"]`).click();
  H.refresh = frame => {
    refreshArrows();
    if (frame % UI.refreshEvery === 0) { refreshMain(); refreshDebug(); }
  };
  return H;
}
