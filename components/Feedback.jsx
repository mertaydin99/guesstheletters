'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { FEEDBACK_MAX, GENERAL_FEEDBACK, WORD_FEEDBACK } from '@/lib/feedback-rules';
import { useLang } from './LangProvider';

/** The form: a kind (radio buttons), a note, send. `fixed`: word/mode/lang sent along. */
function FeedbackFields({ kinds, fixed = {}, onDone, needText = false }) {
  const { t } = useLang();
  const [kind, setKind] = useState(kinds[0]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function send(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/api/feedback', { method: 'POST', body: { ...fixed, kind, message } });
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={send} className="report-form">
      <fieldset>
        <legend>{t('feedbackKind')}</legend>
        {kinds.map((k) => (
          <label key={k} className="check">
            <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} />
            <span>{t(`fb_${k}`)}</span>
          </label>
        ))}
      </fieldset>
      <label>
        {t(needText ? 'feedbackMessage' : 'feedbackNote')}
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={FEEDBACK_MAX} rows={needText ? 5 : 2} required={needText} />
      </label>
      <button type="submit" className="primary full" disabled={busy || (needText && !message.trim())}>
        {t('feedbackSend')}
      </button>
      {error && <p className="alert">{error}</p>}
    </form>
  );
}

/** ⚑ next to a word in a game's results: "Bu kelimede bir sorun mu var?" */
export function WordFeedback({ word, clue, mode, lang }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button type="button" className="flag-button" onClick={() => setOpen(true)} title={t('feedbackWordTitle')}>
        <span aria-hidden="true">⚑</span> {t('feedbackReport')}
      </button>
      {open && (
        <div className="modal-backdrop" role="presentation" onClick={() => setOpen(false)}>
          <div className="modal card" role="dialog" aria-modal="true" aria-label={t('feedbackWordTitle')} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>{word}</h2>
              <button type="button" className="link-button" onClick={() => setOpen(false)} aria-label={t('close')}>
                ✕
              </button>
            </div>
            {done ? (
              <>
                <p className="ok">{t('feedbackThanks')}</p>
                <button type="button" className="primary full" onClick={() => setOpen(false)}>
                  {t('close')}
                </button>
              </>
            ) : (
              <>
                <p className="muted small">{t('feedbackWordIntro')}</p>
                <FeedbackFields
                  kinds={clue ? WORD_FEEDBACK : WORD_FEEDBACK.filter((k) => k !== 'wrong_meaning')}
                  fixed={{ word, clue, mode, lang }}
                  onDone={() => setDone(true)}
                />
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

/** The general feedback page (/geri-bildirim). */
export function FeedbackForm() {
  const { lang, t } = useLang();
  const [done, setDone] = useState(false);
  if (done) return <p className="ok card">{t('feedbackThanks')}</p>;
  return (
    <div className="card">
      <FeedbackFields kinds={GENERAL_FEEDBACK} fixed={{ lang }} onDone={() => setDone(true)} needText />
    </div>
  );
}
