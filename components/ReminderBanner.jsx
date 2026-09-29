'use client';

import { useEffect, useState } from 'react';
import { appReminder } from '@/lib/app-bridge';
import { useLang } from './LangProvider';

const DISMISSED = 'kelime_reminder_banner';

/** In the Android app, while the daily reminder is off: a small card offering it (once). */
export default function ReminderBanner() {
  const { t } = useLang();
  const [show, setShow] = useState(false);

  useEffect(() => {
    const r = appReminder();
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISSED) === '1';
    } catch {
      dismissed = true;
    }
    if (r && !dismissed && r.status() === 'off' && !r.settings().enabled) setShow(true);
  }, []);

  function hide() {
    try {
      localStorage.setItem(DISMISSED, '1');
    } catch {
      // ignore
    }
    setShow(false);
  }

  function enable() {
    const r = appReminder();
    const s = r.settings();
    r.set({ enabled: true, hour: s.hour, minute: s.minute, title: t('pushDailyTitle'), body: t('pushDailyBody') });
    hide();
  }

  if (!show) return null;
  return (
    <div className="card push-banner">
      <p>{t('notifText')}</p>
      <div className="actions">
        <button type="button" className="primary" onClick={enable}>
          {t('notifEnable')}
        </button>
        <button type="button" onClick={hide}>
          {t('notifLater')}
        </button>
      </div>
    </div>
  );
}
