// Full-screen choices between levels: intro, lord reward (fixed unlock + pick 1 of 3), next zone, death, victory.
// Shown whenever the campaign's state calls for one; buttons call the campaign's own actions.
import { $, esc, deathName } from './hud.js';
import { drawBug2D } from '../render/vis.js';

export function createModals(S, onShown) {
  const box = $('modal'), M = { shown: null, intro: true };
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

  const views = {
    intro: () => `<h2>虫群进化 · 爬塔</h2>
      <p>你是金圈里的<b>虫王</b>。鼠标指哪儿，虫王就往哪儿走，虫群跟着你（手机按住拖动，键盘 WASD）。</p>
      <p>虫子吃东西就分裂，后代带着变异。哪种身体活得下来、哪种<b>小脑子</b>知道躲开危险，全靠进化筛选——你只负责带路。</p>
      <p>每层有一只<b>领主</b>。打败它拿固定奖励 + 三选一强化，再挑下一层去哪。虫王死了可以从本层重来，也可以从头开始。</p>
      <p class="lab">共 ${S.camp.layerCount()} 层。按 \` 打开调试面板。</p>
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
    else if (b.dataset.act === 'retry') C.retryLayer();
    else if (b.dataset.act === 'restart') C.restartRun();
    else if (b.dataset.act === 'endless') C.continueEndless();
    M.update(true);
  });

  // call every frame; returns true while the game should be paused
  M.update = force => {
    const want = M.intro ? 'intro' : ({ reward: 'reward', choose: 'choose', dead: 'dead', victory: 'victory' }[S.camp.state] || null);
    if (want !== M.shown || force) show(want);
    return !!want;
  };
  return M;
}
