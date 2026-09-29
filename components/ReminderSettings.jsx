'use client';

import { useEffect, useState } from 'react';
import { appReminder } from '@/lib/app-bridge';
import { useLang } from './LangProvider';

/**
 * Account page: the daily reminder of the Android app. It lives only on the phone (the app sets an
 * alarm and shows the notification itself); nothing is stored on the server.
 */
export default function ReminderSettings() {
  const { t } = useLang();
  const [app, setApp] = useState(undefined);
  const [status, setStatus] = useState('off');
  const [settings, setSettings] = useState({ enabled: false, hour: 19, minute: 0 });

  useEffect(() => {
    const r = appReminder();
    setApp(r);
    if (!r) return undefined;
    setStatus(r.status());
    setSettings(r.settings());
    window.__kelimeReminderChanged = (s) => {
      setStatus(s);
      setSettings(r.settings());
    };
    return () => {
      delete window.__kelimeReminderChanged;
    };
  }, []);

  function save(next) {
    const merged = { ...settings, ...next };
    setSettings(merged);
    app.set({ ...merged, title: t('pushDailyTitle'), body: t('pushDailyBody') });
  }

  if (app === undefined) return null;
  const time = `${String(settings.hour).padStart(2, '0')}:${String(settings.minute).padStart(2, '0')}`;
  return (
    <div className="card push-settings">
      <h2>{t('notifTitle')}</h2>
      <p className="muted">{app ? t('notifText') : t('notifOnlyApp')}</p>
      {app && status === 'denied' && (
        <>
          <p className="alert">{t('notifDenied')}</p>
          <button type="button" onClick={() => app.openSettings()}>
            {t('notifOpenSettings')}
          </button>
        </>
      )}
      {app && status !== 'denied' && (
        <>
          <label className="check">
            <input type="checkbox" checked={settings.enabled} onChange={(e) => save({ enabled: e.target.checked })} />
            <span>{t('notifDaily')}</span>
          </label>
          <label className="reminder-time">
            {t('notifTime')}
            <input
              type="time"
              value={time}
              onChange={(e) => {
                const [h, m] = e.target.value.split(':').map(Number);
                if (Number.isFinite(h) && Number.isFinite(m)) save({ hour: h, minute: m });
              }}
            />
          </label>
        </>
      )}
    </div>
  );
}
