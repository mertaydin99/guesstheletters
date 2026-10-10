// "Oyuncu bul" filled-in opponents: how they play, decided step by step (no database here).
//
// They don't follow a fixed script any more: every time the room is looked at, each one takes the
// steps that are due, and each step is sized on the real players in the room — how long they take
// per word, how often they are right, how many points they have. So a filled-in opponent plays at
// about the real players' pace and level, never exactly (each has its own "profile": a bit slower or
// faster, a bit weaker or stronger), and it holds back when it gets too far ahead and catches up a
// little when far behind, so games stay close and are won or lost either way.
// All randomness comes from noise(seed, …), so a step decided twice gives the same answer.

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
import { MATCH_FILL_SECONDS, MAX_ROOM_PLAYERS } from './scoring.js';
import { minPlayersFor } from './match-rules.js';

const NO_FILL_MODES = ['liar'];

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const intBetween = (random, lo, hi) => lo + Math.floor(random() * (hi - lo + 1));

/** A stable random number in [0, 1) for (seed, step, what). */
export function noise(seed, step, salt = 0) {
  let h = (seed ^ Math.imul(step + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * A new filled-in opponent's profile: pace (×time a real player takes: 1-1.5, so usually a bit
 * slower), acc (×how often a real player is right: 0.7-0.95), seed.
 */
export function fillerProfile(random = Math.random) {
  return {
    pace: 1 + 0.5 * random(),
    acc: 0.7 + 0.25 * random(),
    seed: Math.floor(random() * 2 ** 31),
  };
}

/** Seconds per word when no real player has finished one yet (a typical human). */
const DEFAULT_WORD_SECONDS = { classic: 100, meaning: 95, idiom: 90, proverb: 90, opponent: 100 };

/** No progress from the real players for this long: they count as idle (seconds). */
export const IDLE_SECONDS = { words: 150, letters: 60, grid: 60, tornado: 40 };

/**
 * Real players' pace and level in a guess-the-word game. `humans`: their games
 * [{ position, correct, score, elapsed (s since their start, or until they finished), finished }].
 * `activity`: { idleFor (s since any real player last moved on), lastProgress (s after the start
 * when that was) }. A real player who sits idle doesn't slow the opponents down, and one who is
 * idle or doing badly gets no help: then `relaxed` is set and the opponents play at their own pace
 * and level, so the gap opens.
 */
export function humanWordStats(mode, humans, activity = {}) {
  const base = DEFAULT_WORD_SECONDS[mode] ?? 100;
  const last = activity.lastProgress ?? null;
  const per = humans.filter((h) => h.position > 0).map((h) => Math.min(h.elapsed, last ?? h.elapsed) / h.position);
  const done = humans.reduce((t, h) => t + h.position, 0);
  const correct = humans.reduce((t, h) => t + h.correct, 0);
  const leader = humans.reduce((best, h) => (!best || h.score > best.score ? h : best), null);
  const idle = (activity.idleFor ?? 0) > IDLE_SECONDS.words && humans.some((h) => !h.finished);
  const rate = done ? correct / done : 0.6;
  const low = done >= 2 && rate < 0.35;
  return {
    perWord: idle || !per.length ? base : clamp(per.reduce((a, b) => a + b, 0) / per.length, 20, 300),
    rate,
    leaderScore: leader?.score ?? 0,
    leaderPlaying: Boolean(leader && !leader.finished),
    relaxed: idle || low,
  };
}

/**
 * Guess-the-word modes (Klasik, Kelime anlamı, Deyim, Atasözü, Rakibine sor): the opponent's word
 * number `i` (0-based) of `length` letters. Returns { seconds (it takes), solved, tries, points }.
 *   bot: { score }   stats: humanWordStats(…)
 */
export function wordStep({ mode, i, length, profile, stats, bot }) {
  const max = maxGuessesFor(mode, length);
  const seconds = stats.perWord * profile.pace * (0.75 + 0.5 * noise(profile.seed, i, 1));
  const typical = pointsFor(mode, length, Math.min(max, 3), true, 0);
  // its own level (0.5-0.8), or the real players' level when they are playing properly
  const own = 0.5 + (profile.acc - 0.75);
  let p = stats.relaxed ? own : clamp(stats.rate * profile.acc, isClueMode(mode) ? 0.25 : 0.3, 0.9);
  const lead = bot.score - stats.leaderScore;
  if (!stats.relaxed && stats.leaderPlaying && lead > typical) p = 0.08; // too far ahead of a good player: miss this one
  else if (lead < -2 * typical) p = Math.min(0.92, p + 0.25); // far behind: catch up a bit
  const solved = noise(profile.seed, i, 2) < p;
  // a solved word takes a few tries (rarely the first), so its points stay human-like
  const tries = solved ? clamp(Math.round(2 + noise(profile.seed, i, 3) * (max - 1.5)), 1, max) : max;
  return { seconds, solved, tries, points: pointsFor(mode, length, tries, solved, 0) };
}

/** Series: the time bonus at the end, like everyone else's. */
export function seriesBonus({ mode, type, lengths, seconds, correct }) {
  if (type !== 'serial' || mode === 'opponent') return 0;
  return isClueMode(mode)
    ? meaningTimeBonus(seconds, correct, lengths.length, lengths)
    : serialTimeBonus(lengths, seconds, correct, lengths.length);
}

/** How long the timed word modes last. */
export function timedSeconds(mode) {
  return mode === 'tornado' ? TORNADO_ROUNDS * TORNADO_ROUND_SECONDS : mode === 'grid' ? GRID_SECONDS : LETTERS_SECONDS;
}

/** The Word builder word length whose points are closest to `points` (3-8 letters). */
function lengthFor(points) {
  let best = 4;
  for (let n = 3; n <= 8; n++) if (Math.abs(lettersPoints(n) - points) < Math.abs(lettersPoints(best) - points)) best = n;
  return best;
}

/**
 * Timed word modes (Kelime türet, Kelime Avı, Kelime Kasırgası): the opponent's next found word
 * (number `i`). `humans`: [{ words, score, elapsed, finished }]. `round` (tornado) gives the asked
 * length and the points factor. `activity`: as in humanWordStats. Returns { gap (seconds after its
 * previous word), points, skip }. An idle or weak real player gets no help (the opponent keeps its
 * own pace and level).
 */
export function foundStep({ mode, i, profile, humans, bot, round, activity = {} }) {
  const defaults = { letters: 22, grid: 20, tornado: 12 };
  const last = activity.lastProgress ?? null;
  const elapsed = Math.max(0, ...humans.map((h) => h.elapsed));
  const idle = (activity.idleFor ?? 0) > IDLE_SECONDS[mode] && humans.some((h) => !h.finished);
  const ownWord = mode === 'tornado' ? lettersPoints(5) : lettersPoints(4);
  const leader = humans.reduce((best, h) => (!best || h.score > best.score ? h : best), null);
  // weak: far under what an ordinary player has by now
  const low = elapsed > 40 && (leader?.score ?? 0) < 0.3 * (elapsed / defaults[mode]) * ownWord;
  const relaxed = idle || low;
  const gaps = humans.filter((h) => h.words > 0).map((h) => Math.min(h.elapsed, last ?? h.elapsed) / h.words);
  const humanGap = relaxed || !gaps.length ? defaults[mode] : gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const avgPoints = (() => {
    const w = humans.reduce((t, h) => t + h.words, 0);
    return w && !relaxed ? humans.reduce((t, h) => t + h.score, 0) / w : null;
  })();
  // a word now and then: the gap the real players leave, a bit longer or shorter
  let gap =
    clamp(humanGap, mode === 'tornado' ? 4 : 6, 60) *
    (mode === 'tornado' ? profile.pace * 1.08 : 0.8 + 0.3 * (profile.pace - 0.9)) *
    (0.6 + 0.8 * noise(profile.seed, i, 4));
  let points;
  if (mode === 'tornado') {
    const len = round?.length ?? 5;
    points = lettersPoints(len) * (round?.factor ?? 1);
  } else {
    const target = (avgPoints ?? ownWord * 1.4) * (profile.acc + 0.1) * (0.7 + 0.6 * noise(profile.seed, i, 5));
    points = lettersPoints(lengthFor(target));
  }
  const lead = bot.score + points - (leader?.score ?? 0);
  // too far ahead of a real player who is playing properly: no word now
  const skip = Boolean(!relaxed && leader && !leader.finished && lead > Math.max(points, 40));
  if ((leader?.score ?? 0) - bot.score > 4 * points) gap *= 0.6; // far behind: a bit quicker
  return { gap, points, skip };
}

/**
 * Bir kelime bir işlem: the opponent's answer to stage `stage` ('word' | 'calc') of round `r`.
 *   human: what real players answered for it [{ seconds, wordLen, distance }] (empty: nobody yet)
 * Returns { seconds (after its stage started), wordLen | distance, ops, points }.
 */
export function wordcalcStep({ r, stage, profile, human, behind }) {
  const k = r * 2 + (stage === 'calc' ? 1 : 0);
  const max = WORDCALC_STAGE_SECONDS - 3;
  const known = human.length ? human.reduce((t, h) => t + h.seconds, 0) / human.length : null;
  const seconds = clamp(
    known !== null ? known * profile.pace * (0.8 + 0.4 * noise(profile.seed, k, 6)) : max * (0.65 + 0.33 * noise(profile.seed, k, 6)),
    12,
    max,
  );
  const n = noise(profile.seed, k, 7);
  if (stage === 'word') {
    const best = Math.max(0, ...human.map((h) => h.wordLen ?? 0));
    const own = 5 + Math.floor(noise(profile.seed, k, 8) * 2); // 5-6 letters
    const ref = best >= 4 ? best : Math.max(best, own); // a very weak or missing answer doesn't pull the opponent down
    const offset = n < 0.18 ? -2 : n < 0.48 ? -1 : n < 0.86 ? 0 : 1;
    const wordLen = clamp(ref + offset + (behind ? 1 : 0), 3, 9);
    return { seconds, wordLen, points: wordLen };
  }
  const ds = human.map((h) => h.distance).filter((d) => d !== null && d !== undefined);
  let distance;
  if (ds.length && Math.min(...ds) <= 25) {
    const d = Math.min(...ds);
    if (d === 0) distance = n < 0.35 * profile.acc + (behind ? 0.2 : 0) ? 0 : 1 + Math.floor(noise(profile.seed, k, 9) * 8);
    else distance = Math.max(0, Math.round(d * (0.4 + 1.4 * n)));
  } else {
    distance = n < 0.2 ? 0 : 1 + Math.floor(Math.pow(noise(profile.seed, k, 9), 1.5) * 30);
  }
  const ops = 2 + Math.floor(noise(profile.seed, k, 10) * 4);
  return { seconds, distance, ops, points: calcPoints(distance) };
}

/**
 * Is this lobby due a(nother) filled-in opponent? Short of players for MATCH_FILL_SECONDS, not
 * Yalancıyı bul, only one real player in it; up to 2-4 players in all (per room), each next one a few
 * seconds after the previous, and not in the last seconds of the countdown.
 *   counts: { total, humans, bots, lastBotAt }
 */
export function needsFiller(room, counts, now = new Date()) {
  if (NO_FILL_MODES.includes(room.mode) || room.phase !== 'lobby' || !room.matchmaking) return false;
  const { total, humans, bots, lastBotAt } = counts;
  if (humans < 1 || humans >= 2) return false;
  if (now - new Date(room.created_at) < MATCH_FILL_SECONDS * 1000) return false;
  const target = Math.min(MAX_ROOM_PLAYERS, Math.max(minPlayersFor(room.mode), 2 + (room.id % 3)));
  if (total >= target) return false;
  if (bots > 0 && lastBotAt && now - new Date(lastBotAt) < (4 + ((room.id * 7 + bots * 11) % 7)) * 1000) return false;
  if (room.deadline_at && new Date(room.deadline_at) - now < 3000) return false;
  return true;
}

/**
 * Names for filled-in opponents, per language: first names (written the way people of that country
 * write them), surnames, and a few words people put in game nicknames. No name is in two lists.
 */
const NAMES = {
  tr: {
    order: 'an',
    adj: ['mavi', 'kırmızı', 'yeşil', 'sarı', 'mor', 'turuncu', 'beyaz', 'siyah', 'gri', 'pembe', 'hızlı', 'sessiz', 'neşeli', 'uykulu', 'cesur', 'kurnaz', 'tatlı', 'minik', 'koca', 'yaramaz', 'şanslı', 'gizemli', 'sakin', 'deli', 'akıllı', 'çılgın', 'uçan', 'gezgin', 'yalnız', 'mutlu', 'şirin', 'sevimli', 'vahşi', 'tembel', 'çalışkan', 'meraklı', 'parlak', 'karanlık', 'soğuk', 'sıcak', 'altın', 'gümüş', 'bulutlu', 'yıldızlı', 'gececi', 'rüzgarlı', 'dalgın', 'atik', 'çevik', 'haylaz'],
    noun: ['kedi', 'tilki', 'kurt', 'aslan', 'kartal', 'baykuş', 'panda', 'kaplan', 'sincap', 'kirpi', 'ayı', 'tavşan', 'penguen', 'yunus', 'balina', 'ahtapot', 'kelebek', 'arı', 'karınca', 'papağan', 'şahin', 'ceylan', 'kuzu', 'köpek', 'fil', 'zürafa', 'martı', 'leylek', 'bulut', 'yıldız', 'ay', 'güneş', 'deniz', 'dalga', 'rüzgar', 'fırtına', 'şimşek', 'yağmur', 'dağ', 'orman', 'nehir', 'ada', 'çiçek', 'lale', 'gül', 'papatya', 'elma', 'kiraz', 'çilek', 'limon', 'nar', 'simit', 'çay', 'kahve', 'lokum', 'kalem', 'kitap', 'harf', 'kelime', 'bulmaca', 'roket', 'gemi', 'pusula', 'fener', 'şövalye', 'ninja', 'korsan', 'büyücü', 'kaşif', 'kaptan', 'dedektif', 'ejder', 'kartopu'],
    first: ['ayşe', 'mehmet', 'zeynep', 'emre', 'elif', 'burak', 'selin', 'can', 'deniz', 'merve', 'ahmet', 'ece', 'mert', 'irem', 'kerem', 'büşra', 'onur', 'gizem', 'yusuf', 'esra', 'barış', 'ceren', 'tolga', 'dilara', 'serkan', 'nazlı', 'umut', 'sena', 'berk', 'ipek', 'oğuz', 'şeyma', 'hakan', 'tuğba', 'furkan', 'gökçe', 'çağrı', 'özge', 'kaan', 'damla', 'arda', 'hilal', 'efe', 'sude', 'ömer', 'pınar', 'cem', 'aslı', 'eren', 'yağmur', 'batuhan', 'melis', 'uğur', 'duygu', 'alper', 'hande', 'serhat', 'gül', 'ilker', 'beyza', 'doruk', 'ezgi', 'sinan', 'şule', 'tuna', 'ebru', 'volkan', 'nur', 'çağla', 'ozan', 'bengü', 'egemen', 'sıla', 'murat', 'fatma', 'ali', 'emine', 'hasan', 'kübra', 'ilayda'],
    last: ['yılmaz', 'kaya', 'demir', 'şahin', 'çelik', 'yıldız', 'yıldırım', 'öztürk', 'aydın', 'özdemir', 'arslan', 'doğan', 'kılıç', 'aslan', 'çetin', 'kara', 'koç', 'kurt', 'özkan', 'şimşek', 'polat', 'korkmaz', 'erdem', 'güneş', 'aktaş'],
    words: ['kral', 'usta', 'kelimeci', 'bulmaca', 'harfçi', 'avcı', 'tr', 'sözcük'],
    tails: ['34', '06', '35', '16', '07', '01', '42', '61', '55', '27'],
  },
  en: {
    order: 'an',
    adj: ['blue', 'red', 'green', 'golden', 'silver', 'quick', 'quiet', 'happy', 'sleepy', 'brave', 'clever', 'tiny', 'mighty', 'lucky', 'sneaky', 'cosmic', 'fuzzy', 'wild', 'lazy', 'curious', 'shiny', 'dark', 'frosty', 'sunny', 'misty', 'rusty', 'swift', 'bold', 'calm', 'crazy', 'jolly', 'witty', 'nimble', 'salty', 'spicy', 'cozy', 'stormy', 'lunar', 'solar', 'electric', 'mystic', 'noble', 'rapid', 'silent', 'gentle', 'fierce', 'humble', 'jazzy', 'mellow', 'retro'],
    noun: ['fox', 'wolf', 'lion', 'eagle', 'owl', 'panda', 'tiger', 'otter', 'badger', 'hedgehog', 'bear', 'rabbit', 'penguin', 'dolphin', 'whale', 'octopus', 'butterfly', 'bee', 'falcon', 'raven', 'hawk', 'deer', 'pony', 'puppy', 'kitten', 'moose', 'koala', 'turtle', 'seagull', 'cloud', 'star', 'moon', 'comet', 'ocean', 'wave', 'storm', 'thunder', 'rain', 'snow', 'mountain', 'forest', 'river', 'island', 'rose', 'maple', 'cherry', 'lemon', 'mango', 'pickle', 'waffle', 'pancake', 'muffin', 'cookie', 'pencil', 'book', 'letter', 'puzzle', 'rocket', 'ship', 'compass', 'lantern', 'knight', 'ninja', 'pirate', 'wizard', 'explorer', 'captain', 'detective', 'ranger', 'voyager'],
    first: ['emily', 'jack', 'olivia', 'harry', 'charlotte', 'liam', 'grace', 'ethan', 'chloe', 'oscar', 'lucy', 'george', 'amelia', 'james', 'ella', 'ben', 'isla', 'alfie', 'ruby', 'sam', 'freya', 'henry', 'holly', 'dan', 'kate', 'ryan', 'megan', 'josh', 'beth', 'luke', 'jessica', 'connor', 'abby', 'tyler', 'hannah', 'mike', 'ashley', 'kevin', 'lauren', 'jake', 'brooke', 'kyle', 'amy', 'chris', 'rachel', 'nathan', 'sophie', 'matt', 'katie', 'will', 'jenny', 'tom', 'zoe', 'owen', 'molly', 'dylan', 'poppy', 'callum', 'evie', 'reece'],
    last: ['smith', 'jones', 'taylor', 'brown', 'wilson', 'evans', 'walker', 'wright', 'green', 'hall', 'wood', 'clarke', 'hughes', 'turner', 'parker', 'cooper', 'ward', 'morris', 'baker', 'carter'],
    words: ['wordnerd', 'puzzler', 'gamer', 'speller', 'quiz', 'ace', 'pro', 'xo'],
    tails: ['99', '07', '123', '22', '88', '01', '13', '21'],
  },
  de: {
    order: 'an',
    adj: ['blau', 'rot', 'grün', 'golden', 'silbern', 'schnell', 'leise', 'fröhlich', 'müde', 'mutig', 'schlau', 'klein', 'groß', 'wild', 'faul', 'neugierig', 'hell', 'dunkel', 'kalt', 'warm', 'sonnig', 'nebelig', 'stürmisch', 'ruhig', 'verrückt', 'lustig', 'flink', 'frech', 'sanft', 'stark', 'glücklich', 'munter', 'eisig', 'wach', 'zahm', 'bunt', 'edel', 'kühn', 'treu', 'flott'],
    noun: ['fuchs', 'wolf', 'löwe', 'adler', 'eule', 'panda', 'tiger', 'otter', 'dachs', 'igel', 'bär', 'hase', 'pinguin', 'delfin', 'wal', 'krake', 'falter', 'biene', 'falke', 'rabe', 'habicht', 'reh', 'pony', 'welpe', 'kätzchen', 'elch', 'koala', 'kröte', 'möwe', 'wolke', 'stern', 'mond', 'komet', 'meer', 'welle', 'sturm', 'donner', 'regen', 'schnee', 'berg', 'wald', 'fluss', 'insel', 'rose', 'ahorn', 'kirsche', 'zitrone', 'brezel', 'keks', 'waffel', 'bleistift', 'buch', 'rätsel', 'rakete', 'schiff', 'kompass', 'laterne', 'ritter', 'ninja', 'pirat', 'zauberer', 'kapitän', 'detektiv', 'entdecker', 'späher'],
    first: ['lena', 'jonas', 'mia', 'lukas', 'wiebke', 'felix', 'lea', 'paul', 'leonie', 'leon', 'marie', 'finn', 'johanna', 'elias', 'frauke', 'moritz', 'anna', 'tim', 'annika', 'maximilian', 'jana', 'niklas', 'lisa', 'jan', 'nele', 'jannik', 'sarah', 'tobias', 'julia', 'florian', 'katharina', 'sebastian', 'franziska', 'stefan', 'svenja', 'matthias', 'jürgen', 'sören', 'jörg', 'bärbel', 'uwe', 'heike', 'dirk', 'anja', 'jens', 'kerstin', 'malte', 'frieda', 'till', 'merle', 'fynn', 'ida', 'henrik', 'lotte', 'luis', 'smilla', 'ole', 'mila', 'vincent', 'romy'],
    last: ['müller', 'schmidt', 'schneider', 'fischer', 'weber', 'meyer', 'wagner', 'becker', 'schulz', 'hoffmann', 'koch', 'richter', 'klein', 'wolf', 'schröder', 'neumann', 'braun', 'zimmermann', 'krüger', 'hartmann'],
    words: ['wortfuchs', 'rätselfan', 'spieler', 'profi', 'raketenmann', 'nerd', 'buchstabe'],
    tails: ['89', '04', '1990', '77', '2k', '93', '12', '85'],
  },
  fr: {
    order: 'na',
    adj: ['bleu', 'rouge', 'vert', 'doré', 'argenté', 'rapide', 'calme', 'joyeux', 'endormi', 'courageux', 'malin', 'petit', 'grand', 'sauvage', 'paresseux', 'curieux', 'brillant', 'sombre', 'glacé', 'solaire', 'lunaire', 'mystérieux', 'fou', 'drôle', 'agile', 'fier', 'doux', 'fort', 'heureux', 'rusé', 'timide', 'vif', 'noble', 'rebelle', 'discret', 'gourmand', 'farceur', 'sage', 'zen', 'cosmique'],
    noun: ['renard', 'loup', 'lion', 'aigle', 'hibou', 'panda', 'tigre', 'castor', 'blaireau', 'hérisson', 'ours', 'lapin', 'pingouin', 'dauphin', 'requin', 'poulpe', 'papillon', 'faucon', 'corbeau', 'cerf', 'poney', 'chaton', 'chiot', 'koala', 'nuage', 'soleil', 'comète', 'océan', 'orage', 'tonnerre', 'flocon', 'sommet', 'volcan', 'fleuve', 'cerisier', 'citron', 'croissant', 'macaron', 'biscuit', 'crayon', 'livre', 'mot', 'rébus', 'puzzle', 'navire', 'compas', 'chevalier', 'ninja', 'pirate', 'sorcier', 'capitaine', 'détective', 'explorateur', 'voyageur', 'lutin', 'dragon', 'phénix', 'griffon', 'champion'],
    first: ['léa', 'lucas', 'chloé', 'gaspard', 'manon', 'louis', 'camille', 'jules', 'inès', 'axel', 'océane', 'théo', 'margaux', 'raphaël', 'jade', 'arthur', 'lola', 'maxime', 'zoé', 'antoine', 'clémence', 'enzo', 'louise', 'mathis', 'julie', 'baptiste', 'éloïse', 'adam', 'apolline', 'noé', 'mathilde', 'clément', 'pauline', 'quentin', 'élodie', 'romain', 'capucine', 'valentin', 'anaïs', 'thibault', 'aurélie', 'jérôme', 'céline', 'sébastien', 'émilie', 'benoît', 'gaëlle', 'aurélien', 'mélanie', 'kévin', 'laëtitia', 'damien', 'héloïse', 'loïc', 'solène', 'yann', 'maëlle', 'tristan', 'agathe', 'gabin'],
    last: ['martin', 'bernard', 'dubois', 'durand', 'lefebvre', 'leroy', 'moreau', 'laurent', 'simon', 'michel', 'garcia', 'roux', 'fournier', 'girard', 'bonnet', 'dupont', 'lambert', 'fontaine', 'rousseau', 'blanc'],
    words: ['motsmêlés', 'lettré', 'joueur', 'pro', 'malin', 'champion', 'bzh'],
    tails: ['75', '13', '69', '33', '59', '31', '92', '44'],
  },
  es: {
    order: 'na',
    adj: ['azul', 'rojo', 'verde', 'dorado', 'plateado', 'veloz', 'tranquilo', 'alegre', 'dormido', 'valiente', 'astuto', 'pequeño', 'grande', 'salvaje', 'perezoso', 'curioso', 'brillante', 'oscuro', 'helado', 'solar', 'lunar', 'misterioso', 'loco', 'gracioso', 'ágil', 'feliz', 'suave', 'fuerte', 'travieso', 'tímido', 'noble', 'rebelde', 'sabio', 'cósmico', 'rápido', 'feroz', 'genial', 'mágico', 'eléctrico', 'épico'],
    noun: ['zorro', 'lobo', 'león', 'águila', 'búho', 'panda', 'tigre', 'castor', 'tejón', 'erizo', 'oso', 'conejo', 'pingüino', 'delfín', 'tiburón', 'pulpo', 'halcón', 'cuervo', 'ciervo', 'poni', 'gatito', 'cachorro', 'koala', 'colibrí', 'toro', 'gallo', 'lince', 'mapache', 'loro', 'pez', 'sol', 'mar', 'viento', 'trueno', 'rayo', 'volcán', 'río', 'bosque', 'cerezo', 'limón', 'churro', 'turrón', 'lápiz', 'libro', 'acertijo', 'cohete', 'barco', 'faro', 'caballero', 'ninja', 'pirata', 'mago', 'capitán', 'detective', 'explorador', 'viajero', 'duende', 'dragón', 'fénix'],
    first: ['lucía', 'pablo', 'sofía', 'álvaro', 'maría', 'daniel', 'paula', 'adrián', 'carla', 'diego', 'laura', 'mario', 'sara', 'javier', 'elena', 'sergio', 'marta', 'iván', 'irene', 'raúl', 'ana', 'jorge', 'nuria', 'alejandro', 'claudia', 'rubén', 'alba', 'víctor', 'andrea', 'marcos', 'rocío', 'jesús', 'cristina', 'óscar', 'noelia', 'ángel', 'beatriz', 'íñigo', 'begoña', 'gonzalo', 'patricia', 'nacho', 'inés', 'hugo', 'carmen', 'álex', 'silvia', 'miguel', 'lorena', 'fernando', 'miriam', 'josé', 'aitana', 'samuel', 'nerea', 'joaquín', 'macarena', 'rodrigo', 'ainhoa', 'martín'],
    last: ['garcía', 'fernández', 'gonzález', 'rodríguez', 'lópez', 'martínez', 'sánchez', 'pérez', 'gómez', 'ruiz', 'díaz', 'moreno', 'muñoz', 'álvarez', 'romero', 'navarro', 'torres', 'domínguez', 'gil', 'vázquez'],
    words: ['crack', 'pro', 'jugón', 'palabrero', 'máquina', 'xd', 'top'],
    tails: ['10', '7', '92', '03', '28', '08', '46', '11'],
  },
  it: {
    order: 'na',
    adj: ['azzurro', 'rosso', 'verde', 'dorato', 'argentato', 'veloce', 'tranquillo', 'allegro', 'assonnato', 'coraggioso', 'furbo', 'piccolo', 'grande', 'selvaggio', 'pigro', 'curioso', 'brillante', 'scuro', 'gelido', 'solare', 'lunare', 'misterioso', 'matto', 'simpatico', 'agile', 'felice', 'dolce', 'forte', 'birbante', 'timido', 'nobile', 'ribelle', 'saggio', 'cosmico', 'rapido', 'feroce', 'geniale', 'magico', 'elettrico', 'epico'],
    noun: ['lupo', 'leone', 'gufo', 'panda', 'gatto', 'cane', 'orso', 'coniglio', 'pinguino', 'delfino', 'squalo', 'polpo', 'falco', 'corvo', 'cervo', 'pony', 'gattino', 'cucciolo', 'koala', 'riccio', 'tasso', 'castoro', 'gabbiano', 'cavallo', 'toro', 'merlo', 'pavone', 'scoiattolo', 'sole', 'mare', 'vento', 'tuono', 'fulmine', 'vulcano', 'fiume', 'bosco', 'ciliegio', 'limone', 'cannolo', 'biscotto', 'panino', 'gelato', 'libro', 'enigma', 'razzo', 'veliero', 'faro', 'cavaliere', 'ninja', 'pirata', 'mago', 'capitano', 'detective', 'esploratore', 'viaggiatore', 'folletto', 'drago', 'grifone', 'campione'],
    first: ['giulia', 'luca', 'chiara', 'marco', 'martina', 'matteo', 'ornella', 'gianluca', 'francesca', 'davide', 'rossella', 'simone', 'valentina', 'federico', 'giorgia', 'paolo', 'benedetta', 'gabriele', 'ilaria', 'pietro', 'beatrice', 'tommaso', 'margherita', 'enrico', 'aurora', 'nicolò', 'elisa', 'alessandro', 'vale', 'dario', 'chiaretta', 'lorenzo', 'serena', 'riccardo', 'camilla', 'stefano', 'arianna', 'emanuele', 'noemi', 'filippo', 'roberta', 'antonio', 'gaia', 'michele', 'ludovica', 'salvatore', 'fiorella', 'fabio', 'rebecca', 'mattia', 'sofia', 'giacomo', 'debora', 'niccolò', 'carlotta', 'manuel', 'asia', 'cristian', 'nicole', 'jacopo'],
    last: ['rossi', 'russo', 'ferrari', 'esposito', 'bianchi', 'romano', 'colombo', 'ricci', 'marino', 'greco', 'bruno', 'gallo', 'conti', 'deluca', 'costa', 'giordano', 'mancini', 'rizzo', 'lombardi', 'moretti'],
    words: ['paroliere', 'enigmista', 'campione', 'pro', 'mitico', 'bomber', 'ita'],
    tails: ['88', '10', '92', '06', '81', '1995', '03', '77'],
  },
};
const INITIALS = 'abcdefghijklmnoprstuvz';

/** The first name a username was built from ("ayşe.k", "Mert34" → "ayşe", "mert"), to keep names in a lobby apart. */
export function nameBase(username) {
  const word = String(username).normalize('NFC').match(/^\p{L}\p{Ll}*/u)?.[0] ?? '';
  return word.replace(/^İ/, 'i').toLowerCase();
}

/**
 * A username for a filled-in opponent of this language — about half built on a first name
 * ("zeynep27", "Mert_06", "elif.k", "ayşe_yılmaz", "kelimeci_can"), half a nickname of the
 * language's own words ("mavitilki", "SessizBaykuş", "QuietOwl42", "loupbleu", "lupo_azzurro").
 * Well over 50,000 different names per language. `avoid`: first names / words already in the lobby.
 */
export function fillerName(lang, random = Math.random, avoid = []) {
  const L = NAMES[lang] ?? NAMES.en;
  const pick = (list) => list[Math.floor(random() * list.length)];
  const loc = lang === 'tr' ? 'tr-TR' : undefined;
  const cap = (w) => w.charAt(0).toLocaleUpperCase(loc) + w.slice(1);
  const two = () => String(intBetween(random, 0, 99)).padStart(2, '0');
  const year = () => String(intBetween(random, 1984, 2008));
  for (let attempt = 0; attempt < 12; attempt++) {
    let out;
    if (random() < 0.5) {
      const name = pick(L.first);
      if (avoid.includes(name)) continue;
      const style = random();
      if (style < 0.16) out = `${name}${two()}`;
      else if (style < 0.26) out = `${cap(name)}${two()}`;
      else if (style < 0.36) out = `${name}_${pick(L.tails)}`;
      else if (style < 0.46) out = `${name}.${INITIALS[Math.floor(random() * INITIALS.length)]}`;
      else if (style < 0.56) out = `${name}_${pick(L.last)}`;
      else if (style < 0.64) out = `${cap(name)}${cap(pick(L.last))}`;
      else if (style < 0.72) out = `${name}${year()}`;
      else if (style < 0.8) out = `${name}${pick(L.last).slice(0, 1)}${two()}`;
      else if (style < 0.88) out = `${name}_${pick(L.words)}`;
      else if (style < 0.94) out = `${pick(L.words)}_${name}`;
      else out = `${name}.${pick(L.last)}`;
    } else {
      // a nickname: adjective + noun in the language's order (Turkish/English/German "blue fox",
      // French/Spanish/Italian "fox blue")
      const adj = pick(L.adj);
      const noun = pick(L.noun);
      const [x, y] = L.order === 'na' ? [noun, adj] : [adj, noun];
      if (avoid.includes(x)) continue;
      const style = random();
      if (style < 0.22) out = `${x}${y}`;
      else if (style < 0.42) out = `${cap(x)}${cap(y)}`;
      else if (style < 0.56) out = `${x}_${y}`;
      else if (style < 0.72) out = `${x}${y}${two()}`;
      else if (style < 0.8) out = `${cap(x)}${cap(y)}${two()}`;
      else if (style < 0.88) out = `${noun}${two()}`;
      else if (style < 0.94) out = `${x}.${y}`;
      else out = `${noun}_${pick(L.first)}`;
    }
    // nothing that reads like a machine ("electricpuppy" hides "cpu")
    if ([...out].length <= 20 && !/bot|cpu|npc|ai_|_ai\b/i.test(out)) return out;
  }
  return `${pick(L.first)}${two()}`;
}
