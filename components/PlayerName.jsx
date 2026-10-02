'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';
import { REPORT_REASONS, NOTE_MAX } from '@/lib/moderation-rules';
import { useLang } from './LangProvider';

/**
 * Another player's name. Tapping it opens a small panel to add them as a friend, report the player
 * (or the chat message next to it) and block them. Your own name is plain text.
 */
export default function PlayerName({ username, isMe = false, messageId = null, body = null, className = '' }) {
  const [open, setOpen] = useState(false);
  if (isMe || !username) return <span className={className}>{username}</span>;
  return (
    <>
      <button type="button" className={`player-name ${className}`} onClick={() => setOpen(true)} title={username}>
        {username}
      </button>
      {open && <PlayerDialog username={username} messageId={messageId} body={body} onClose={() => setOpen(false)} />}
    </>
  );
}

function PlayerDialog({ username, messageId, body, onClose }) {
  const { t } = useLang();
  const [reason, setReason] = useState(messageId ? 'offensive' : 'username');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // text shown after an action
  const [error, setError] = useState(null);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function report(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/api/report', { method: 'POST', body: { username, messageId, reason, note } });
      setDone(t('reportSent'));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function addFriend() {
    setBusy(true);
    setError(null);
    try {
      const res = await api('/api/friends', { method: 'POST', body: { action: 'request', username } });
      setDone(t(res.result === 'accepted' ? 'friendAccepted' : 'friendRequestSent', { name: username }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function block() {
    setBusy(true);
    setError(null);
    try {
      await api('/api/block', { method: 'POST', body: { username } });
      setDone(t('blockDone', { name: username }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div className="modal card" role="dialog" aria-modal="true" aria-label={t('reportPlayerTitle')} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{username}</h2>
          <button type="button" className="link-button" onClick={onClose} aria-label={t('close')}>
            ✕
          </button>
        </div>
        {done ? (
          <>
            <p className="ok">{done}</p>
            <button type="button" className="primary full" onClick={onClose}>
              {t('close')}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="primary full" onClick={addFriend} disabled={busy}>
              {t('friendAddButton')}
            </button>
            {body && (
              <figure className="reported-message">
                <figcaption className="muted small">{t('reportMessage')}</figcaption>
                <blockquote>{body}</blockquote>
              </figure>
            )}
            <form onSubmit={report} className="report-form">
              <fieldset>
                <legend>{t('reportReason')}</legend>
                {REPORT_REASONS.map((r) => (
                  <label key={r} className="check">
                    <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} />
                    <span>{t(`reason_${r}`)}</span>
                  </label>
                ))}
              </fieldset>
              <label>
                {t('reportNote')}
                <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={NOTE_MAX} rows={2} />
              </label>
              <button type="submit" className="primary full" disabled={busy}>
                {t('reportSend')}
              </button>
            </form>
            <button type="button" className="full danger-outline" onClick={block} disabled={busy}>
              {t('blockPlayer', { name: username })}
            </button>
            <p className="muted small">
              <Link href="/kurallar">{t('rulesLink')}</Link>
            </p>
          </>
        )}
        {error && <p className="alert">{error}</p>}
      </div>
    </div>
  );
}
