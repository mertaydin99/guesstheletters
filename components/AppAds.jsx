'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { appAds } from '@/lib/app-bridge';
import { PREMIUM_COUNT } from '@/lib/cosmetics';
import { useLang } from './LangProvider';

/**
 * Android app only (nothing on the website): when the player leaves a game or room page, the app
 * may show its full-screen ad (every 3rd finished game, not for "Reklamları kaldır" buyers). Right
 * after one, a pop-up offers "Reklamları kaldır".
 */
export default function AppAds() {
  const pathname = usePathname();
  const last = useRef(pathname);
  const [ads, setAds] = useState(null);
  const [offer, setOffer] = useState(false);

  useEffect(() => {
    const a = appAds();
    setAds(a);
    if (!a) return undefined;
    window.__kelimeInterstitialDone = () => {
      if (!a.adFree()) setOffer(true);
    };
    return () => {
      delete window.__kelimeInterstitialDone;
    };
  }, []);

  useEffect(() => {
    const was = last.current;
    last.current = pathname;
    if (ads && was !== pathname && /^\/(game|room)\//.test(was ?? '')) ads.breakPoint();
  }, [pathname, ads]);

  if (!ads || !offer) return null;
  return <RemoveAdsPopup ads={ads} onClose={() => setOffer(false)} />;
}

function RemoveAdsPopup({ ads, onClose }) {
  const { t } = useLang();
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const price = ads.price();
  return (
    <div className="modal-backdrop invite-backdrop" role="presentation" onClick={onClose}>
      <div className="modal card invite-popup" role="dialog" aria-modal="true" aria-labelledby="noads-title" onClick={(e) => e.stopPropagation()}>
        <div className="invite-icon" aria-hidden="true">
          ✨
        </div>
        <h2 id="noads-title">{t('removeAdsTitle')}</h2>
        <p className="invite-text">{t('removeAdsText', { n: PREMIUM_COUNT })}</p>
        <p className="small">
          <Link href="/kozmetik" onClick={onClose}>
            {t('looksTitle')} →
          </Link>
        </p>
        <button
          type="button"
          className="primary big full"
          onClick={() => {
            ads.buyRemoveAds();
            onClose();
          }}
        >
          {price ? t('removeAdsBuyPrice', { p: price }) : t('removeAdsBuy')}
        </button>
        <button type="button" className="full" onClick={onClose}>
          {t('inviteLater')}
        </button>
      </div>
    </div>
  );
}

/** Account page: "Reklamları kaldır" (Android app only). */
export function RemoveAdsCard() {
  const { t } = useLang();
  const [ads, setAds] = useState(null);
  const [free, setFree] = useState(false);
  const [price, setPrice] = useState('');

  useEffect(() => {
    const a = appAds();
    setAds(a);
    if (!a) return undefined;
    setFree(a.adFree());
    setPrice(a.price());
    // the app's answer after a purchase (window.__kelimeAdFree → 'kelime:adfree', components/Cosmetics.jsx)
    const onFree = (e) => setFree(Boolean(e.detail?.free) || a.adFree());
    window.addEventListener('kelime:adfree', onFree);
    // the price arrives from Google Play a moment after the app starts
    const timer = setInterval(() => setPrice(a.price()), 2000);
    return () => {
      clearInterval(timer);
      window.removeEventListener('kelime:adfree', onFree);
    };
  }, []);

  if (!ads) return null;
  return (
    <div className="card remove-ads">
      <h2>{t('removeAdsTitle')}</h2>
      {free ? (
        <p className="ok">{t('removeAdsDone')}</p>
      ) : (
        <>
          <p className="muted">{t('removeAdsText', { n: PREMIUM_COUNT })}</p>
          <button type="button" className="primary" onClick={() => ads.buyRemoveAds()}>
            {price ? t('removeAdsBuyPrice', { p: price }) : t('removeAdsBuy')}
          </button>
        </>
      )}
      <p className="small">
        <Link href="/kozmetik">{t('looksTitle')} →</Link>
      </p>
      {ads.privacyRequired() && (
        <p className="small">
          <button type="button" className="link-button" onClick={() => ads.privacyOptions()}>
            {t('adPrivacy')}
          </button>
        </p>
      )}
    </div>
  );
}
