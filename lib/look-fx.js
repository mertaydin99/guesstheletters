// Kozmetikler in the browser: key sounds (made with Web Audio, no sound files) and the celebration
// when a word is found (particles on a full-screen canvas). Both read the chosen look from <html>
// (data-sound, data-fx; lib/cosmetics.js). Browser only.

let audio = null;
function ctx() {
  if (typeof window === 'undefined') return null;
  try {
    if (!audio) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audio = new AC();
    }
    if (audio.state === 'suspended') audio.resume();
    return audio;
  } catch {
    return null;
  }
}

function tone(ac, { type = 'sine', from, to = from, at = 0, dur = 0.08, gain = 0.2 }) {
  const t = ac.currentTime + at;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(ac, { dur = 0.03, gain = 0.25, freq = 3000, at = 0 }) {
  const t = ac.currentTime + at;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  const g = ac.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(ac.destination);
  src.start(t);
}

const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

/** A key was tapped ('ENTER', 'BACK' or a letter): its sound in the chosen style (data-sound). */
export function keySound(key, style = typeof document !== 'undefined' ? document.documentElement.dataset.sound : null) {
  if (!style || style === 'off') return;
  const ac = ctx();
  if (!ac) return;
  const enter = key === 'ENTER';
  const back = key === 'BACK';
  const code = String(key ?? '').codePointAt(0) || 0;
  switch (style) {
    case 'typewriter':
      noise(ac, { dur: 0.025, gain: 0.5, freq: 2600 });
      tone(ac, { type: 'square', from: enter ? 1400 : 1900, dur: 0.02, gain: 0.05 });
      if (enter) tone(ac, { type: 'sine', from: 2093, dur: 0.35, gain: 0.08, at: 0.05 }); // the bell
      break;
    case 'wood':
      tone(ac, { type: 'triangle', from: back ? 300 : enter ? 180 : 420, to: back ? 220 : enter ? 120 : 300, dur: 0.07, gain: 0.35 });
      noise(ac, { dur: 0.015, gain: 0.15, freq: 1200 });
      break;
    case 'bubble':
      tone(ac, { type: 'sine', from: back ? 900 : 380, to: back ? 380 : enter ? 1400 : 950, dur: enter ? 0.14 : 0.09, gain: 0.22 });
      break;
    case 'piano': {
      const f = back ? 392 : enter ? 1046.5 : PENTA[code % PENTA.length];
      tone(ac, { type: 'triangle', from: f, dur: 0.35, gain: 0.18 });
      tone(ac, { type: 'sine', from: f * 2, dur: 0.2, gain: 0.05 });
      if (enter) tone(ac, { type: 'triangle', from: 1318.51, dur: 0.35, gain: 0.12, at: 0.08 });
      break;
    }
    case 'retro':
      tone(ac, { type: 'square', from: back ? 440 : enter ? 660 : 880 + (code % 5) * 40, to: enter ? 1320 : undefined, dur: enter ? 0.12 : 0.05, gain: 0.07 });
      break;
    default:
  }
}

// ── Celebration ──────────────────────────────────────────────────────────────────────────────

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function colors() {
  const css = getComputedStyle(document.documentElement);
  const pick = (v, d) => css.getPropertyValue(v).trim() || d;
  return [pick('--correct', '#2e7d6b'), pick('--present', '#d49a2b'), pick('--accent', '#c2553a'), pick('--navy', '#2d3f63'), '#f5d76e', '#ffffff'];
}

const LETTERS = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ';

/** A word was found: the celebration in the chosen style (data-fx), on top of the page for ~2 s. */
export function celebrate(style = typeof document !== 'undefined' ? document.documentElement.dataset.fx : null) {
  if (!style || style === 'none' || reduced() || typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.className = 'fx-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = window.innerWidth;
  const H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  document.body.appendChild(canvas);
  const g = canvas.getContext('2d');
  if (!g) {
    canvas.remove();
    return;
  }
  g.scale(dpr, dpr);
  const pal = colors();
  const rnd = (a, b) => a + Math.random() * (b - a);
  const parts = [];
  const DURATION = 2200;

  if (style === 'confetti') {
    for (let i = 0; i < 140; i++) {
      parts.push({ x: rnd(0, W), y: rnd(-H * 0.5, -10), vx: rnd(-1.2, 1.2), vy: rnd(2.5, 6), r: rnd(0, 6.28), vr: rnd(-0.25, 0.25), w: rnd(6, 11), h: rnd(3, 6), c: pal[i % pal.length] });
    }
  } else if (style === 'fireworks') {
    for (let b = 0; b < 4; b++) {
      const cx = rnd(W * 0.15, W * 0.85);
      const cy = rnd(H * 0.15, H * 0.45);
      const c = pal[b % 4];
      for (let i = 0; i < 46; i++) {
        const a = (i / 46) * Math.PI * 2;
        const s = rnd(2.2, 5.2);
        parts.push({ x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, c, delay: b * 280, size: rnd(1.8, 3.2) });
      }
    }
  } else if (style === 'tulips' || style === 'stars' || style === 'letters') {
    const glyphs = style === 'tulips' ? ['🌷', '🌷', '🌸'] : style === 'stars' ? ['✦', '✧', '★', '✨'] : [...LETTERS];
    for (let i = 0; i < (style === 'letters' ? 60 : 44); i++) {
      parts.push({ x: rnd(0, W), y: rnd(-H * 0.6, -20), vx: rnd(-0.5, 0.5), vy: rnd(1.8, 4.2), r: rnd(-0.5, 0.5), vr: rnd(-0.04, 0.04), sway: rnd(0, 6.28), g: glyphs[i % glyphs.length], size: rnd(16, 30), c: pal[i % pal.length] });
    }
  } else if (style === 'bubbles') {
    for (let i = 0; i < 40; i++) {
      parts.push({ x: rnd(0, W), y: H + rnd(10, H * 0.5), vy: -rnd(1.6, 4), sway: rnd(0, 6.28), size: rnd(8, 26), c: pal[i % 4] });
    }
  }

  const start = performance.now();
  function frame(now) {
    const t = now - start;
    g.clearRect(0, 0, W, H);
    const fade = t > DURATION - 500 ? Math.max(0, (DURATION - t) / 500) : 1;
    for (const p of parts) {
      if (style === 'confetti') {
        p.x += p.vx;
        p.y += p.vy;
        p.r += p.vr;
        g.save();
        g.globalAlpha = fade;
        g.translate(p.x, p.y);
        g.rotate(p.r);
        g.scale(1, Math.abs(Math.cos(p.r * 2)) + 0.2);
        g.fillStyle = p.c;
        g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        g.restore();
      } else if (style === 'fireworks') {
        if (t < p.delay) continue;
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.97;
        p.vy = p.vy * 0.97 + 0.06;
        const life = Math.max(0, 1 - (t - p.delay) / 1500);
        g.globalAlpha = life * fade;
        g.fillStyle = p.c;
        g.beginPath();
        g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        g.fill();
      } else if (style === 'bubbles') {
        p.y += p.vy;
        p.sway += 0.05;
        g.globalAlpha = 0.85 * fade;
        g.strokeStyle = p.c;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(p.x + Math.sin(p.sway) * 8, p.y, p.size, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 0.5 * fade;
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(p.x + Math.sin(p.sway) * 8 - p.size * 0.35, p.y - p.size * 0.35, p.size * 0.18, 0, Math.PI * 2);
        g.fill();
      } else {
        p.y += p.vy;
        p.sway += 0.04;
        p.r += p.vr;
        g.save();
        g.globalAlpha = fade;
        g.translate(p.x + Math.sin(p.sway) * 14, p.y);
        g.rotate(p.r);
        g.font = `${style === 'letters' ? '800 ' : ''}${p.size}px ${style === 'letters' ? 'Georgia, serif' : 'sans-serif'}`;
        g.textAlign = 'center';
        g.fillStyle = p.c;
        g.fillText(p.g, 0, 0);
        g.restore();
      }
    }
    if (t < DURATION) requestAnimationFrame(frame);
    else canvas.remove();
  }
  requestAnimationFrame(frame);
}
