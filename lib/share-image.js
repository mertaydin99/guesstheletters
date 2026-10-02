// A result card as a PNG (1080×1080, drawn in the browser on a canvas; no server work): the logo as
// letter cards, the mode, the points in big, a few numbers and the site address.
// Used by components/ShareResult.jsx.

const SIZE = 1080;
const COLORS = { bg: '#f3ead8', card: '#fffaf0', edge: '#e2d4b8', ink: '#2b2520', soft: '#7a6a58', accent: '#c2553a', onAccent: '#fffaf0' };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The logo: GUESS / LETTERS as letter cards, the first of each word terracotta. */
function drawLogo(ctx, centerX, top) {
  const words = ['GUESS', 'LETTERS'];
  const w = 62;
  const h = 78;
  const gap = 8;
  words.forEach((word, row) => {
    const total = word.length * w + (word.length - 1) * gap;
    let x = centerX - total / 2;
    const y = top + row * (h + 14);
    [...word].forEach((ch, i) => {
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(((i + row) % 2 === 0 ? -3 : 2.5) * (Math.PI / 180));
      roundRect(ctx, -w / 2, -h / 2, w, h, 9);
      ctx.fillStyle = i === 0 ? COLORS.accent : COLORS.card;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = i === 0 ? '#9e3f28' : COLORS.edge;
      ctx.stroke();
      ctx.fillStyle = i === 0 ? COLORS.onAccent : COLORS.ink;
      ctx.font = 'bold 44px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch, 0, 3);
      ctx.restore();
      x += w + gap;
    });
  });
  return top + 2 * h + 14;
}

/** Shrink the font until the text fits `maxWidth`. */
function fitText(ctx, text, maxWidth, size, weight = 'bold', family = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif') {
  let s = size;
  do {
    ctx.font = `${weight} ${s}px ${family}`;
    s -= 2;
  } while (ctx.measureText(text).width > maxWidth && s > 18);
}

/**
 * Draw the card. `result`: { title (mode), subtitle, score, scoreLabel, stats: [{ value, label }],
 * footer (site address) }. Returns a Promise of a PNG Blob.
 */
export function resultImage(result) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, SIZE, SIZE);

  let y = drawLogo(ctx, SIZE / 2, 70) + 40;

  // the card
  const cx = 90;
  const cw = SIZE - 180;
  const ch = 640;
  roundRect(ctx, cx, y, cw, ch, 36);
  ctx.fillStyle = COLORS.card;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = COLORS.edge;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.accent;
  fitText(ctx, result.title, cw - 80, 56);
  ctx.fillText(result.title, SIZE / 2, y + 100);
  if (result.subtitle) {
    ctx.fillStyle = COLORS.soft;
    fitText(ctx, result.subtitle, cw - 80, 34, '500');
    ctx.fillText(result.subtitle, SIZE / 2, y + 150);
  }

  ctx.fillStyle = COLORS.ink;
  fitText(ctx, String(result.score), cw - 80, 190, 'bold', 'Georgia, "Times New Roman", serif');
  ctx.fillText(String(result.score), SIZE / 2, y + 350);
  ctx.fillStyle = COLORS.soft;
  fitText(ctx, result.scoreLabel, cw - 80, 40, '600');
  ctx.fillText(result.scoreLabel, SIZE / 2, y + 405);

  const stats = (result.stats ?? []).slice(0, 3);
  stats.forEach((s, i) => {
    const colW = cw / stats.length;
    const x = cx + colW * i + colW / 2;
    ctx.fillStyle = COLORS.ink;
    fitText(ctx, String(s.value), colW - 30, 60);
    ctx.fillText(String(s.value), x, y + 530);
    ctx.fillStyle = COLORS.soft;
    fitText(ctx, s.label, colW - 30, 30, '500');
    ctx.fillText(s.label, x, y + 575);
  });

  ctx.fillStyle = COLORS.accent;
  fitText(ctx, result.footer, SIZE - 120, 40);
  ctx.fillText(result.footer, SIZE / 2, SIZE - 60);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}
