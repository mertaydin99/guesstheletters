'use client';

import { useState } from 'react';
import { gameLabel } from '@/lib/client';
import { modeNameFor } from '@/lib/i18n';
import { appShare, inApp } from '@/lib/app-bridge';
import { resultImage } from '@/lib/share-image';
import { useLang } from './LangProvider';

/**
 * "Sonucu paylaş": a picture of the result (lib/share-image.js) for WhatsApp, Instagram… with the
 * phone's share sheet where the browser can share files, otherwise downloaded. In the Android app
 * (which can only share text for now) the result is shared as a text with the link.
 * `game`: { mode, lang, type, length, score }; `stats`: up to 3 { value, label }.
 */
export default function ShareResult({ game, stats = [] }) {
  const { lang, t } = useLang();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const site = typeof window !== 'undefined' ? window.location.host : 'guessletters.com';
  const url = typeof window !== 'undefined' ? window.location.origin : 'https://guessletters.com';
  const mode = modeNameFor(lang, game.mode);
  const text = t('shareResultText', { mode, n: game.score, url });

  async function share() {
    if (inApp()) {
      appShare(text);
      return;
    }
    setBusy(true);
    try {
      const blob = await resultImage({
        title: mode,
        subtitle: gameLabel(game, lang) !== mode ? gameLabel(game, lang) : '',
        score: game.score,
        scoreLabel: t('statPoints'),
        stats,
        footer: site,
      });
      const file = new File([blob], 'guessletters.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'guessletters.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        setSaved(true);
      }
    } catch {
      // the share sheet was closed: nothing to do
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={share} disabled={busy} className="share-result">
        {t('shareResult')}
      </button>
      {saved && <span className="muted small share-saved">{t('shareSaved')}</span>}
    </>
  );
}
