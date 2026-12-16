import { ELEMENTS } from './elements.js';
import { FACTS } from './facts.js';

// ---------- 基本データ ----------
const BY_Z = new Map(ELEMENTS.map(e => [e.z, e]));
const isF = e => e.c === 'ランタノイド' || e.c === 'アクチノイド';
const groupOf = e => (isF(e) ? null : e.g);

const CAT_CLASS = {
  'アルカリ金属': 'alkali', 'アルカリ土類金属': 'alkearth', '遷移金属': 'trans', '典型金属': 'post',
  '半金属': 'metalloid', '非金属': 'nonmetal', 'ハロゲン': 'halogen', '貴ガス': 'noble',
  'ランタノイド': 'lan', 'アクチノイド': 'act', '未確定': 'unknown',
};
const catClass = e => 'cat-' + CAT_CLASS[e.c];

// 漢字名の読み（ひらがな入力で検索できるように）
const READING = {
  1: 'すいそ', 5: 'ほうそ', 6: 'たんそ', 7: 'ちっそ', 8: 'さんそ', 9: 'ふっそ', 14: 'けいそ', 16: 'いおう',
  17: 'えんそ', 26: 'てつ', 29: 'どう', 30: 'あえん', 33: 'ひそ', 35: 'しゅうそ', 47: 'ぎん', 53: 'ようそ',
  78: 'はっきん', 79: 'きん', 80: 'すいぎん', 82: 'なまり',
};

// コースごとの出題範囲
const COURSES = {
  jh: {
    label: '中学コース',
    daily: [...range(1, 20), 26, 29, 30, 35, 47, 50, 53, 78, 79, 80, 82],
    hilo: [...range(1, 30), 35, 47, 50, 53, 54, 74, 78, 79, 80, 82, 92],
    props: ['m', 'mp', 'd'],
  },
  hs: {
    label: '高校コース',
    daily: [...range(1, 56), 74, 78, 79, 80, 82, 86, 92],
    hilo: [...range(1, 86), 88, 92].filter(z => BY_Z.get(z).c !== '未確定'),
    props: ['m', 'mp', 'bp', 'd', 'en'],
  },
};
const PROPS = {
  m: { label: '原子量', fmt: e => e.m.toFixed(e.m < 10 ? 3 : 1) },
  mp: { label: '融点', fmt: e => `${e.mp}℃` },
  bp: { label: '沸点', fmt: e => `${e.bp}℃` },
  d: { label: '密度', fmt: e => (e.ph === '気体' ? `${e.d} g/L` : `${e.d} g/cm³`) },
  en: { label: '電気陰性度', fmt: e => `${e.en}` },
};
// 密度は気体だけ g/L なので g/cm³ にそろえて比べる
const propValue = (e, k) => (k === 'd' && e.ph === '気体' ? e.d / 1000 : e[k]);

function range(a, b) { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; }

// ---------- 保存データ ----------
const KEY = 'genso-lab-v1';
const fresh = () => ({
  course: 'jh', xp: 0, streak: 0, bestStreak: 0, lastWinDate: null,
  dailies: {}, collected: {}, hiloBest: 0,
  stats: { played: 0, wins: 0, dist: [0, 0, 0, 0, 0, 0] },
});
let S = load();
// 昨日も今日も正解していなければ連続日数は途切れている
{
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (S.lastWinDate !== todayKey() && S.lastWinDate !== todayKey(y)) S.streak = 0;
}
function load() {
  try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch { return fresh(); }
}
function save() { localStorage.setItem(KEY, JSON.stringify(S)); updateTop(); }

// ---------- 日付と乱数 ----------
const EPOCH = new Date(2026, 11, 16); // 第1回
function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dayNumber(d = new Date()) {
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((a - EPOCH) / 86400000) + 1;
}
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffled(arr, seed) {
  const r = mulberry32(seed); const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// 同じ日・同じコースならだれでも同じ元素になる。プールを1周するまで重複しない
function dailyAnswer(course, n = dayNumber()) {
  const pool = COURSES[course].daily;
  const round = Math.floor((n - 1) / pool.length);
  const order = shuffled(pool, 20261216 + round * 7919 + (course === 'hs' ? 1 : 0));
  return order[((n - 1) % pool.length + pool.length) % pool.length];
}
const rand = arr => arr[Math.floor(Math.random() * arr.length)];

// ---------- 共通UI ----------
const $view = document.getElementById('view');
const $modal = document.getElementById('modal');
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
function toast(msg) {
  const t = document.getElementById('toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 1800);
}
function buzz(ms = 20) { if (navigator.vibrate) navigator.vibrate(ms); }
function openModal(html) {
  $modal.querySelector('.modal-body').innerHTML = html; $modal.classList.remove('hidden');
  return $modal.querySelector('.modal-body');
}
function closeModal() { $modal.classList.add('hidden'); }
$modal.addEventListener('click', e => { if (e.target === $modal || e.target.closest('[data-close]')) closeModal(); });

function level(xp) { return Math.floor(Math.sqrt(xp / 40)) + 1; }
const TITLES = ['見習い研究員', '研究員', '主任研究員', '元素ハンター', '元素マスター', '周期表の賢者'];
const title = lv => TITLES[Math.min(TITLES.length - 1, Math.floor((lv - 1) / 4))];
function updateTop() {
  document.getElementById('streakBadge').textContent = `🔥 ${S.streak}`;
  document.getElementById('levelBadge').textContent = `Lv.${level(S.xp)}`;
}
function addXP(n) {
  const before = level(S.xp); S.xp += n; save();
  if (level(S.xp) > before) toast(`レベルアップ！ Lv.${level(S.xp)}「${title(level(S.xp))}」`);
}
// 図鑑に登録。新しく見つけたら true
function collect(z, gold = false) {
  const prev = S.collected[z] || 0; const next = Math.max(prev, gold ? 2 : 1);
  S.collected[z] = next; return prev === 0;
}

function toKatakana(s) { return s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60)); }
function searchElements(q) {
  q = q.trim(); if (!q) return [];
  const qk = toKatakana(q); const ql = q.toLowerCase();
  const hits = ELEMENTS.filter(e =>
    e.s.toLowerCase() === ql || String(e.z) === q || e.n.startsWith(qk) || e.n.includes(qk) ||
    (READING[e.z] && READING[e.z].startsWith(q)));
  // 記号の完全一致・番号一致を先頭に
  hits.sort((a, b) => score(b) - score(a));
  function score(e) { return (e.s.toLowerCase() === ql || String(e.z) === q ? 10 : 0) + (e.n.startsWith(qk) ? 2 : 0); }
  return hits.slice(0, 6);
}

// 周期表を描く。opts.cls(e) でクラス、opts.label(e) で表示、opts.onTap(e)
function periodicTable(opts) {
  const wrap = h('<div class="ptable"></div>');
  const cells = new Map(ELEMENTS.map(e => [`${e.x},${e.y}`, e]));
  for (let y = 1; y <= 10; y++) {
    if (y === 8) { wrap.append(h('<div class="pgap"></div>')); continue; }
    for (let x = 1; x <= 18; x++) {
      const e = cells.get(`${x},${y}`);
      if (!e) { wrap.append(h('<div></div>')); continue; }
      const b = h(`<button class="pcell ${opts.cls(e)}" aria-label="${e.n}">${opts.label ? opts.label(e) : e.s}</button>`);
      b.addEventListener('click', () => opts.onTap(e));
      wrap.append(b);
    }
  }
  return wrap;
}
function legend() {
  return `<div class="legend">${Object.entries(CAT_CLASS).map(([k, v]) => `<span><i class="cat-${v}"></i>${k}</span>`).join('')}</div>`;
}

// ---------- タブ ----------
let current = 'daily';
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => show(b.dataset.tab)));
function show(tab) {
  current = tab;
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  $view.innerHTML = ''; window.scrollTo(0, 0);
  ({ daily: renderDaily, hilo: renderHilo, dex: renderDex, me: renderMe })[tab]();
}

// ---------- 今日の元素（推理） ----------
const MAX_TRIES = 6;
let practice = null; // { answer, guesses, done, win }

function ensureDaily() {
  // コースごとに1日1問。コースを切りかえても、その日に解いた結果は残る
  const key = todayKey();
  S.dailies = S.dailies || {};
  let d = S.dailies[S.course];
  if (!d || d.date !== key) {
    d = S.dailies[S.course] = { date: key, course: S.course, n: dayNumber(), answer: dailyAnswer(S.course), guesses: [], done: false, win: false };
    save();
  }
  return d;
}

function compare(g, a) {
  const cells = [];
  // 原子番号
  const dz = a.z - g.z;
  cells.push({ k: 'z', v: g.z, st: dz === 0 ? 'ok' : Math.abs(dz) <= 5 ? 'near' : 'miss', arrow: dz > 0 ? '⬆' : dz < 0 ? '⬇' : '' });
  // 周期（表の上下）
  const dp = a.p - g.p;
  cells.push({ k: 'p', v: `${g.p}周期`, st: dp === 0 ? 'ok' : Math.abs(dp) === 1 ? 'near' : 'miss', arrow: dp > 0 ? '⬇' : dp < 0 ? '⬆' : '' });
  // 族（表の左右）
  const ga = groupOf(a), gg = groupOf(g);
  if (ga === null || gg === null) {
    cells.push({ k: 'g', v: gg === null ? 'f' : `${gg}族`, st: ga === gg ? 'ok' : 'miss', arrow: '' });
  } else {
    const dg = ga - gg;
    cells.push({ k: 'g', v: `${gg}族`, st: dg === 0 ? 'ok' : Math.abs(dg) === 1 ? 'near' : 'miss', arrow: dg > 0 ? '➡' : dg < 0 ? '⬅' : '' });
  }
  cells.push({ k: 'c', v: g.c, st: g.c === a.c ? 'ok' : 'miss', arrow: '' });
  cells.push({ k: 'ph', v: g.ph, st: g.ph === a.ph ? 'ok' : 'miss', arrow: '' });
  return cells;
}

function guessRow(z, answerZ) {
  const g = BY_Z.get(z), a = BY_Z.get(answerZ);
  const row = h('<div class="guess-row"></div>');
  row.append(h(`<div class="cell el ${z === answerZ ? 'ok' : ''}"><b>${g.s}</b><small>${g.n}</small></div>`));
  for (const c of compare(g, a)) {
    row.append(h(`<div class="cell ${c.st}"><span>${c.v}</span>${c.arrow ? `<span class="arrow">${c.arrow}</span>` : ''}</div>`));
  }
  return row;
}

function renderDaily() {
  const game = practice || ensureDaily();
  const isPractice = !!practice;
  const head = isPractice
    ? `<h2>練習モード</h2><p class="sub">ランダムな元素を当てよう。記録には残らないけど、図鑑には登録されるよ。</p>`
    : `<h2>今日の元素 <span class="tries">#${game.n}・${COURSES[game.course].label}</span></h2>
       <p class="sub">ナゾの元素を${MAX_TRIES}回以内に当てよう。答えた元素とくらべて、周期表のどっちにあるかヒントが出るよ。</p>`;
  const box = h(`<div>${head}
    <div class="card">
      <div class="grid-head"><div>元素</div><div>原子番号</div><div>周期</div><div>族</div><div>分類</div><div>状態</div></div>
      <div id="rows"></div>
      <p class="tries" id="triesLeft"></p>
    </div>
    <div id="inputArea"></div>
    <div class="row" style="justify-content:space-between;margin-top:8px">
      <button class="btn ghost small" id="helpBtn">遊び方</button>
      <button class="btn ghost small" id="tableBtn">周期表から選ぶ</button>
    </div>
    <div id="tableArea" class="card hidden" style="margin-top:10px"></div>
  </div>`);
  $view.append(box);
  const rows = box.querySelector('#rows');
  game.guesses.forEach(z => rows.append(guessRow(z, game.answer)));
  box.querySelector('#triesLeft').textContent = game.done ? '' : `のこり ${MAX_TRIES - game.guesses.length} 回`;
  box.querySelector('#helpBtn').onclick = showHelp;

  const tableArea = box.querySelector('#tableArea');
  box.querySelector('#tableBtn').onclick = () => {
    tableArea.classList.toggle('hidden');
    if (!tableArea.childElementCount) {
      tableArea.append(periodicTable({
        cls: e => (game.guesses.includes(e.z) ? 'used ' : '') + catClass(e) + ' got',
        onTap: e => { if (!game.done) submitGuess(e.z); },
      }));
      tableArea.insertAdjacentHTML('beforeend', legend());
    }
  };

  const inputArea = box.querySelector('#inputArea');
  if (game.done) {
    box.querySelector('#tableBtn').classList.add('hidden');
    inputArea.append(resultCard(game, isPractice));
    return;
  }
  const gi = h(`<div class="guess-input"><input id="q" placeholder="元素名・記号・原子番号（例: さんそ / O / 8）" autocomplete="off" enterkeyhint="go"><div class="suggest hidden"></div></div>`);
  inputArea.append(gi);
  const input = gi.querySelector('input'), sug = gi.querySelector('.suggest');
  const refresh = () => {
    const hits = searchElements(input.value);
    sug.innerHTML = ''; sug.classList.toggle('hidden', !hits.length);
    hits.forEach(e => {
      const b = h(`<button><span class="sym">${e.s}</span><span>${e.n}</span><span class="z">${e.z}</span></button>`);
      b.onclick = () => submitGuess(e.z); sug.append(b);
    });
  };
  input.addEventListener('input', refresh);
  input.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') { const hits = searchElements(input.value); if (hits.length) submitGuess(hits[0].z); }
  });

  function submitGuess(z) {
    if (game.guesses.includes(z)) { toast('その元素はもう答えたよ'); return; }
    game.guesses.push(z); buzz();
    if (z === game.answer) { game.done = true; game.win = true; }
    else if (game.guesses.length >= MAX_TRIES) { game.done = true; game.win = false; }
    if (game.done) finish(game, isPractice);
    else save();
    show('daily');
    if (!game.done) setTimeout(() => document.getElementById('q')?.focus(), 50);
  }
}

function finish(game, isPractice) {
  const isNew = collect(game.answer, game.win && !isPractice);
  if (isPractice) {
    if (game.win) addXP(15); else save();
  } else {
    S.stats.played++;
    if (game.win) {
      S.stats.wins++; S.stats.dist[game.guesses.length - 1]++;
      // 連続日数: 前日に正解していれば +1
      const y = new Date(); y.setDate(y.getDate() - 1);
      S.streak = S.lastWinDate === todayKey(y) ? S.streak + 1 : S.lastWinDate === todayKey() ? S.streak : 1;
      S.bestStreak = Math.max(S.bestStreak, S.streak);
      S.lastWinDate = todayKey();
      addXP(100 - (game.guesses.length - 1) * 12);
    } else {
      S.streak = 0; save();
    }
  }
  if (isNew) setTimeout(() => toast(`図鑑に「${BY_Z.get(game.answer).n}」が登録された！`), 400);
}

function resultCard(game, isPractice) {
  const a = BY_Z.get(game.answer);
  const card = h(`<div class="card result">
    <div>${game.win ? (game.guesses.length === 1 ? '一発正解！天才！' : '正解！') : '残念…答えは'}</div>
    <div class="el-hero" style="justify-content:center;margin:10px 0">
      <div class="el-tile ${catClass(a)}"><small>${a.z}</small><b>${a.s}</b><small>${a.n}</small></div>
    </div>
    <p class="sub" style="text-align:left">${factOf(a)}</p>
    <div class="row" style="justify-content:center;flex-wrap:wrap">
      ${isPractice ? '' : '<button class="btn" id="share">結果をシェア</button>'}
      <button class="btn ghost" id="more">${isPractice ? 'もう1問' : '練習モードで遊ぶ'}</button>
      ${isPractice ? '<button class="btn ghost" id="back">今日の元素にもどる</button>' : ''}
    </div>
    ${isPractice ? '' : '<p class="tries" style="margin-top:10px">次の元素は明日の0時に登場</p>'}
  </div>`);
  card.querySelector('#more').onclick = () => {
    const pool = COURSES[S.course].daily;
    practice = { answer: rand(pool), guesses: [], done: false, win: false };
    show('daily');
  };
  card.querySelector('#back')?.addEventListener('click', () => { practice = null; show('daily'); });
  card.querySelector('#share')?.addEventListener('click', () => shareResult(game));
  return card;
}

function shareResult(game) {
  const emoji = { ok: '🟩', near: '🟨', miss: '⬜' };
  const a = BY_Z.get(game.answer);
  const lines = game.guesses.map(z => compare(BY_Z.get(z), a).map(c => emoji[c.st]).join(''));
  const text = `げんそラボ 今日の元素 #${game.n}（${COURSES[game.course].label}）${game.win ? game.guesses.length : 'X'}/${MAX_TRIES}\n${lines.join('\n')}\n${location.href.split('#')[0]}`;
  if (navigator.share) navigator.share({ text }).catch(() => {});
  else navigator.clipboard?.writeText(text).then(() => toast('結果をコピーしたよ'));
}

function showHelp() {
  openModal(`<h2>遊び方</h2><ul class="help">
    <li>毎日ひとつ「ナゾの元素」が決まっているよ。6回以内に当てよう。</li>
    <li>元素を答えると、ナゾの元素とくらべたヒントが出るよ。</li>
    <li><b style="color:var(--ok)">緑</b>＝一致、<b style="color:var(--near)">黄</b>＝おしい（原子番号は±5以内、周期・族は1つちがい）。</li>
    <li>矢印は答えのある方向。周期の ⬇ は「周期表でもっと下」、族の ➡ は「もっと右」、原子番号の ⬆ は「もっと大きい」。</li>
    <li>ランタノイド・アクチノイドの族は「f」と表示するよ。</li>
    <li>正解した元素は図鑑に金の★つきで登録。毎日続けると🔥が増えるよ。</li>
  </ul><button class="btn block" data-close>OK</button>`);
}

// ---------- ハイ＆ロー ----------
let hilo = null;
function newHiloRound() {
  const course = COURSES[S.course];
  const k = rand(course.props);
  const pool = course.hilo.map(z => BY_Z.get(z)).filter(e => e[k] !== null && e[k] !== undefined);
  let a, b;
  do { a = rand(pool); b = rand(pool); } while (a.z === b.z || propValue(a, k) === propValue(b, k));
  return { k, a, b, answered: false };
}
function renderHilo() {
  if (!hilo) hilo = { score: 0, over: false, round: newHiloRound() };
  const r = hilo.round, P = PROPS[r.k];
  const box = h(`<div>
    <h2>元素ハイ＆ロー</h2>
    <p class="sub">2つの元素の数値をくらべて、大きいほうをタップ！連続正解をめざそう。</p>
    <div class="score"><div><b>${hilo.score}</b><span>連続正解</span></div><div><b>${S.hiloBest}</b><span>ベスト</span></div></div>
    <div class="hl-q"><em>${P.label}</em>が大きいのはどっち？</div>
    <div class="hl-pair"></div>
    <div id="after" style="margin-top:14px"></div>
  </div>`);
  $view.append(box);
  const pair = box.querySelector('.hl-pair');
  const cards = [r.a, r.b].map(e => {
    const c = h(`<button class="hl-card ${catClass(e)}"><span class="z">${e.z}</span><span class="s">${e.s}</span><span class="n">${e.n}</span><span class="v"></span></button>`);
    c.onclick = () => pick(e); pair.append(c); return c;
  });
  function pick(e) {
    if (r.answered || hilo.over) return; r.answered = true;
    const other = e === r.a ? r.b : r.a;
    const win = propValue(e, r.k) > propValue(other, r.k);
    [r.a, r.b].forEach((x, i) => {
      cards[i].querySelector('.v').textContent = P.fmt(x);
      const bigger = propValue(x, r.k) > propValue(x === r.a ? r.b : r.a, r.k);
      cards[i].classList.add(bigger ? 'win' : 'lose');
    });
    const after = box.querySelector('#after');
    if (win) {
      buzz(15); hilo.score++;
      const n1 = collect(r.a.z), n2 = collect(r.b.z);
      if (hilo.score > S.hiloBest) S.hiloBest = hilo.score;
      addXP(10);
      if (n1 || n2) toast('図鑑に新しい元素が登録された！');
      box.querySelector('.score b').textContent = hilo.score;
      box.querySelector('.score b').classList.add('pop');
      after.append(h(`<button class="btn block">次へ ▶</button>`));
      after.firstElementChild.onclick = () => { hilo.round = newHiloRound(); show('hilo'); };
    } else {
      buzz([30, 40, 30]); pair.classList.add('shake'); hilo.over = true; save();
      after.append(h(`<div class="card result"><div>ざんねん！ 記録は <b>${hilo.score}</b> 連続</div>
        <p class="sub" style="margin-top:8px">${hiloTip(r.k)}</p>
        <button class="btn block">もう一度</button></div>`));
      after.querySelector('button').onclick = () => { hilo = null; show('hilo'); };
    }
  }
}
function hiloTip(k) {
  return {
    m: '原子量はだいたい原子番号の順に大きくなるよ（例外：ArとK、CoとNi、TeとI）。',
    mp: '融点は、炭素・タングステンなどがとても高く、貴ガスやハロゲンは低め。同じ族の金属では、アルカリ金属は下ほど低いよ。',
    bp: '沸点は、分子どうしの引き合う力が強いほど高くなるよ。貴ガスは下の周期ほど高い。',
    d: '密度は周期表の中ほど・下のほうの遷移金属（Os、Ir、Pt、Au）がとても大きいよ。気体はとても小さい。',
    en: '電気陰性度は周期表の右上ほど大きい（貴ガスをのぞく）。最大はフッ素！',
  }[k];
}

// ---------- 図鑑 ----------
function factOf(e) {
  if (FACTS[e.z]) return FACTS[e.z];
  const where = isF(e) ? `第${e.p}周期の${e.c}` : `第${e.p}周期・${e.g}族`;
  return `${where}の元素。常温では${e.ph}で、分類は「${e.c}」。`;
}
function renderDex() {
  const n = Object.keys(S.collected).length;
  const box = h(`<div>
    <h2>元素図鑑 <span class="tries">${n} / 118</span></h2>
    <div class="progress"><div style="width:${(n / 118) * 100}%"></div></div>
    <p class="sub">ゲームで出会った元素がここに集まるよ。★は「今日の元素」で正解した元素。タップでカードを見よう。</p>
    <div class="card" id="pt"></div>
  </div>`);
  $view.append(box);
  const pt = box.querySelector('#pt');
  pt.append(periodicTable({
    cls: e => (S.collected[e.z] ? `got ${catClass(e)}` : '') + (S.collected[e.z] === 2 ? ' gold' : ''),
    onTap: showCard,
  }));
  pt.insertAdjacentHTML('beforeend', legend());
}
function showCard(e) {
  const got = !!S.collected[e.z];
  const v = (x, s = '') => (x === null || x === undefined ? '—' : `${x}${s}`);
  openModal(`
    <div class="el-hero">
      <div class="el-tile ${got ? catClass(e) : ''}" style="${got ? '' : 'background:#2a2e55;color:#9aa0c8'}"><small>${e.z}</small><b>${e.s}</b></div>
      <div><h2 style="margin:0">${got ? e.n : '？？？'}</h2><div class="sub" style="margin:4px 0 0">${got ? e.c : 'まだ出会っていない元素'}</div></div>
    </div>
    ${got ? `
    <div class="props">
      <div><span>位置</span>${isF(e) ? `第${e.p}周期（f）` : `第${e.p}周期・${e.g}族`}</div>
      <div><span>常温での状態</span>${e.ph}</div>
      <div><span>原子量</span>${v(e.m)}</div>
      <div><span>電気陰性度</span>${v(e.en)}</div>
      <div><span>融点</span>${v(e.mp, '℃')}</div>
      <div><span>沸点</span>${v(e.bp, '℃')}</div>
      <div><span>密度</span>${e.d === null ? '—' : PROPS.d.fmt(e)}</div>
      <div><span>図鑑</span>${S.collected[e.z] === 2 ? '★ 今日の元素で正解' : '登録ずみ'}</div>
    </div>
    <div class="fact">${factOf(e)}</div>` : `<p class="sub">ハイ＆ローや「今日の元素」で出会うと登録されるよ。</p>`}
    <button class="btn block" style="margin-top:14px" data-close>とじる</button>`);
}

// ---------- 記録 ----------
function renderMe() {
  const lv = level(S.xp), nextXp = 40 * lv * lv;
  const st = S.stats; const maxD = Math.max(1, ...st.dist);
  const box = h(`<div>
    <h2>記録</h2>
    <div class="card">
      <div class="row" style="justify-content:space-between"><b>Lv.${lv}「${title(lv)}」</b><span class="tries">${S.xp} / ${nextXp} XP</span></div>
      <div class="progress"><div style="width:${Math.min(100, ((S.xp - 40 * (lv - 1) ** 2) / (nextXp - 40 * (lv - 1) ** 2)) * 100)}%"></div></div>
      <div class="score">
        <div><b>${S.streak}</b><span>連続日数</span></div>
        <div><b>${S.bestStreak}</b><span>最高連続</span></div>
        <div><b>${st.played ? Math.round((st.wins / st.played) * 100) : 0}%</b><span>正解率</span></div>
        <div><b>${S.hiloBest}</b><span>ハイ＆ロー</span></div>
      </div>
      <div class="stat-bars">${st.dist.map((d, i) => `<div><span style="width:12px">${i + 1}</span><i style="width:${(d / maxD) * 80}%"></i>${d}</div>`).join('')}</div>
    </div>
    <div class="card">
      <b>コース</b>
      <p class="sub" style="margin:4px 0 8px">出題される元素の範囲が変わるよ。</p>
      <div class="seg">${Object.entries(COURSES).map(([k, c]) => `<button data-c="${k}" class="${S.course === k ? 'on' : ''}">${c.label}</button>`).join('')}</div>
    </div>
    <div class="card foot">
      元素の数値データ: <a href="https://github.com/Bowserinator/Periodic-Table-JSON" target="_blank" rel="noopener">Periodic-Table-JSON</a>（CC BY-SA 3.0、Wikipedia由来）。融点・沸点はケルビンから換算した値です。<br>
      データはこの端末の中だけに保存されます。
      <div style="margin-top:8px"><button class="btn ghost small" id="reset">記録をリセット</button></div>
    </div>
  </div>`);
  $view.append(box);
  box.querySelectorAll('.seg button').forEach(b => b.onclick = () => {
    S.course = b.dataset.c; hilo = null; practice = null; save(); show('me'); toast(`${COURSES[S.course].label}にしたよ`);
  });
  box.querySelector('#reset').onclick = () => {
    if (box.querySelector('#reset').dataset.armed) { S = fresh(); save(); show('me'); toast('リセットしたよ'); }
    else { box.querySelector('#reset').dataset.armed = '1'; box.querySelector('#reset').textContent = 'もう一度押すとリセット'; }
  };
}

// ---------- 起動 ----------
updateTop();
show('daily');
if (!localStorage.getItem(KEY + '-seen')) { localStorage.setItem(KEY + '-seen', '1'); showHelp(); }
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
// 日付が変わったまま開きっぱなしでも、戻ってきたら今日の問題にする
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && current === 'daily' && !practice && S.dailies?.[S.course]?.date !== todayKey()) show('daily');
});
