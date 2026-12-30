'use strict';
/* 画面遷移・鑑定・蔵（保存） */
const screen = document.getElementById('screen');
const hud = document.getElementById('hud');
const stepsEl = document.getElementById('steps');
const KURA_KEY = 'kaji.kura.v1';

let state = null;
let scope = null;
let current = 'title';         // title | howto | intro | play | result | kura

/* ---------- アプリ（Android）の機能。Web 版では何もしない ---------- */
const NATIVE = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
const NOOP_ADS = { available: false, canReward: false, privacyOptionsRequired: false, initDone: Promise.resolve(),
  setBanner() {}, async showInterstitial() {}, async showRewarded() { return 'unavailable'; }, showPrivacyOptions() {} };
const ads = () => window.Ads || NOOP_ADS;
/* 全画面広告を出してから（閉じられてから）次へ進む。
   広告がコンテンツより多くならないよう（AdMob のポリシー）、出すのは 1 振り打ち終えた後（鑑定の画面から次へ進むとき）だけ。
   さらに前に出してから 3 分たつまでは出さない */
const INTER_GAP = 3 * 60 * 1000;
let lastInter = 0;
async function withAd(next) {
  if (Date.now() - lastInter >= INTER_GAP) {
    lastInter = Date.now();
    await ads().showInterstitial(1500);
  }
  next();
}

function clearScreen() {
  window.KatanaCtl = null;
  closePause();
  if (scope) { scope.dispose(); scope = null; }
  Sound.stopLoops();
  screen.innerHTML = '';
  window.scrollTo(0, 0);
}

function loadKura() {
  try { return JSON.parse(localStorage.getItem(KURA_KEY)) || []; } catch (e) { return []; }
}
function saveKura(list) {
  try { localStorage.setItem(KURA_KEY, JSON.stringify(list)); return true; } catch (e) { return false; }
}

function renderHud(active) {
  hud.hidden = active < 0;
  stepsEl.innerHTML = '';
  VIEW_SECTIONS.forEach((s, i) => {
    const li = el('li', i < active ? 'done' : i === active ? 'now' : '', `<span>${s.no}</span><em>${s.title}</em>`);
    stepsEl.append(li);
  });
}

/* ---------------- タイトル ---------------- */
function showTitle() {
  clearScreen();
  current = 'title';
  ads().setBanner(false);
  Music.setMood('calm');
  renderHud(-1);
  scope = makeScope();
  const wrap = el('section', 'title-screen');
  const [c, g] = makeCanvas(900, 230, 'title-canvas');
  wrap.innerHTML = `
    <p class="kicker">${L('日本刀づくり', 'THE ART OF THE JAPANESE SWORD')}</p>
    <h1 class="logo"><span>刀</span><span>鍛</span><span>冶</span></h1>
    ${EN ? `<p class="logo-en">${L('', 'KATANA SWORDSMITH')}</p>` : ''}
    <p class="lead">${L('叩いて、叩いて、叩いて——ジュワッ。<br>師匠の小槌に合わせて大鎚を振るい、世界に一振りの日本刀を打て。', 'Strike, strike, strike — hiss.<br>Swing the big hammer to your master’s rhythm and forge a one-of-a-kind katana.')}</p>`;
  wrap.append(c);
  const menu = el('div', 'menu');
  menu.append(
    btn(L('鍛刀を始める', 'Start Forging'), 'primary big', () => newGame()),
    btn(L('蔵を見る（{n}）', 'Collection ({n})', { n: loadKura().length }), '', () => showKura()),
    btn(L('遊び方', 'How to Play'), '', () => showHowto())
  );
  wrap.append(menu);
  // 版・プライバシーポリシー・広告の設定（同意が必要な地域だけ）
  const foot = el('div', 'app-foot');
  if (NATIVE) foot.append(el('span', '', window.APP_VERSION || ''));
  const pp = el('a', '', L('プライバシーポリシー', 'Privacy Policy'));
  pp.href = L('https://techgym.jp/privacy-policy/', 'https://techgym.jp/privacy-policy-en/');
  pp.target = '_blank'; pp.rel = 'noopener';
  foot.append(pp);
  ads().initDone.then(() => {
    if (!ads().privacyOptionsRequired || !foot.isConnected) return;
    const b = el('button', '', L('広告の設定', 'Ad settings'));
    b.type = 'button';
    b.addEventListener('click', () => ads().showPrivacyOptions());
    foot.append(b);
  });
  if (!NATIVE) wrap.append(playLink()); // @web-only
  wrap.append(foot);
  screen.append(wrap);
  // 刀身に光が流れる演出
  const hamon = Array.from({ length: HAMON_N }, (_, i) => HAMON_PRESETS['互の目'](i / (HAMON_N - 1)));
  let t = 0;
  scope.loop(dt => {
    t += dt;
    g.clearRect(0, 0, 900, 230);
    Sword.draw(g, { x: 190, y: 120, length: 660, width: 62, sori: 18, hamon, polish: 0.95, folds: 14, seed: 3, bg: '#0d0a08' });
    // 流れる光
    const x = ((t * 0.35) % 1.6 - 0.3) * 900;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const gr = g.createLinearGradient(x - 80, 0, x + 80, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.22)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    const G = Sword.geom({ x: 190, y: 120, length: 660, width: 62, sori: 18 });
    const p = new Path2D();
    for (let i = 0; i <= 100; i++) { const q = G.P(Sword.HABAKI + i / 100 * (1 - Sword.HABAKI), 1); i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]); }
    for (let i = 100; i >= 0; i--) { const q = G.P(Sword.HABAKI + i / 100 * (1 - Sword.HABAKI), 0); p.lineTo(q[0], q[1]); }
    g.fill(p);
    g.restore();
  });
}

/* Web 版だけ：Google Play のアプリ版へのリンク（アプリ用のビルドでは行ごと取り除く） */
function playLink() { // @web-only
  const a = el('a', 'play-link', L('Android アプリ版（Google Play）', 'Android app (Google Play)')); // @web-only
  a.href = 'https://play.google.com/store/apps/details?id=jp.techgym.kaji'; a.target = '_blank'; a.rel = 'noopener'; // @web-only
  return a; // @web-only
} // @web-only

/* ---------------- 遊び方 ---------------- */
function showHowto() {
  clearScreen();
  current = 'howto';
  ads().setBanner(false);
  Music.setMood('calm');
  const wrap = el('section', 'page howto-page');
  wrap.append(el('h2', '', L('遊び方', 'How to Play')));
  wrap.append(el('p', 'howto-lead', L('操作は<strong>叩くだけ</strong>。師匠が1小節リズムを叩いて聴かせたら、次の1小節で<strong>同じリズムを返す</strong>。譜面はないので、耳で聴いて画面のどこかを叩く。',
    'The only control is <strong>striking</strong>. The master taps a rhythm for one bar; <strong>echo the same rhythm</strong> in the next. There are no notes — listen, then tap anywhere.')));
  const list = el('ol', 'howto');
  VIEW_SECTIONS.forEach(s => list.append(el('li', '', `<h3><span class="no">${s.no}</span>${s.title}</h3><p>${s.how}</p>`)));
  wrap.append(list);
  const hm = el('div', 'menu');
  hm.append(btn(L('鍛刀を始める', 'Start Forging'), 'primary big', () => newGame()), btn(L('戻る', 'Back'), 'big', () => showTitle()));
  wrap.append(hm);
  if (!NATIVE) wrap.append(playLink()); // @web-only
  screen.append(wrap);
}

/* ---------------- ゲーム進行 ---------------- */
function newGame() {
  Sound.init();
  let smith = '';
  try { smith = localStorage.getItem('kaji.smith') || ''; } catch (e) { /* 無視 */ }
  state = {
    scores: {}, comments: {}, seed: Math.floor(Math.random() * 1e9),
    name: SWORD_NAMES[Math.floor(Math.random() * SWORD_NAMES.length)], smith, date: reiwaDate()
  };
  runStage(0);
}

const STAGE_MOOD = { katana: 'forge' };
function runStage(i) {
  clearScreen();
  current = 'intro';
  ads().setBanner(false);
  Music.setMood(STAGE_MOOD[STAGES[i].id] || 'calm');
  renderHud(0);
  const s = STAGES[i];
  const card = el('section', 'intro');
  card.innerHTML = `
    <p class="stage-no">${L('作刀', 'FORGING')}</p>
    <h2>${s.title}</h2>
    <p class="yomi">${s.yomi}</p>
    <p class="body">${s.intro}</p>`;
  const go = btn(L('始める', 'Begin'), 'primary big', () => prepareAndStart());
  /* 音とテクスチャの準備を済ませてから始める */
  async function prepareAndStart() {
    if (go.disabled) return;
    go.disabled = true;
    go.textContent = L('準備中…', 'Preparing…');
    const t = performance.now();
    await Sound.prepare();
    if (Music.enabled) Music.start();
    HeatTex.warm();
    await new Promise(r => setTimeout(r, Math.max(0, 500 - (performance.now() - t))));
    start();
  }
  card.append(go);
  screen.append(card);
  go.focus();

  function start() {
    clearScreen();
    current = 'play';
    ads().setBanner(false);
    renderHud(0);
    const root = el('section', 'stage');
    screen.append(root);
    scope = makeScope();
    let called = false;
    s.run({
      root, scope, state,
      section: k => renderHud(k),
      finish(score, comment) {
        if (called) return;
        called = true;
        if (score != null) state.scores[s.id] = score;
        state.comments[s.id] = comment;
        scope.dispose(); scope = null;
        Sound.stopLoops();
        if (i === STAGES.length - 1 && score == null) showAppraisal();
        else showStageResult(i, score, comment);
      }
    });
  }
}

function grade(score) {
  if (score >= 90) return [L('秀', 'S'), 'g-s'];
  if (score >= 75) return [L('優', 'A'), 'g-a'];
  if (score >= 55) return [L('良', 'B'), 'g-b'];
  if (score >= 35) return [L('可', 'C'), 'g-c'];
  return [L('拙', 'D'), 'g-d'];
}

function showStageResult(i, score, comment) {
  const s = STAGES[i];
  const overlay = el('div', 'overlay');
  const box = el('div', 'result-card');
  const [gr, cls] = score == null ? ['', ''] : grade(score);
  box.innerHTML = `
    <p class="stage-no">${L('第{no}の工程　{t}', 'STEP {i} · {t}', { no: s.no, i: i + 1, t: s.title })}</p>
    ${score == null ? `<p class="big-mark">${L('了', '✓')}</p>` : `<p class="big-mark ${cls}">${gr}</p><p class="score">${score}<small> / 100</small></p>`}
    <p class="comment">${comment || ''}</p>`;
  const last = i === STAGES.length - 1;
  const next = btn(last ? L('鑑定へ', 'Appraisal') : L('次の工程へ', 'Next Step'), 'primary', () => {
    overlay.remove();
    if (last) showAppraisal(); else runStage(i + 1);
  });
  box.append(next);
  overlay.append(box);
  screen.append(overlay);
  if (score != null && score >= 75) Sound.chime();
  setTimeout(() => next.focus(), 50);
}

/* ---------------- 鑑定 ---------------- */
const RANKS = [
  [92, '最上大業物', L('さいじょうおおわざもの', 'Supreme masterpiece'), L('天下に二つとない名刀。後世まで国の宝として伝えられよう。', 'A blade without equal under heaven, destined to be a national treasure.')],
  [82, '大業物', L('おおわざもの', 'Masterwork'), L('名工の手になる一振り。武士が家宝として伝える名刀である。', 'The work of a master — a sword a samurai family would pass down for generations.')],
  [70, '良業物', L('よきわざもの', 'Excellent'), L('切れ味・姿ともに優れた良刀。', 'A fine sword, excellent in both cutting and form.')],
  [58, '業物', L('わざもの', 'Good'), L('実用に足る、確かな出来の刀。', 'A solid, battle-worthy blade.')],
  [40, '数打物', L('かずうちもの', 'Mass-produced'), L('並の出来。まだまだ修業が必要だ。', 'Ordinary work. Much training remains.')],
  [0, '鈍刀', L('なまくら', 'Dull blade'), L('これでは大根も切れぬ…。師匠に叱られる出来だ。', 'This could not even cut a radish… Your master will not be pleased.')]
];

function computeResult(st) {
  const sc = st.scores;
  const kw = sc.kawa ?? 50, sh = sc.shin ?? 50, k = sc.tsukuri ?? 50, n = sc.nobashi ?? 50, q = sc.quench ?? 50;
  let sharp = 0.4 * kw + 0.15 * k + 0.45 * q;
  let tough = 0.25 * kw + 0.35 * sh + 0.3 * k + 0.1 * n;
  let beauty = 0.3 * kw + 0.35 * n + 0.35 * q;
  if (st.crack) { tough *= 0.35; sharp *= 0.7; beauty *= 0.75; }
  const total = r3((sharp + tough + beauty) / 3);
  let rank = RANKS.find(r => total >= r[0]);
  if (st.crack && rank[0] > 40) rank = RANKS[4];
  return { sharp: r3(sharp), tough: r3(tough), beauty: r3(beauty), total, rank };
}

/* 鑑定士の言葉（日本語以外は、英語の文を鍵に各言語の訳を引く） */
const BEST_EN = {
  kawa: 'The skin-steel forging is especially fine.', shin: 'The core steel is especially fine.', tsukuri: 'The lamination is especially fine.',
  nobashi: 'The drawing out is especially fine.', quench: 'The quench is especially fine.'
};
const WORST_EN = {
  kawa: 'The skin-steel forging leaves room for improvement.', shin: 'The core steel leaves room for improvement.', tsukuri: 'The lamination leaves room for improvement.',
  nobashi: 'The drawing out leaves room for improvement.', quench: 'The quench leaves room for improvement.'
};
function appraiserWords(st, r) {
  const sc = st.scores;
  const names = EN ? { kawa: 'skin-steel forging', shin: 'core steel', tsukuri: 'lamination', nobashi: 'drawing out', quench: 'quench' } : { kawa: '皮鉄の鍛錬', shin: '心鉄', tsukuri: '造り込み', nobashi: '打ち延ばし', quench: '焼入れ' };
  const ent = Object.entries(sc).filter(([k]) => names[k]);
  ent.sort((a, b) => b[1] - a[1]);
  const best = ent[0], worst = ent[ent.length - 1];
  const parts = [];
  const mk = st.marks || {};
  const nK = (mk.kinsuji || []).length, nF = (mk.flaws || []).length;
  if (EN) {
    const sp = s => s + (/^zh/.test(LANG) ? '' : ' ');
    if (nK) parts.push(sp(tr('Golden lines (kinsuji) flash within the hamon — proof you breathed as one with your master.')));
    if (nF) parts.push(sp(fmt(tr(nF > 1 ? '{n} forging flaws remain where beats were missed.' : '1 forging flaw remains where a beat was missed.'), { n: nF })));
    if (st.crack) parts.push(sp(tr('Sadly, a quench crack runs through the edge — it could never be used in battle.')));
    parts.push(sp(tr(BEST_EN[best[0]])));
    if (worst[1] < 70) parts.push(sp(tr(WORST_EN[worst[0]])));
    if (st.method === 'maru') parts.push(sp(tr('Being maru-gitae, it naturally lacks resilience.')));
    const tight = (st.purity ?? 0.8) >= 0.85, vivid = (st.hamonStrength ?? 1) > 0.7;
    parts.push(fmt(tr(tight ? 'The {grain} is tight and refined.' : 'The {grain} is somewhat coarse.'), { grain: term(st.grainName || '板目肌') }) + (/^zh/.test(LANG) ? '' : ' '));
    parts.push(st.hamonName === '自作'
      ? tr(vivid ? 'Your own hamon is bright and vivid.' : 'Your own hamon is faint.')
      : fmt(tr(vivid ? 'The {hamon} hamon is bright and vivid.' : 'The {hamon} hamon is faint.'), { hamon: term(st.hamonName) }));
    return parts.join('');
  }
  if (nK) parts.push(`刃中に金筋が${nK > 1 ? nK + '筋' : ''}光る。師匠と呼吸が合った証である。`);
  if (nF) parts.push(`拍子を逃した所に鍛え傷が${nF}箇所残る。`);
  if (st.crack) parts.push('惜しむらくは刃に焼割れがある。これでは実戦には使えぬ。');
  parts.push(`${names[best[0]]}が特に見事である。`);
  if (worst[1] < 70) parts.push(`${names[worst[0]]}にはまだ工夫の余地があろう。`);
  const hn = st.hamonName === '自作' ? '独自の刃文' : `${st.hamonName}の刃文`;
  if (st.method === 'maru') parts.push('丸鍛えゆえ、粘りに欠けるのは致し方なし。');
  parts.push(`地鉄は${(st.purity ?? 0.8) >= 0.85 ? 'よく詰んだ' : 'やや肌立った'}${st.grainName || '板目肌'}、${hn}が${(st.hamonStrength ?? 1) > 0.7 ? '冴えている' : '淡く沈んでいる'}。`);
  return parts.join('');
}

function swordOptions(rec, x, y, length, width) {
  return {
    x, y, length, width,
    sori: (rec.sori ?? 16) * length / 760,
    hamon: rec.hamon,
    hamonStrength: rec.hamonStrength ?? 1,
    polish: clamp((rec.polish ?? 60) / 100, 0.15, 1),
    folds: rec.jiFolds ?? rec.folds ?? 12,
    grain: rec.grain,
    marks: rec.marks,
    crack: rec.crack,
    scratches: rec.scratches || 0,
    seed: rec.seed || 1
  };
}

/* 叩いた出来が残した働き：見どころの拡大図と一覧 */
function markPanel(rec) {
  const m = rec.marks;
  const box = el('div', 'marks');
  const best = m.prof.indexOf(Math.max(...m.prof));
  const focus = (m.kinsuji && m.kinsuji.length) ? m.kinsuji[0] : (m.chikei && m.chikei.length) ? m.chikei[0] : (best + 0.5) / m.prof.length;
  const [c, g] = makeCanvas(1000, 230, 'closeup-canvas');
  const LEN = 2600, t = focus * Sword.TK;
  const opt = { ...swordOptions(rec, 0, 0, LEN, 160), nakago: false, habaki: false, bg: '#120e0b', shadow: false };
  opt.x = 500 - t * LEN;
  const G = Sword.geom(opt);
  const mid = G.P(t, 0.5);
  opt.y = 115 - (mid[1] - opt.y);
  Sword.draw(g, opt);
  box.append(el('p', 'marks-label', L('見どころ（拡大）', 'Highlight (close-up)')), c);
  const nCrisp = m.prof.filter(q => q >= 0.85).length, nDull = m.prof.filter(q => q < 0.6).length;
  const chips = [
    [(m.kinsuji || []).length, L('金筋', 'Kinsuji'), L('会心の連続が、刃中に光る線になった', 'A run of perfect strikes became a shining line in the hamon')],
    [(m.chikei || []).length, L('地景', 'Chikei'), L('会心の多い所に、地鉄の光る筋が現れた', 'Shining streaks in the steel where perfect strikes gathered')],
    [nCrisp, L('冴えた刃文', 'Vivid hamon'), L('会心の多い所は、刃文が高く華やかに冴えた', 'Where you struck true, the hamon rose bright and lively')],
    [nDull, L('眠い刃文', 'Dull hamon'), L('拍子がずれた所は、刃文が低くぼんやりした', 'Where the beat slipped, the hamon lies low and hazy')],
    [(m.flaws || []).length, L('鍛え傷', 'Flaws'), L('見逃した所に、小さな傷が残った', 'Small flaws remain where beats were missed')]
  ];
  const list = el('ul', 'marks-list');
  chips.forEach(([n, name, desc], i) => {
    if (!n) return;
    list.append(el('li', i >= 3 ? 'bad' : 'good', `<b>${name}</b><span>${i === 2 || i === 3 ? L('{n}区画', '{n} sections', { n }) : `×${n}`}</span><small>${desc}</small>`));
  });
  box.append(el('p', 'marks-lead', L('あなたの拍子は、刀の模様として残った。', 'Your rhythm lives on in the patterns of the blade.')), list);
  return box;
}

function showAppraisal() {
  clearScreen();
  current = 'result';
  ads().setBanner(true);
  Music.setMood('finale');
  renderHud(VIEW_SECTIONS.length);
  const r = computeResult(state);
  const rec = {
    id: Date.now(),
    name: state.name, smith: state.smith, date: state.date,
    rank: r.rank[1], rankYomi: r.rank[2], total: r.total,
    sharp: r.sharp, tough: r.tough, beauty: r.beauty,
    hamon: state.hamon, hamonName: state.hamonName, hamonStrength: state.hamonStrength,
    folds: state.folds, jiFolds: state.jiFolds, marks: state.marks, grain: state.grain, grainName: state.grainName, method: state.methodName, crack: !!state.crack, polish: state.polish, scratches: state.scratches,
    sori: state.sori, seed: state.seed, quenchT: state.quenchT, carbon: state.carbon, redo: state.redo || 0,
    scores: state.scores
  };
  const list = loadKura();
  list.unshift(rec);
  const saved = saveKura(list.slice(0, 60));

  const wrap = el('section', 'appraisal');
  const head = el('div', 'appraisal-head');
  const renderHead = () => {
    head.innerHTML = EN
      ? `<p class="kicker">${tr('CERTIFICATE OF APPRAISAL')}</p><h2 class="sword-name">${fmt(tr('“{n}”'), { n: term(rec.name) })}</h2>
      <p class="mei">${rec.smith ? fmt(tr('Signed: made by {s}'), { s: rec.smith }) : tr('Signed: unsigned (mumei)')}</p>`
      : `<p class="kicker">鑑定書</p><h2 class="sword-name">号「${rec.name}」</h2>
      <p class="mei">銘　${rec.smith ? rec.smith + '作' : '無銘'}　${rec.smith ? '／ ' + rec.date : ''}</p>`;
  };
  renderHead();
  wrap.append(head);
  const [c, g] = makeCanvas(1000, 250, 'sword-canvas');
  wrap.append(c);
  const swordOpt = swordOptions(rec, 250, 140, 700, 64);
  let shine = 0;
  scope = makeScope();
  scope.loop(dt => {
    shine += dt;
    g.clearRect(0, 0, 1000, 250);
    Sword.draw(g, { ...swordOpt, bg: '#120e0b' });
  });

  if (rec.marks) wrap.append(markPanel(rec));
  const body = el('div', 'appraisal-body');
  const seal = el('div', 'rank-seal', `<span class="rank">${term(r.rank[1])}</span><span class="yomi">${r.rank[2]}</span><span class="total">${L('総合', 'Total')} ${pts(r.total)}</span>`);
  const stats = el('div', 'stats');
  const bar = (label, v) => `<div class="statbar"><span>${label}</span><i><b style="width:${v}%"></b></i><em>${pts(v)}</em></div>`;
  stats.innerHTML = bar(L('切れ味', 'Sharpness'), r.sharp) + bar(L('強靭さ', 'Toughness'), r.tough) + bar(L('美しさ', 'Beauty'), r.beauty);
  const detail = el('dl', 'detail');
  const [PO, PC] = EN ? [' (', ')'] : ['（', '）'];
  const sc = state.scores;
  detail.innerHTML = `
    <dt>${L('皮鉄', 'Skin')}</dt><dd>${pts(sc.kawa)}${PO}${L('{n}回', '{n}×', { n: state.folds })}${PC}</dd>
    <dt>${L('心鉄', 'Core')}</dt><dd>${pts(sc.shin)}</dd>
    <dt>${L('造り込み', 'Lamination')}</dt><dd>${pts(sc.tsukuri)}</dd>
    <dt>${L('打ち延ばし', 'Drawing')}</dt><dd>${pts(sc.nobashi)}</dd>
    <dt>${L('焼入れ', 'Quench')}</dt><dd>${pts(sc.quench)}${PO}${L('約', '~')}${state.quenchT}℃${PC}</dd>
    <dt>${L('刃文', 'Hamon')}</dt><dd>${term(state.hamonName)}</dd>${state.redo ? `<dt>${L('焼き直し', 'Re-quench')}</dt><dd>${L('{n}回', '{n}×', { n: state.redo })}</dd>` : ''}`;
  stats.append(detail);
  body.append(seal, stats);
  wrap.append(body);
  wrap.append(el('p', 'verdict', `<strong>${L('鑑定士いわく：', 'The appraiser says: ')}</strong>${r.rank[3]}${EN && !/^zh/.test(LANG) ? ' ' : ''}${appraiserWords(state, r)}`));
  if (!saved) wrap.append(el('p', 'note', L('※ ブラウザの設定により、蔵への保存ができませんでした。', '* Your browser settings prevented saving to the collection.')));
  else wrap.append(el('p', 'note', L('この刀は蔵に納められた。', 'This sword has been added to your collection.')));
  // 銘と号（任意）
  const naming = el('div', 'naming');
  naming.innerHTML = `
    <label>${L('号（刀の名）', 'Sword name')}<input id="nm-name" maxlength="${EN ? 20 : 10}" value=""></label>
    <label>${L('刀工名（銘）', 'Your name')}<input id="nm-smith" maxlength="${EN ? 16 : 8}" placeholder="${L('空欄は無銘', 'blank = unsigned')}" value=""></label>`;
  const nmName = naming.querySelector('#nm-name'), nmSmith = naming.querySelector('#nm-smith');
  nmName.value = term(rec.name); nmSmith.value = rec.smith || '';
  let shareBox = Share.buttons(rec, swordOpt);
  const applyName = () => {
    const v = nmName.value.trim();
    if (v && v !== term(rec.name)) rec.name = v;
    rec.smith = nmSmith.value.trim();
    try { localStorage.setItem('kaji.smith', rec.smith); } catch (e) { /* 無視 */ }
    const l = loadKura(); const ix = l.findIndex(x => x.id === rec.id);
    if (ix >= 0) { l[ix].name = rec.name; l[ix].smith = rec.smith; saveKura(l); }
    renderHead();
    const nb = Share.buttons(rec, swordOpt); shareBox.replaceWith(nb); shareBox = nb;
  };
  nmName.addEventListener('change', applyName);
  nmSmith.addEventListener('change', applyName);
  wrap.append(naming);
  wrap.append(shareBox);
  const menu = el('div', 'menu');
  menu.append(btn(L('もう一振り打つ', 'Forge Another'), 'primary', () => withAd(newGame)), btn(L('蔵を見る', 'Collection'), '', () => showKura()), btn(L('タイトルへ', 'Title'), '', () => withAd(showTitle)));
  wrap.append(menu);
  screen.append(wrap);
  Sound.gong();
}

/* ---------------- 蔵 ---------------- */
function showKura() {
  clearScreen();
  current = 'kura';
  ads().setBanner(false);
  Music.setMood('calm');
  renderHud(-1);
  const wrap = el('section', 'page');
  wrap.append(el('h2', '', L('蔵', 'Collection')));
  const list = loadKura();
  if (!list.length) wrap.append(el('p', 'note', L('まだ一振りも納められていない。', 'No swords yet.')));
  const grid = el('div', 'kura');
  list.forEach((rec, idx) => {
    const item = el('article', 'kura-item');
    const [c, g] = makeCanvas(640, 120, 'kura-canvas');
    Sword.draw(g, { ...swordOptions(rec, 160, 66, 450, 36), bg: '#17120e' });
    item.append(c);
    item.append(el('div', 'kura-info', `
      <h3>${L('「{n}」', '“{n}”', { n: term(rec.name) })}<small>${rec.smith ? L('{s}作', 'by {s}', { s: rec.smith }) : L('無銘', 'unsigned')}</small></h3>
      <p><span class="rank-tag">${term(rec.rank)}</span> ${L('総合', 'Total')} ${pts(rec.total)}　${L('切れ味 {a}・強靭さ {b}・美しさ {c}', 'Sharp {a} · Tough {b} · Beauty {c}', { a: pts(rec.sharp), b: pts(rec.tough), c: pts(rec.beauty) })}</p>
      <p class="small">${EN
        ? [rec.method ? term(rec.method) : '', rec.hamonName ? fmt(tr('{h} hamon'), { h: term(rec.hamonName) }) : '', fmt(tr('{n} folds'), { n: rec.folds }), rec.crack ? `<span class="bad">${tr('quench crack')}</span>` : ''].filter(Boolean).join(' · ')
        : `${rec.date || ''}　${rec.method ? rec.method + '・' : ''}${rec.hamonName || ''}の刃文・${rec.folds}回鍛錬${rec.crack ? '・<span class="bad">焼割れ</span>' : ''}`}</p>`));
    const del = btn(L('手放す', 'Remove'), 'small ghost', () => {
      if (!confirm(L('「{n}」を蔵から手放しますか？', 'Remove “{n}” from your collection?', { n: term(rec.name) }))) return;
      const l = loadKura(); l.splice(idx, 1); saveKura(l); showKura();
    });
    item.append(del);
    grid.append(item);
  });
  wrap.append(grid);
  wrap.append(btn(L('戻る', 'Back'), '', () => showTitle()));
  screen.append(wrap);
}

/* ---------------- 起動 ---------------- */
document.getElementById('sound').addEventListener('click', e => {
  Sound.init();
  const on = Sound.toggle();
  e.currentTarget.textContent = on ? L('音：入', 'SFX: On') : L('音：切', 'SFX: Off');
});
document.getElementById('home').addEventListener('click', () => {
  if (current === 'play' && window.KatanaCtl && window.KatanaCtl.active) { pauseGame(); return; }
  if (current === 'play' && !confirm(L('作刀を中断してタイトルに戻りますか？', 'Abandon this sword and return to the title?'))) return;
  state = null;
  showTitle();
});

/* ---------- 一時停止 ---------- */
let pauseEl = null;
function closePause() { if (pauseEl) { pauseEl.remove(); pauseEl = null; } }
function pauseGame() {
  const k = window.KatanaCtl;
  if (!k || pauseEl || !(k.paused || k.pause())) return;
  pauseEl = el('div', 'overlay');
  const card = el('div', 'result-card pause-card');
  card.append(el('h2', '', L('一時停止', 'Paused')));
  const m = el('div', 'menu');
  m.append(
    btn(L('再開', 'Resume'), 'primary big', () => {
      closePause();
      if (window.KatanaCtl) window.KatanaCtl.resume();
    }),
    btn(L('タイトルへ', 'Title'), '', () => { state = null; showTitle(); })
  );
  card.append(m);
  pauseEl.append(card);
  document.body.append(pauseEl);
}
// 別のアプリやタブに切り替えたら、作刀中は自動で一時停止する
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (current === 'play' && window.KatanaCtl && window.KatanaCtl.active) pauseGame();
    Sound.suspend();
  } else if (!pauseEl) Sound.resume();
});
// Android の戻るボタン：作刀中は一時停止（一時停止中なら再開と同じ）、タイトルではアプリを終了、ほかの画面はタイトルへ
if (NATIVE && Capacitor.Plugins && Capacitor.Plugins.App) {
  Capacitor.Plugins.App.addListener('backButton', () => {
    if (pauseEl) { pauseEl.querySelector('.btn.primary').click(); return; }
    if (current === 'play' && window.KatanaCtl && window.KatanaCtl.active) { pauseGame(); return; }
    if (current === 'title') { Capacitor.Plugins.App.exitApp(); return; }
    if (current === 'result') withAd(showTitle);
    else { state = null; showTitle(); }
  });
}
document.getElementById('sound').textContent = L('音：入', 'SFX: On');
document.getElementById('home').textContent = L('刀鍛冶', 'Katana Swordsmith');
/* 言語の切り替え（15言語） */
const langSel = document.getElementById('lang');
LANGS.forEach(([code, name]) => { const o = document.createElement('option'); o.value = code; o.textContent = name; langSel.append(o); });
langSel.value = LANG;
langSel.setAttribute('aria-label', 'Language');
langSel.addEventListener('change', () => {
  if (state && !confirm(L('言語を切り替えると作刀は中断されます。よろしいですか？', 'Switching language will abandon the current sword. Continue?'))) { langSel.value = LANG; return; }
  setLang(langSel.value);
});
const bgmBtn = document.getElementById('bgm');
bgmBtn.textContent = Music.enabled ? L('BGM：入', 'BGM: On') : L('BGM：切', 'BGM: Off');
bgmBtn.addEventListener('click', () => {
  Sound.init();
  bgmBtn.textContent = Music.toggle() ? L('BGM：入', 'BGM: On') : L('BGM：切', 'BGM: Off');
});
/* ブラウザの自動再生制限のため、操作のたびに音の再開を試みる。
   スマホでは「指を離した瞬間」やクリックでないと再生が許可されないことがある */
const unlockAudio = () => {
  Sound.init();
  if (Music.enabled) Music.start();
  if (Sound.ctx && Sound.ctx.state === 'running') {
    ['pointerup', 'touchend', 'click', 'keydown'].forEach(ev => window.removeEventListener(ev, unlockAudio, true));
  }
};
['pointerup', 'touchend', 'click', 'keydown'].forEach(ev => window.addEventListener(ev, unlockAudio, true));

/* 背景の火の粉 */
(function embers() {
  const c = document.getElementById('embers');
  const g = c.getContext('2d');
  let w, h;
  const ps = [];
  const resize = () => { w = c.width = innerWidth; h = c.height = innerHeight; };
  resize();
  addEventListener('resize', resize);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  let last = performance.now();
  function f(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (ps.length < 40 && Math.random() < 0.3) ps.push({ x: Math.random() * w, y: h + 10, vy: rand(20, 60), vx: rand(-10, 10), life: rand(4, 9), age: 0, s: rand(0.8, 2.2) });
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.age += dt; p.y -= p.vy * dt; p.x += (p.vx + Math.sin(now / 700 + i) * 12) * dt;
      if (p.age > p.life) { ps.splice(i, 1); continue; }
      const k = Math.sin(p.age / p.life * Math.PI);
      g.fillStyle = rgbStr(heatRGB(1000 + 200 * k), 0.5 * k);
      g.beginPath(); g.arc(p.x, p.y, p.s, 0, TAU); g.fill();
    }
    requestAnimationFrame(f);
  }
  requestAnimationFrame(f);
})();

showTitle();
