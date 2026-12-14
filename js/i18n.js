'use strict';
/*
 * 多言語対応（15言語）。
 *  L(日本語, 英語, {n: 3}) で現在の言語の文字列を返す。
 *   - 日本語のときは 1 つ目、それ以外は英語の文を鍵にして lang/<言語>.js の訳を引く（訳がなければ英語）。
 *   - 文中の {n} のような部分は、3 つ目の引数の値に置き換える。
 *  言語は ?lang=xx、保存済みの設定、端末の言語の順に決める。
 */
const LANGS = [
  ['ja', '日本語'], ['en', 'English'], ['es', 'Español'], ['pt', 'Português'], ['de', 'Deutsch'],
  ['fr', 'Français'], ['it', 'Italiano'], ['ko', '한국어'], ['zh-TW', '繁體中文'], ['id', 'Bahasa Indonesia'],
  ['ru', 'Русский'], ['vi', 'Tiếng Việt'], ['tr', 'Türkçe'], ['th', 'ไทย'], ['ar', 'العربية']
];
const I18N = window.I18N || (window.I18N = {});
const LANG = (() => {
  const ok = c => LANGS.some(l => l[0] === c);
  const norm = s => {
    if (!s) return '';
    s = String(s).toLowerCase();
    if (s.startsWith('zh')) return 'zh-TW';
    if (s.startsWith('in')) return 'id';          // 古い Android はインドネシア語を in と返す
    return s.split(/[-_]/)[0];
  };
  try {
    const q = new URLSearchParams(location.search).get('lang');
    const qn = q && (ok(q) ? q : norm(q));
    if (qn && ok(qn)) { localStorage.setItem('kaji.lang', qn); return qn; }
    const saved = localStorage.getItem('kaji.lang');
    if (saved && ok(saved)) return saved;
  } catch (e) { /* 保存できない環境 */ }
  for (const l of (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'])) {
    const n = norm(l);
    if (ok(n)) return n;
  }
  return 'en';
})();
const JA = LANG === 'ja';
/* EN：日本語以外（英語の文面を元に訳す言語）。ローマ字表記・括弧の形などはこちらに合わせる */
const EN = !JA;
const RTL = LANG === 'ar';
const fmt = (s, v) => (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s);
const tr = en => { const d = I18N[LANG]; return (d && d[en]) || en; };
const L = (ja, en, v) => fmt(JA ? ja : tr(en), v);

function setLang(lang) {
  try { localStorage.setItem('kaji.lang', lang); } catch (e) { /* 無視 */ }
  const u = new URL(location.href);
  u.searchParams.delete('lang');
  location.href = u.toString();
}

/* 保存データ中の日本語の名称を表示言語に変換する（英語名を鍵にして各言語の訳を引く） */
const TERM_EN = {
  '直刃': 'Suguha (straight)', '湾れ': 'Notare (undulating)', '互の目': 'Gunome (wave)', '丁子': 'Chōji (clove)',
  '皆焼風': 'Hitatsura style', '自作': 'your own',
  '板目肌': 'Itame grain', '柾目肌': 'Masame grain', '杢目肌': 'Mokume grain',
  '甲伏せ': 'Kobuse', '本三枚': 'Honsanmai', '丸鍛え': 'Maru-gitae',
  '最上大業物': 'Saijō Ō-Wazamono', '大業物': 'Ō-Wazamono', '良業物': 'Yoki-Wazamono',
  '業物': 'Wazamono', '数打物': 'Kazuuchi-mono', '鈍刀': 'Namakura',
  '無名': 'Nameless',
  '月影': 'Tsukikage', '村雨': 'Murasame', '朧月': 'Oborozuki', '白露': 'Shiratsuyu', '霞': 'Kasumi', '春雷': 'Shunrai',
  '時雨': 'Shigure', '夕凪': 'Yūnagi', '東雲': 'Shinonome', '青嵐': 'Seiran', '初霜': 'Hatsushimo', '緋桜': 'Hizakura'
};
const term = s => (EN && s && TERM_EN[s] ? tr(TERM_EN[s]) : s);

/* キャンバスに書く文字の書体（css/style.css の --font と同じ考え方） */
const FONT = {
  ko: '"Noto Serif KR", "Noto Serif CJK KR", serif', 'zh-TW': '"Noto Serif TC", "Noto Serif CJK TC", serif',
  vi: '"Noto Serif", serif', th: '"Noto Serif Thai", "Noto Sans Thai", serif', ar: '"Noto Naskh Arabic", "Noto Sans Arabic", serif'
}[LANG] || '"Shippori Mincho", "Hiragino Mincho ProN", "Yu Mincho", serif';

/* ページの言語・向き・題名 */
document.documentElement.lang = LANG;
if (RTL) document.documentElement.dir = 'rtl';
document.addEventListener('DOMContentLoaded', () => {
  document.title = L('刀鍛冶 ― 日本刀づくり', 'Katana Swordsmith: Rhythm Game');
});
