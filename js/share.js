'use strict';
/* 鑑定結果のシェア：SNS 用の画像（1200×630）とテキストを作る */
const Share = (() => {
  /* シェアで案内するページ（Web 版のゲーム。GitHub Pages） */
  const SHARE_URL = 'https://techgymjp.github.io/kaji/';
  const gameUrl = () => SHARE_URL;

  function text(rec) {
    const redo = rec.redo ? L('（焼き直し{n}回）', ' (re-quenched ×{n})', { n: rec.redo }) : '';
    const t = redo ? baseText(rec).replace(/\n#/, redo + '\n#') : baseText(rec);
    // 全言語の共有文の最後（ハッシュタグの行）に #techgym を付ける（二重には付けない）
    return /#techgym\b/i.test(t) ? t : t + ' #techgym';
  }
  function baseText(rec) {
    return EN
      ? fmt(tr('I forged a katana in Katana Swordsmith!\n“{name}” — {rank} (Total {total})\nSharpness {a} · Toughness {b} · Beauty {c}\n#KatanaSwordsmith #katana'),
        { name: term(rec.name), rank: term(rec.rank), total: pts(rec.total), a: pts(rec.sharp), b: pts(rec.tough), c: pts(rec.beauty) })
      : `刀鍛冶で日本刀を一振り打った！\n号「${rec.name}」　${rec.rank}（総合${pts(rec.total)}）\n切れ味${pts(rec.sharp)}・強靭さ${pts(rec.tough)}・美しさ${pts(rec.beauty)}\n#刀鍛冶 #日本刀づくり`;
  }

  /* シェア用の画像 */
  function card(rec, swordOpt) {
    const W = 1200, H = 630;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const bg = g.createRadialGradient(W / 2, H * 1.1, 50, W / 2, H * 0.6, W * 0.8);
    bg.addColorStop(0, '#4a200c'); bg.addColorStop(0.5, '#1a0f09'); bg.addColorStop(1, '#0b0806');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(210,174,99,0.5)'; g.lineWidth = 2; g.strokeRect(24, 24, W - 48, H - 48);
    const F = FONT;
    g.textAlign = 'left';
    g.fillStyle = '#d2ae63'; g.font = `600 26px ${F}`;
    g.fillText(L('刀鍛冶 ― 日本刀づくり', '刀鍛冶  KATANA SWORDSMITH'), 64, 84);
    g.fillStyle = '#f3ead8'; g.font = `800 64px ${F}`;
    g.fillText(L('号「{n}」', '“{n}”', { n: term(rec.name) }), 64, 168);
    g.fillStyle = '#b8a890'; g.font = `400 26px ${F}`;
    g.fillText((rec.smith ? L('銘　{s}作', 'made by {s}', { s: rec.smith }) : L('銘　無銘', 'unsigned')), 68, 214);
    Sword.draw(g, { ...swordOpt, x: 250, y: 330, length: 860, width: 74, sori: (rec.sori ?? 16) * 860 / 760, bg: '#120c08' });
    // 位の印
    g.save();
    g.translate(1010, 150); g.rotate(-0.07);
    g.strokeStyle = '#d0472f'; g.lineWidth = 5; g.strokeRect(-110, -80, 220, 160);
    g.lineWidth = 2; g.strokeRect(-100, -70, 200, 140);
    g.fillStyle = '#e0563c'; g.textAlign = 'center';
    const rk = term(rec.rank);
    g.font = `800 ${EN ? (rk.length > 12 ? 24 : 28) : rec.rank.length > 4 ? 34 : 42}px ${F}`; g.fillText(rk, 0, 2);
    g.font = `400 24px ${F}`; g.fillStyle = '#f3ead8'; g.fillText(`${L('総合', 'Total')} ${pts(rec.total)}`, 0, 48);
    g.restore();
    // 能力
    const stats = [[L('切れ味', 'Sharpness'), rec.sharp], [L('強靭さ', 'Toughness'), rec.tough], [L('美しさ', 'Beauty'), rec.beauty]];
    stats.forEach(([label, v], i) => {
      const x = 64 + i * 370, y = 500;
      g.textAlign = 'left'; g.fillStyle = '#b8a890'; g.font = `400 26px ${F}`;
      g.fillText(label, x, y);
      g.fillStyle = '#f3ead8'; g.font = `800 34px ${F}`; g.textAlign = 'right';
      g.fillText(pts(v), x + 320, y + 4);
      g.fillStyle = '#2a2018'; g.fillRect(x, y + 22, 320, 12);
      const gr = g.createLinearGradient(x, 0, x + 320, 0);
      gr.addColorStop(0, '#7a2414'); gr.addColorStop(0.6, '#e0563c'); gr.addColorStop(1, '#f0cf80');
      g.fillStyle = gr; g.fillRect(x, y + 22, 320 * v / 100, 12);
    });
    g.textAlign = 'right'; g.fillStyle = '#8a7c68'; g.font = `400 20px ${F}`;
    g.fillText(gameUrl().replace(/^https?:\/\//, '').replace(/\/$/, ''), W - 56, H - 48);
    return c;
  }

  const toBlob = c => new Promise(res => c.toBlob(res, 'image/png'));

  function toast(msg) {
    const t = el('div', 'toast', msg);
    document.body.append(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 2200);
  }

  /* 結果画面に置くシェアボタン群 */
  function buttons(rec, swordOpt) {
    const box = el('div', 'share');
    box.append(el('p', 'share-label', L('この一振りを披露する', 'SHOW OFF YOUR SWORD')));
    const row = el('div', 'share-row');
    const msg = text(rec);
    const url = gameUrl();
    let cardCanvas = null;
    const getCard = () => (cardCanvas ||= card(rec, swordOpt));

    // アプリ（Android）では端末の共有メニューを使う
    const capShare = window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform() && Capacitor.Plugins && Capacitor.Plugins.Share;
    if (capShare) {
      row.append(btn(L('シェアする', 'Share'), 'primary share-native', () => {
        capShare.share({ title: L('刀鍛冶 ― 日本刀づくり', 'Katana Swordsmith'), text: msg, url, dialogTitle: L('この一振りを披露する', 'Share your sword') }).catch(() => {});
      }));
      row.append(btn(L('文章をコピー', 'Copy Text'), '', async () => {
        try { await navigator.clipboard.writeText(msg + '\n' + url); toast(L('コピーしました', 'Copied')); }
        catch (e) { toast(L('コピーできませんでした', 'Could not copy')); }
      }));
      box.append(row);
      return box;
    }
    if (navigator.share) {
      row.append(btn(L('シェアする', 'Share'), 'primary share-native', async () => {
        try {
          const blob = await toBlob(getCard());
          const file = new File([blob], 'katana.png', { type: 'image/png' });
          const data = { title: L('刀鍛冶 ― 日本刀づくり', 'Katana Swordsmith: Rhythm Game'), text: msg, url };
          if (navigator.canShare && navigator.canShare({ files: [file] })) data.files = [file];
          await navigator.share(data);
        } catch (e) { /* キャンセルは無視 */ }
      }));
    }
    const x = el('a', 'btn share-x', L('𝕏 でポスト', 'Post on 𝕏'));
    x.href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(msg) + '&url=' + encodeURIComponent(url);
    x.target = '_blank'; x.rel = 'noopener';
    const line = el('a', 'btn share-line', L('LINEで送る', 'Share on LINE'));
    line.href = 'https://social-plugins.line.me/lineit/share?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(msg);
    line.target = '_blank'; line.rel = 'noopener';
    const save = btn(L('画像を保存', 'Save Image'), '', async () => {
      const blob = await toBlob(getCard());
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `katana-${rec.name}.png`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    const copy = btn(L('文章をコピー', 'Copy Text'), '', async () => {
      try { await navigator.clipboard.writeText(msg + '\n' + url); toast(L('コピーしました', 'Copied')); }
      catch (e) { toast(L('コピーできませんでした', 'Could not copy')); }
    });
    row.append(x, line, save, copy);
    box.append(row);
    return box;
  }

  return { buttons, card, text };
})();
