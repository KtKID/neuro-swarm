// Full-screen choices between levels: intro, lord reward (fixed unlock + pick 1 of 3), next zone, death, victory.
// Shown whenever the campaign's state calls for one; buttons call the campaign's own actions.
import { $, esc, deathName } from './hud.js';
import { sourcesText, foodName } from './attrtext.js';
import { drawBug2D } from '../render/vis.js';

export function createModals(S, onShown) {
  const box = $('modal'), M = { shown: null, intro: true, info: false };
  const T = () => S.cfg.traits;
  const traitChips = keys => keys.map(k => `<span class="chip" style="border-color:${T()[k].color}">${T()[k].name}</span>`).join('');

  function zoneCard(key) {
    const z = S.cfg.zones[key], K = S.cfg.bossKinds[z.boss], hz = { cold: '寒冷', heat: '高温', ambush: '伏击', crush: '落石' }[z.hazard] || '无';
    const visited = S.camp.visited.includes(key);
    return `<button class="pick zone-${key}" data-zone="${key}"><div class="pt">${esc(z.name)}${visited ? ' <small>去过</small>' : ''}</div>
      <div class="pd">${esc(z.blurb)}</div>
      <div class="pm">全图危险：<b>${hz}</b>${z.wasps ? ` · 黄蜂 ${z.wasps} 只` : ''}</div>
      <div class="pm">领主：<b>${esc(K.name)}</b> · 击败后得「${esc(S.cfg.unlocks[z.boss].name)}」</div>
      <div class="pm">这里吃香：${traitChips(z.favors)}</div></button>`;
  }

  function stats() {
    const r = S.runStats, mins = ((Date.now() - r.startedAt) / 60000).toFixed(1);
    return `<div class="stats"><div><b>${S.camp.layer + 1}</b><span>到达层数</span></div><div><b>${r.lords}</b><span>击败领主</span></div><div><b>${S.maxGen}</b><span>本层代数</span></div><div><b>${mins}</b><span>分钟</span></div></div>`;
  }

  function carryPreview() {
    const E = S.cfg.elites, el = S.bugs.filter(b => b.elite).length;
    return el >= E.minCarry ? `会带上 <b>${Math.min(el, E.carryMax)}</b> 只精英（现有 ${el} 只），用它们的基因再孵 ${E.newborns} 只。` : `精英不够，会带上功绩最高的 <b>${E.minCarry}</b> 只，再孵 ${E.newborns} 只。`;
  }

  // ---- "how this map works": built from the live config, so the numbers always match the game
  const pct = v => (v * 100).toFixed(0) + '%';
  // every rule names the attribute it reads, and that attribute's trait sources (from attributes.js)
  const AN = k => S.cfg.attrs[k].name;
  const src = k => `（${AN(k)}来自：${sourcesText(S.cfg, k)}）`;
  function hazardText(z) {
    const H = S.cfg.hazards;
    if (z.hazard === 'cold') { const d = H.cold.drain, at = f => (d * (1 - f) ** 2).toFixed(3);
      return ['全图寒冷', `每只虫每帧额外掉 ${d} × (1 − ${AN('cold')})² 的能量：${AN('cold')} 0 时 ${at(0)}，0.4 时 ${at(0.4)}，0.8 时 ${at(0.8)}（正常生存消耗约 0.015）。还会冻死：每帧 ${(H.cold.freeze * 100).toFixed(2)}% × (1 − ${AN('cold')})³。${src('cold')}`]; }
    if (z.hazard === 'heat') return ['全图高温', `每只虫每帧额外掉 ${H.heat.drain} × (1 − ${AN('hot')})² 的能量。${src('hot')}`];
    if (z.hazard === 'ambush') return ['到处有伏击', `每只虫每帧有 ${(H.ambush.rate * 100).toFixed(2)}% × (1 − ${AN('evade')})² 的概率被抓走。${src('evade')}`];
    if (z.hazard === 'crush') return ['到处落石', `每只虫每帧有 ${(H.crush.rate * 100).toFixed(2)}% × (1 − ${AN('armor')})² 的概率被砸死；会飞的再减半。${src('armor')}`];
    return ['没有全图危险', '这里是练级、攒数量的地方。'];
  }
  const T_ = () => S.cfg.traits;
  function infoHtml() {
    const z = S.level.zone, C = S.cfg, K = C.bossKinds[z.boss], T = T_(), gt = K.gate, F = C.food;
    const feats = [hazardText(z)];
    feats.push(['食物', z.food.map(f => { const ts = F.traitScale[f.kind]; return `${foodName(f.kind)} ${F.value[f.kind]} 能量${ts ? `（× ${ts[1]} + ${T[ts[0]].name} × ${ts[2]}）` : ''}${f.where === 'gate' ? `，长在${gt ? gt.ring : '巨兽圈'}里` : F.where[f.kind] === 'water' ? '，长在水里' : ''}`; }).join('；') + '。吃掉的地方要过一阵才长回来，原地不动会饿。']);
    if (z.terrain.length) feats.push(['地形', z.terrain.map(t => t.type === 'water' ? `${t.count} 片水：进水掉能量、可能淹死，按 (1 − ${AN('swim')}) 算` : `${t.count} 片岩浆：进去会烧死，按 (1 − ${AN('hot')}) 算`).join('；') + `。<b>会飞的虫无视地形。</b>`]);
    if (z.wasps) feats.push(['黄蜂', `${z.wasps} 只，专挑会飞的抓；抓中率 × (1 − ${AN('evade')})² × (1 − ${AN('armor')} × ${C.wasps.shellRelief})。贴身的虫会咬它，${C.wasps.hp} 点血。`]);
    const bossTxt = gt
      ? `${K.name}不会动，也不会主动攻击虫子。它周围有一圈${gt.ring}：<b>${AN(gt.attr)} ≥ ${gt.min} 的虫才能${gt.verb}咬它</b>，不够的会被挡在圈外，也不会去追圈里的食物。虫王${gt.verb}会掉血，${AN(gt.attr)}越高掉得越少。${src(gt.attr)}`
      : `${K.name}每隔一会儿蓄力（脚下出现红圈），然后砸死范围内 ${pct(C.bosses.hitFrac)} 的虫${K.saves.length ? `；每只被砸的虫有 ${K.saves.map(([a, m]) => `${AN(a)}${m !== 1 ? ` × ${m}` : ''}`).join(' 或 ')} 的概率扛住` : ''}${K.flierDodge ? `，会飞的还有 ${pct(K.flierDodge)} 躲开` : ''}。`;
    feats.push(['领主 · ' + K.name, bossTxt + ` 每只虫咬多疼看${AN('bite')}${src('bite')}。`]);
    const steps = gt ? [
      `先在${gt.ring}外带着虫群到处吃。环境会淘汰${AN(gt.attr)}低的虫，活下来、分裂多的都是${AN(gt.attr)}高的，平均值会自己往上涨。`,
      `看领主血条下面的「能${gt.verb}」比例，到三成以上再打更划算。`,
      `虫王站在${gt.ring}外面靠近它，够格的虫会自己冲进去围着咬。`,
    ] : [
      `先到处吃东西把虫群养大，环境会把适合这里的特征（${z.favors.map(t => T[t].name).join('、')}）选出来。`,
      '虫王靠近巨兽，一批虫子会围上去咬；看到红圈就把虫王撤出来。',
    ];
    const g = S.gate, now = gt && g
      ? `现在：平均${AN(gt.attr)} <b>${S.avgAt[gt.attr].toFixed(2)}</b>，能${gt.verb}的虫 <b>${pct(g.share)}（${g.able} 只）</b>，满围攻时攻击 <b>${g.dps.toFixed(1)}/秒</b>。`
      : g ? `现在：所有虫都能参战，满围攻时攻击 <b>${g.dps.toFixed(1)}/秒</b>。` : '';
    return `<div class="guide"><h2>${esc(z.name)} · 怎么打</h2>
      <h3>地图特性</h3><dl>${feats.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${b}</dd>`).join('')}</dl>
      <h3>怎么进化</h3><ol>${steps.map(s => `<li>${s}</li>`).join('')}</ol>
      ${now ? `<div class="now">${now}</div>` : ''}
      <p class="lab">每个特征加了哪些属性、加多少：把鼠标移到右侧「特征」和「属性」上。</p>
      <div class="row"><button class="go" data-act="close">知道了</button></div></div>`;
  }

  const views = {
    info: infoHtml,
    intro: () => `<h2>虫群进化 · 爬塔</h2>
      <p>你是金圈里的<b>虫王</b>。用 WASD 或方向键移动，虫群跟着你（手机按住拖动）。</p>
      <p>虫子吃东西就分裂，后代带着变异。哪种身体活得下来、哪种<b>小脑子</b>知道躲开危险，全靠进化筛选——你只负责带路。</p>
      <p>每层有一只<b>领主</b>。打败它拿固定奖励 + 三选一强化，再挑下一层去哪。虫王死了可以从本层重来，也可以从头开始。</p>
      <p class="lab">共 ${S.camp.layerCount()} 层。每张地图左上角的 <b>!</b> 会告诉你这里怎么打。按 \` 打开调试面板。</p>
      <div class="row"><button class="go" data-act="start">开始</button></div>`,
    reward: () => {
      const o = S.camp.offers;
      return `<h2>领主倒下了！</h2><p class="lab">固定奖励</p>
        <div class="unlock"><b>${esc(o.unlock.name)}</b> · ${esc(o.unlock.desc)}</div>
        <p class="lab">再选一个强化</p>
        <div class="picks">${o.upgrades.map(u => `<button class="pick" data-up="${u.id}"><div class="pt">${esc(u.name)}</div><div class="pd">${esc(u.desc)}</div></button>`).join('')}</div>`;
    },
    choose: () => `<h2>选择第 ${S.camp.layer + 2} 层</h2><p>${carryPreview()}</p>
      <canvas id="carry-portrait" width="120" height="80" aria-label="现在的典型个体"></canvas>
      <div class="picks">${S.camp.choices.map(zoneCard).join('')}</div>`,
    dead: () => {
      const top = Object.entries(S.deaths).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${deathName(S.cfg, k)} ${v}`).join(' · ');
      return `<h2>虫王倒下了</h2>${stats()}<p class="lab">这一层虫子的主要死因：${esc(top || '无')}</p>
        <div class="row"><button class="go" data-act="retry">从第 ${S.camp.layer + 1} 层重来</button><button data-act="restart">从头开始</button></div>
        <p class="lab">从本层重来：带着进本层时的那批虫子和已拿到的强化。</p>`;
    },
    victory: () => `<h2>登顶！</h2>${stats()}<p>${S.camp.layerCount()} 层领主全部倒下。你的虫群长成了这样：</p>
      <canvas id="carry-portrait" width="120" height="80"></canvas>
      <div class="row"><button class="go" data-act="endless">继续往上（无尽）</button><button data-act="restart">从头再来</button></div>`,
  };

  function show(kind) {
    M.shown = kind;
    if (!kind) { box.hidden = true; document.body.classList.remove('modal-open'); return; }
    box.querySelector('.inner').innerHTML = views[kind]();
    box.hidden = false; document.body.classList.add('modal-open');
    const c = $('carry-portrait'); if (c) drawBug2D(c.getContext('2d'), S.avg, 60, 40, 22);
    const first = box.querySelector('button'); first && first.focus();
    onShown && onShown(kind);
  }

  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const C = S.camp;
    if (b.dataset.up) C.pickUpgrade(b.dataset.up);
    else if (b.dataset.zone) C.chooseZone(b.dataset.zone);
    else if (b.dataset.act === 'start') M.intro = false;
    else if (b.dataset.act === 'close') M.info = false;
    else if (b.dataset.act === 'retry') C.retryLayer();
    else if (b.dataset.act === 'restart') C.restartRun();
    else if (b.dataset.act === 'endless') C.continueEndless();
    M.update(true);
  });

  // call every frame; returns true while the game should be paused
  M.update = force => {
    const want = M.intro ? 'intro' : ({ reward: 'reward', choose: 'choose', dead: 'dead', victory: 'victory' }[S.camp.state] || (M.info ? 'info' : null));
    if (want !== M.shown || force) show(want);
    return !!want;
  };
  return M;
}
