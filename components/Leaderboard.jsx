'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';
import { LENGTHS } from '@/lib/turkish';
import { LANGUAGES } from '@/lib/lang';
import { wordLangName } from '@/lib/i18n';
import PlayerName from './PlayerName';
import { useLang } from './LangProvider';

const BOARDS = [
  ['classic', 'boardClassic'],
  ['meaning', 'boardMeaning'],
  ['idiom', 'boardIdiom'],
  ['proverb', 'boardProverb'],
  ['opponent', 'boardOpponent'],
  ['liar', 'boardLiar'],
  ['letters', 'boardLetters'],
  ['grid', 'gridTitle'],
  ['tornado', 'tornadoTitle'],
  ['wordcalc', 'wordcalcTitle'],
];

// Turkish and English games have separate boards; `initialLang` (from ?lang=) or the
// interface language picks which one opens first. The Turkish / English tabs here only
// choose the board (whose games to show); they never change the interface language.
export default function Leaderboard({ initialMode = 'classic', initialLang = null }) {
  const { lang: uiLang, t } = useLang();
  const [mode, setMode] = useState(initialMode);
  const [wordLang, setWordLang] = useState(initialLang || uiLang);
  const [period, setPeriod] = useState('daily');
  const [length, setLength] = useState('');
  const [type, setType] = useState('');
  const [friendsOnly, setFriendsOnly] = useState(false);
  const [data, setData] = useState(null);
  const [canFilter, setCanFilter] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const qs = new URLSearchParams({ period, mode, lang: wordLang });
    if (length && (mode === 'classic' || (mode === 'opponent' && length !== 'mix'))) qs.set('length', length);
    if (type && ['classic', 'meaning', 'idiom', 'proverb'].includes(mode)) qs.set('type', type);
    if (friendsOnly) qs.set('friends', '1');
    setData(null);
    api(`/api/leaderboard?${qs}`)
      .then((d) => !cancelled && (setData(d), setCanFilter(Boolean(d.canFilterFriends)), setError(null)))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [mode, period, length, type, wordLang, friendsOnly]);

  const langName = wordLangName(uiLang, wordLang);

  const showCorrect = !['letters', 'grid', 'tornado', 'wordcalc'].includes(mode);
  return (
    <div className="leaderboard">
      <h1>{t('leaderboard')}</h1>
      <div className="tabs lang-tabs">
        {LANGUAGES.map((l) => (
          <button key={l} className={wordLang === l ? 'active' : ''} onClick={() => setWordLang(l)}>
            {wordLangName(uiLang, l)}
          </button>
        ))}
      </div>
      <div className="tabs mode-tabs">
        {BOARDS.map(([value, key]) => (
          <button key={value} className={mode === value ? 'active' : ''} onClick={() => setMode(value)}>
            {t(key)}
          </button>
        ))}
      </div>
      <div className="tabs">
        {['daily', 'weekly', 'alltime'].map((p) => (
          <button key={p} className={period === p ? 'active' : ''} onClick={() => setPeriod(p)}>
            {t(p)}
          </button>
        ))}
      </div>
      {canFilter && (
        <div className="tabs who-tabs" role="radiogroup" aria-label={t('lbWho')}>
          <button type="button" role="radio" aria-checked={!friendsOnly} className={!friendsOnly ? 'active' : ''} onClick={() => setFriendsOnly(false)}>
            {t('lbEveryone')}
          </button>
          <button type="button" role="radio" aria-checked={friendsOnly} className={friendsOnly ? 'active' : ''} onClick={() => setFriendsOnly(true)}>
            {t('lbFriends')}
          </button>
        </div>
      )}
      <div className="filters">
        {(mode === 'classic' || mode === 'opponent') && (
          <select value={mode === 'opponent' && length === 'mix' ? '' : length} onChange={(e) => setLength(e.target.value)} aria-label={t('ariaLength')}>
            <option value="">{t('allLengths')}</option>
            {LENGTHS.map((n) => (
              <option key={n} value={String(n)}>
                {t('nLetters', { n })}
              </option>
            ))}
            {mode === 'classic' && <option value="mix">{t('mixOption')}</option>}
          </select>
        )}
        {['classic', 'meaning', 'idiom', 'proverb'].includes(mode) && (
          <select value={type} onChange={(e) => setType(e.target.value)} aria-label={t('ariaType')}>
            <option value="">{t('allTypes')}</option>
            <option value="single">{t('typeSingle')}</option>
            <option value="serial">{t('typeSerial')}</option>
          </select>
        )}
      </div>
      <p className="muted small">
        <strong>{t('lbLangNote', { l: langName })}</strong> · {t({ daily: 'lbDescDaily', weekly: 'lbDescWeekly', alltime: 'lbDescAll' }[period])}{' '}
        {t(mode === 'classic' ? 'lbClassicNote' : 'lbModeNote')}
      </p>

      {/* Kelime türet, Kelime avı, Kasırga, Bir kelime bir işlem: every word typed counts, so "correct"
          would always be N/N; their boards show games and points only. */}
      {error && <p className="alert">{error}</p>}
      {!data && !error && <p className="muted center">{t('loading')}</p>}
      {data && data.rows.length === 0 && (
        <p className="muted center">
          {friendsOnly ? (
            <>
              {t('lbFriendsEmpty')} <Link href="/arkadaslar">{t('friends')}</Link>
            </>
          ) : (
            t('lbEmpty')
          )}
        </p>
      )}
      {data && data.rows.length > 0 && (
        <table className="card table">
          <thead>
            <tr>
              <th>#</th>
              <th>{t('colPlayer')}</th>
              <th>{t('colGames')}</th>
              {showCorrect && <th>{t(mode === 'liar' ? 'colWins' : 'colCorrect')}</th>}
              <th>{t('colPoints')}</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.username} className={r.isMe ? 'me' : ''}>
                <td>{r.rank}</td>
                <td>
                  <PlayerName username={r.username} isMe={r.isMe} />
                </td>
                <td>{r.games}</td>
                {showCorrect && <td>{`${r.wordsCorrect}/${r.wordsTotal}`}</td>}
                <td>
                  <strong>{r.score}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="center">
        <Link href="/">{t('backToGame')}</Link>
      </p>
    </div>
  );
}
