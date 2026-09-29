'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { useLang } from './LangProvider';

/** Account page: the players I blocked, each with an "Unblock" button. */
export default function BlockedList() {
  const { t } = useLang();
  const [names, setNames] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api('/api/block')
      .then((d) => setNames(d.blocked))
      .catch((e) => setError(e.message));
  }, []);

  async function unblock(username) {
    try {
      await api('/api/block', { method: 'DELETE', body: { username } });
      setNames((list) => list.filter((n) => n !== username));
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="card">
      <h2>{t('blockedTitle')}</h2>
      {names === null && !error && <p className="muted">{t('loading')}</p>}
      {names?.length === 0 && <p className="muted">{t('blockedNone')}</p>}
      {names?.length > 0 && (
        <ul className="blocked-list">
          {names.map((n) => (
            <li key={n}>
              <strong>{n}</strong>
              <button type="button" onClick={() => unblock(n)}>
                {t('unblock')}
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="alert">{error}</p>}
    </div>
  );
}
