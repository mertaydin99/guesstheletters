'use client';

import { useEffect, useState } from 'react';
import { appReminder } from '@/lib/app-bridge';
import { useLang } from './LangProvider';

// Remembered on the phone: the player has answered (either way), don't ask again.
const ASKED = 'kelime_notif_asked';
const OLD_DISMISSED = 'kelime_reminder_banner'; // the earlier card's "Not now"

function asked() {
  try {
    return localStorage.getItem(ASKED) === '1' || localStorage.getItem(OLD_DISMISSED) === '1';
  } catch {
    return true; // no storage: never nag
  }
}
function markAsked() {
  try {
    localStorage.setItem(ASKED, '1');
  } catch {
    // ignore
  }
}

/**
 * Android app only: when a logged-in player opens the app for the first time (a new sign-up right
 * away, others on their next launch), a pop-up asks whether to allow notifications for the daily
 * reminders (12:00 and 18:00, phone time; no time to choose). "Allow" turns the reminder on and Android then shows its own permission window; "Not
 * now" is remembered. Skipped when the reminder is already on or notifications are blocked in the
 * phone's settings; the Account page can change it any time. Nothing is sent to any server.
 */
export default function NotificationPrompt() {
  const { t } = useLang();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const r = appReminder();
    if (!r || asked()) return;
    const s = r.settings();
    if (s.enabled || r.status() === 'on' || r.status() === 'denied') return;
    // a moment after the page appears, like other apps
    const timer = setTimeout(() => setOpen(true), 600);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && later();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function allow() {
    const r = appReminder();
    // Times are set automatically: 12:00 and 18:00 in the phone's time zone (app 1.3+). An older app
    // gets one reminder at 12:00.
    if (r) r.set({ enabled: true, hour: 12, minute: 0, title: t('pushDailyTitle'), body: t('pushDailyBody') });
    markAsked();
    setOpen(false);
  }

  function later() {
    markAsked();
    setOpen(false);
  }

  if (!open) return null;
  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal card notif-prompt" role="dialog" aria-modal="true" aria-labelledby="notif-ask-title">
        <div className="notif-bell" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="30" height="30">
            <path
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"
            />
          </svg>
        </div>
        <h2 id="notif-ask-title">{t('notifAskTitle')}</h2>
        <p>{t('notifAskText')}</p>
        <p className="muted small">{t('notifAskNote')}</p>
        <div className="notif-actions">
          <button type="button" className="primary" onClick={allow}>
            {t('notifAllow')}
          </button>
          <button type="button" onClick={later}>
            {t('notifLater')}
          </button>
        </div>
      </div>
    </div>
  );
}
