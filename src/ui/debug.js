// Debug panel (toggle with `): live numbers for every system, one inspected bug, and an editor for every config value.
import { DEFAULTS, TRAIT_KEYS, cloneCfg } from '../config/index.js';
import { SECTION_LABELS, KEY_LABELS } from '../config/labels.js';
import { queenFormulas } from '../sim/queen.js';
import { INPUT_NAMES, OUTPUT_NAMES } from '../sim/brain.js';
import { $, esc, f2, deathName, INSTINCTS } from './hud.js';

export const DEBUG = { refreshEvery: 15, rateWindow: 60 };   // rateWindow: history samples (one per metrics.historyEvery frames)

export function createDebug(S, R, H) {
  const D = { open: false, tab: 'live' };
  const table = (head, rows) => `<table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const kv = pairs => `<dl>${pairs.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const T = () => S.cfg.traits;

  function perMinute() {
    const h = S.history; if (h.length < 2) return { deaths: {}, births: 0 };
    const a = h[Math.max(0, h.length - 1 - DEBUG.rateWindow)], b = h[h.length - 1], mins = Math.max(1e-6, (b.t - a.t) / 3600);
    const deaths = {}; for (const k in b.deaths) deaths[k] = ((b.deaths[k] - (a.deaths[k] || 0)) / mins).toFixed(0);
    return { deaths, births: ((b.births - a.births) / mins).toFixed(0) };
  }

  function liveHtml() {
    const q = S.queen, C = S.cfg, rate = perMinute(), sec = [];
    sec.push(['总览', kv([['关卡', `第 ${S.camp.layer + 1} 层 · ${S.level.zone.name}（${S.level.zoneKey}）· 难度 ×${S.level.diff.toFixed(2)}`], ['帧 / FPS', `${S.t} / ${H.fps.toFixed(0)}`],
      ['虫数 / 上限', `${S.bugs.length} / ${C.swarm.cap}`], ['队形半径', S.formR.toFixed(0)], ['平均能量', f2(S.avgEnergy)], ['出生 / 每分钟', `${S.counters.births} / ${rate.births}`],
      ['精英 / 晋升过 / 死掉的精英', `${S.eliteCount} / ${S.counters.promoted} / ${S.counters.eliteDeaths}`], ['记忆库 / 继承过', `${S.memory.length} / ${S.counters.inherited}`], ['保底补虫', S.counters.rescued],
      ['分裂门槛（平均）', f2(S.avgAt.split)], ['会飞的比例', Math.round((S.flyShare || 0) * 100) + '%'], ['围攻中', S.chargeTarget ? esc(S.chargeTarget.name) : '否']])]);
    sec.push(['特征（平均 / 最小 / 最大 / 祖先 / 维持系数）', table(['特征', '平均', '最小', '最大', '祖先', '维持'], TRAIT_KEYS.map(k => [T()[k].name, f2(S.avg[k]), f2(S.range.lo[k]), f2(S.range.hi[k]), f2(T()[k].ancestor), f2(T()[k].upkeep)]))]);
    sec.push(['本能（行为测出来的数）', table(['本能', '数值', '状态', '含义'], INSTINCTS.map(I => [I.name, f2(S.inst[I.key]), I.on(S.inst) ? '<span class="hot">已学会</span>' : '—', I.desc]))
      + `<p class="note">巨兽附近推力：平静 ${f2(S.inst.calm)} · 蓄力 ${f2(S.inst.wind)} · 躲开率 ${(S.inst.dodgeRate * 100).toFixed(0)}%</p>`]);
    const causes = Object.keys(S.deaths).sort((a, b) => S.deaths[b] - S.deaths[a]);
    sec.push(['死因（本层累计 / 每分钟）', table(['死因', '累计', '每分钟'], causes.map(k => [deathName(C, k), S.deaths[k], rate.deaths[k] || 0]))]);
    sec.push(['食物（长着的 / 生长点）', table(['种类', '长着', '能量'], Object.keys(S.F.count).map(k => [k, S.F.count[k], C.food.value[k]])) + `<p class="note">生长点共 ${S.food.length}，被吃后 ${C.food.regrow}～${(C.food.regrow * (1 + C.food.regrowRand)).toFixed(0)} 帧长回来</p>`]);
    const dmg = Object.entries(q.lastDmg || {}).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(' · ') || '无';
    sec.push(['虫王', kv([['血量', `${q.hp.toFixed(1)} / ${q.maxHp.toFixed(0)}`], ['位置', `${q.x.toFixed(0)}, ${q.y.toFixed(0)}`], ['脚下', q.inTerrain || '陆地'], ['本帧伤害', `<span class="${dmg === '无' ? '' : 'hot'}">${dmg}</span>`]])
      + table(['属性', '公式', '值'], queenFormulas(C, S.avgAt))]);
    sec.push(['巨兽', table(['名称', '等级', '血量', '冷却', '咬它', '命中/预警/躲开', '位置'], S.mons.map(m => [
      esc(m.name), m.lvl, m.dead ? `复活 ${m.dead}` : `${m.hp.toFixed(0)}/${m.maxHp.toFixed(0)}`, m.cd ?? '—', m.bit, `${m.lastHits}/${m.lastWarned}/${m.lastDodged}`, `${m.x.toFixed(0)}, ${m.y.toFixed(0)}`]))]);
    if (S.wasps.length) sec.push([`黄蜂（本层被咬死 ${S.counters.waspKills || 0} 只）`, table(['#', '状态', '血量', '冷却', '咬死虫'], S.wasps.map((p, i) => [i + 1, p.state, p.dead ? `复活 ${p.dead}` : `${p.hp.toFixed(1)}/${p.maxHp}`, p.cd, p.kills]))]);
    sec.push(['本局', kv([['已选强化', S.camp.buffs.map(b => esc(b.name)).join('、') || '无'], ['去过', S.camp.visited.join('、')], ['重来次数', S.runStats.retries]])]);
    return sec.map(([t, h]) => `<section><h4>${t}</h4>${h}</section>`).join('');
  }

  function bugHtml() {
    const q = S.queen; let b = null, bd = Infinity;
    for (const x of S.bugs) { const d = Math.hypot(x.x - q.x, x.y - q.y); if (d < bd) { bd = d; b = x; } }
    R.pick = b;
    if (!b) return '<p class="note">没有虫子</p>';
    const io = b.lastIn ? table(['输入', '值'], INPUT_NAMES.map((n, i) => [n, f2(b.lastIn[i])])) + table(['输出', '值'], OUTPUT_NAMES.map((n, i) => [n, f2(b.out[i])])) : '';
    return '<p class="note">离虫王最近的那只（画面上的青色圈）。</p>' + kv([['代数', b.gen], ['能量 / 分裂门槛', `${f2(b.e)} / ${f2(b.at.split)}`], ['年龄 / 寿命', `${b.age.toFixed(0)} / ${b.life.toFixed(0)}`],
      ['精英', b.elite ? '是' : '否'], ['功绩', f2(b.deeds)], ['挨饿', b.hungry ? '是' : '否'], ['脚下', b.zone], ['脑子参数个数', b.w.length]])
      + table(['特征', '值'], TRAIT_KEYS.map(k => [T()[k].name, f2(b.g[k])])) + table(['属性', '值'], Object.keys(S.cfg.attrs).filter(k => !S.cfg.attrs[k].queenOnly).map(k => [S.cfg.attrs[k].name, f2(b.at[k])]).concat([['飞行', b.at.fly ? '会' : '不会'], ['能量消耗/秒', f2(b.at.upkeep * 60)]])) + io;
  }

  // parameters: every number in the run's config, editable, applied immediately
  const getAt = (obj, path) => path.reduce((o, k) => o[k], obj);
  const setAt = (obj, path, v) => { const last = path[path.length - 1]; getAt(obj, path.slice(0, -1))[last] = v; };
  const label = k => KEY_LABELS[k] || k;
  const inputFor = (path, v) => typeof v === 'number'
    ? `<input type="number" step="any" data-path="${path.join('.')}" value="${v}" aria-label="${esc(path.join('.'))}">`
    : `<span class="lab">${esc(JSON.stringify(v))}</span>`;
  function rowsFor(path, obj) {
    return Object.entries(obj).map(([k, v]) => {
      const p = path.concat(k);
      if (Array.isArray(v) && v.every(x => typeof x !== 'object')) return `<div class="prow"><label>${esc(label(k))}<small>${k}</small></label><span class="multi">${v.map((x, i) => inputFor(p.concat(i), x)).join('')}</span></div>`;
      if (v && typeof v === 'object') return `<div class="pgroup"><div class="pgtitle">${esc(v.name || label(k))} <small>${k}</small></div>${rowsFor(p, v)}</div>`;
      return `<div class="prow"><label>${esc(label(k))}<small>${k}</small></label>${inputFor(p, v)}</div>`;
    }).join('');
  }
  function buildParams() {
    $('pane-params').innerHTML = `<div class="pbtns"><button id="p-reset">恢复默认</button><button id="p-copy">复制参数 JSON</button></div><p class="note" id="p-msg">改的是这一局的参数，立刻生效。地图、食物点、巨兽数量要到下一层才会用上。</p>`
      + Object.entries(SECTION_LABELS).map(([sec, title]) => `<details><summary>${esc(title)} <small>${sec}</small></summary>${rowsFor([sec], S.cfg[sec])}</details>`).join('');
    $('pane-params').querySelectorAll('input[data-path]').forEach(inp => inp.addEventListener('change', () => {
      const path = inp.dataset.path.split('.').map(k => (/^\d+$/.test(k) ? +k : k)), v = parseFloat(inp.value);
      if (!Number.isFinite(v)) { inp.value = getAt(S.cfg, path); return; }
      setAt(S.cfg, path, v); inp.classList.add('changed');
    }));
    $('p-reset').onclick = () => { const d = cloneCfg(DEFAULTS); for (const k in d) S.cfg[k] = d[k]; buildParams(); $('p-msg').textContent = '已恢复默认参数（本局已选的强化也一并清掉了）。'; };
    $('p-copy').onclick = () => { navigator.clipboard.writeText(JSON.stringify(S.cfg, null, 2)).then(() => { $('p-msg').textContent = '已复制到剪贴板。'; }, () => { $('p-msg').textContent = '浏览器不允许复制。'; }); };
  }

  function setOpen(open) {
    D.open = open; document.body.classList.toggle('dbg', open);
    $('dbg-toggle').setAttribute('aria-pressed', open);
    if (open && D.tab === 'params') buildParams();
    if (!open) R.pick = null;
  }
  $('dbg-toggle').onclick = () => setOpen(!D.open);
  window.addEventListener('keydown', e => { if (e.key === '`' && e.target.tagName !== 'INPUT') setOpen(!D.open); });
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
    D.tab = b.dataset.tab;
    document.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-selected', x === b));
    document.querySelectorAll('.dbg-pane').forEach(p => (p.hidden = p.id !== 'pane-' + D.tab));
    if (D.tab === 'params') buildParams();
  });
  D.setOpen = setOpen;
  D.setTab = t => document.querySelector(`[data-tab="${t}"]`).click();
  D.refresh = frame => {
    if (!D.open || frame % DEBUG.refreshEvery) return;
    if (D.tab === 'live') $('pane-live').innerHTML = liveHtml();
    if (D.tab === 'bug') $('pane-bug').innerHTML = bugHtml(); else R.pick = null;
  };
  return D;
}
