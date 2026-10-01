// "Oyuncu bul" filled-in opponents: the timeline of their game, worked out in advance (no database).
//
// When a lobby is still short of players after MATCH_FILL_SECONDS (never in Yalancıyı bul), an
// opponent is filled in. It doesn't play: its game follows a plan made when the match starts, with
// the same scoring as everyone else, a random skill (so it sometimes wins and sometimes loses) and
// human pacing (a 20-minute series takes several minutes, not seconds). Each plan is a list of events
// `{ at: seconds after the game start, set: { score, words_correct, current_position, status } }`;
// fillers.js applies the ones that are due whenever the room is looked at.

import {
  GRID_SECONDS,
  LETTERS_SECONDS,
  TORNADO_ROUNDS,
  TORNADO_ROUND_SECONDS,
  WORDCALC_STAGE_SECONDS,
  isClueMode,
  lettersPoints,
  maxGuessesFor,
  meaningTimeBonus,
  pointsFor,
  serialTimeBonus,
} from './scoring.js';
import { calcPoints } from './wordcalc-rules.js';

const between = (random, lo, hi) => lo + random() * (hi - lo);
const intBetween = (random, lo, hi) => Math.floor(between(random, lo, hi + 1));

/** A random skill for one game: 0.3 (struggles) … 0.85 (strong), most often in the middle. */
export function randomSkill(random = Math.random) {
  return 0.3 + 0.55 * ((random() + random()) / 2);
}

/**
 * Guess-the-word modes (Klasik, Kelime anlamı, Deyim, Atasözü, Rakibine sor): word by word, solved
 * on some try or missed, a few seconds to half a minute per try.
 *   words: [{ length, authorId? }] in order · type: 'single' | 'serial'
 * Rakibine sor: a missed word gives its author points (event.missAuthor).
 */
export function wordsPlan({ mode, type, words, skill, random = Math.random, limitSeconds }) {
  const events = [];
  let t = between(random, 4, 10);
  let score = 0;
  let correct = 0;
  const clue = isClueMode(mode);
  words.forEach((w, i) => {
    const max = maxGuessesFor(mode, w.length);
    const solved = random() < (clue ? 0.35 + 0.5 * skill : 0.45 + 0.45 * skill);
    // a stronger player needs fewer tries
    let tries = max;
    if (solved) {
      const spread = Math.max(1, max - 1);
      tries = Math.min(max, 1 + Math.floor(Math.pow(random(), 0.6 + skill) * spread) + (random() < 0.15 ? 1 : 0));
      if (tries < 2 && random() < 0.85) tries = 2; // first-try hits are rare
    }
    for (let k = 0; k < tries; k++) t += clue ? between(random, 14, 34) : between(random, 10, 28);
    if (limitSeconds) t = Math.min(t, limitSeconds - (words.length - i) * 3);
    const points = pointsFor(mode, w.length, tries, solved, 0);
    score += points;
    if (solved) correct += 1;
    events.push({
      at: Math.round(t),
      set: { score, words_correct: correct, current_position: i + 1 },
      ...(mode === 'opponent' && !solved && w.authorId ? { missAuthor: { authorId: w.authorId, length: w.length } } : {}),
    });
    t += between(random, 2, 6); // reading the answer, "next word"
  });
  // the end: series earn the time bonus like everyone else
  const last = events.at(-1);
  if (last) {
    let bonus = 0;
    if (type === 'serial' && mode !== 'opponent') {
      bonus = clue
        ? meaningTimeBonus(last.at, correct, words.length)
        : serialTimeBonus(words.map((w) => w.length), last.at, correct, words.length);
    }
    last.set = { ...last.set, score: score + bonus, status: 'finished', time_bonus: bonus };
  }
  return events;
}

/**
 * Timed word modes (Kelime türet, Kelime Avı, Kelime Kasırgası): words found one by one during the
 * game, mostly short ones, longer for a stronger player.
 */
export function foundWordsPlan({ mode, skill, random = Math.random, factors, lengths }) {
  const seconds = mode === 'tornado' ? TORNADO_ROUNDS * TORNADO_ROUND_SECONDS : mode === 'grid' ? GRID_SECONDS : LETTERS_SECONDS;
  const events = [];
  let score = 0;
  let count = 0;
  const lengthFor = () => {
    const r = random();
    const top = mode === 'tornado' ? 7 : mode === 'grid' ? 8 : 8;
    const n = 3 + Math.floor(Math.pow(r, 1.6 - skill) * (top - 2));
    return Math.min(top, Math.max(3, n));
  };
  if (mode === 'tornado') {
    for (let round = 0; round < TORNADO_ROUNDS; round++) {
      // factors / lengths: each round's points factor and word length; harder rules, fewer words
      const factor = factors?.[round] ?? (round >= 5 ? 2 : 1);
      const words = Math.max(0, Math.round(between(random, 0, 1.4 + 2.2 * skill) - (factor >= 2 ? 0.8 : 0)));
      for (let k = 0; k < words; k++) {
        const at = round * TORNADO_ROUND_SECONDS + between(random, 3, TORNADO_ROUND_SECONDS - 1);
        score += lettersPoints(lengths?.[round] ?? lengthFor()) * factor;
        count += 1;
        events.push({ at: Math.round(at), set: { score, words_correct: count, word_count: count } });
      }
    }
  } else {
    const total = Math.round(between(random, 3, 6) + skill * (mode === 'grid' ? 9 : 14) * between(random, 0.7, 1.2));
    const times = Array.from({ length: total }, () => between(random, 6, seconds - 4)).sort((a, b) => a - b);
    for (const at of times) {
      score += lettersPoints(lengthFor());
      count += 1;
      events.push({ at: Math.round(at), set: { score, words_correct: count, word_count: count } });
    }
  }
  events.sort((a, b) => a.at - b.at);
  // fix the running totals after sorting
  let s = 0;
  events.forEach((e, i) => {
    s = e.set.score;
    e.set.words_correct = i + 1;
    e.set.word_count = i + 1;
  });
  events.push({ at: seconds, set: { score: s, words_correct: events.length, word_count: events.length, status: 'finished' } });
  return events;
}

/**
 * Bir kelime bir işlem: per round a word (its length) and a numbers answer (distance, steps), each
 * within the stage's 60 seconds. Events also carry the answers (`answer`) for the room's scoring.
 */
export function wordcalcPlan({ rounds, skill, random = Math.random }) {
  const events = [];
  let t = 0;
  let score = 0;
  let words = 0;
  for (let i = 0; i < rounds; i++) {
    // word stage
    t += between(random, 22, WORDCALC_STAGE_SECONDS - 4);
    const length = Math.min(9, Math.max(3, Math.round(4 + skill * 4 + between(random, -1.6, 1.4))));
    score += length;
    words += 1;
    events.push({
      at: Math.round(t),
      answer: { round_no: i, stage: 'word', word_len: length, points: length },
      set: { score, words_correct: words, current_position: 2 * i + 1, stage_started_at: true },
    });
    // numbers stage
    t += between(random, 25, WORDCALC_STAGE_SECONDS - 4);
    const exact = random() < 0.15 + 0.45 * skill;
    const distance = exact ? 0 : Math.max(1, Math.round(Math.pow(random(), 1.5) * (40 - 30 * skill)));
    const ops = intBetween(random, 2, 5);
    const points = calcPoints(distance);
    score += points;
    events.push({
      at: Math.round(t),
      answer: { round_no: i, stage: 'calc', distance, ops, points },
      set: { score, words_correct: words, current_position: 2 * i + 2, stage_started_at: true },
    });
  }
  events.at(-1).set.status = 'finished';
  return events;
}

/** Usernames that look like real players of the language (checked against the username rules). */
const NAMES = {
  tr: ['ayse', 'mehmet', 'zeynep', 'emre', 'elif', 'burak', 'selin', 'can', 'deniz', 'merve', 'ahmet', 'ece', 'mert', 'irem', 'kerem', 'busra', 'onur', 'gizem', 'yusuf', 'esra', 'baris', 'ceren', 'tolga', 'dilara', 'serkan', 'nazli', 'umut', 'sena', 'berk', 'ipek'],
  en: ['emma', 'jack', 'olivia', 'harry', 'sophie', 'liam', 'grace', 'noah', 'chloe', 'oscar', 'lucy', 'ethan', 'mia', 'james', 'ella', 'ben', 'amelia', 'leo', 'ruby', 'sam', 'zoe', 'max', 'holly', 'dan', 'kate', 'tom', 'anna', 'josh', 'beth', 'luke'],
  de: ['lena', 'jonas', 'mia', 'lukas', 'hannah', 'felix', 'lea', 'paul', 'emma', 'leon', 'marie', 'finn', 'sophie', 'elias', 'clara', 'noah', 'anna', 'tim', 'laura', 'max', 'jana', 'nico', 'lisa', 'jan', 'nele', 'ben', 'sarah', 'tobi', 'julia', 'moritz'],
  fr: ['lea', 'lucas', 'chloe', 'hugo', 'manon', 'louis', 'camille', 'jules', 'ines', 'nathan', 'sarah', 'theo', 'emma', 'leo', 'jade', 'arthur', 'lola', 'raphael', 'zoe', 'tom', 'clara', 'enzo', 'lou', 'maxime', 'julie', 'paul', 'eva', 'adam', 'alice', 'noe'],
  es: ['lucia', 'pablo', 'sofia', 'hugo', 'maria', 'daniel', 'paula', 'alvaro', 'carla', 'diego', 'laura', 'mario', 'sara', 'javi', 'elena', 'adrian', 'marta', 'ivan', 'irene', 'sergio', 'ana', 'raul', 'nuria', 'alex', 'clara', 'jorge', 'alba', 'dani', 'eva', 'marcos'],
  it: ['giulia', 'luca', 'sofia', 'marco', 'chiara', 'matteo', 'sara', 'andrea', 'martina', 'davide', 'elena', 'simone', 'anna', 'fede', 'giorgia', 'paolo', 'alice', 'gabri', 'irene', 'pietro', 'marta', 'tommaso', 'laura', 'enrico', 'bea', 'nico', 'elisa', 'ale', 'vale', 'dario'],
};
const LETTERS = 'abcdefghijklmnoprstuvyz';

/** A username for a filled-in opponent of this language, e.g. "elif.k", "mert_94", "zeynep27". */
export function fillerName(lang, random = Math.random) {
  const list = NAMES[lang] ?? NAMES.en;
  const name = list[Math.floor(random() * list.length)];
  const style = random();
  const digits = String(intBetween(random, 1, 99)).padStart(random() < 0.5 ? 2 : 1, '0');
  const initial = LETTERS[Math.floor(random() * LETTERS.length)];
  if (style < 0.3) return `${name}${digits}`;
  if (style < 0.5) return `${name}_${digits}`;
  if (style < 0.7) return `${name}.${initial}`;
  if (style < 0.85) return `${name}_${initial}${initial === 'x' ? 'y' : LETTERS[(LETTERS.indexOf(initial) + 3) % LETTERS.length]}`;
  return `${initial}${name}${intBetween(random, 70, 99)}`;
}
