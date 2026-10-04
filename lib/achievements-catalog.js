// Başarımlar (achievements): the catalogue. No database here (tested alone, also used in the browser).
//
// Every mode has "tracks" (words guessed, games finished, online matches won, points scored), and
// every track has tiers: Acemi → Çırak → Kalfa → Usta → Üstat → Bilge → Efsane → Ölümsüz.
// A tier is one achievement, e.g. "classic.words.2" = Çırak Kelimebaz (20 words guessed in Klasik).
// 200 achievements in all. Codes are stored in the database: never rename one, only add.
//
// The numbers come from the `scores` table (lib/achievements.js): every finished game of a player,
// all languages together.

export const TIER_COLORS = ['#9c8f7c', '#b8733a', '#9fa9b3', '#d4a52b', '#2e7d6b', '#2d5c8f', '#7b4d82', '#c2553a'];
export const TIER_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

const TIERS = {
  tr: ['Acemi', 'Çırak', 'Kalfa', 'Usta', 'Üstat', 'Bilge', 'Efsane', 'Ölümsüz'],
  en: ['Novice', 'Apprentice', 'Journeyman', 'Master', 'Grandmaster', 'Sage', 'Legend', 'Immortal'],
  de: ['Neuling', 'Lehrling', 'Geselle', 'Meister', 'Großmeister', 'Weiser', 'Legende', 'Unsterblicher'],
  fr: ['Novice', 'Apprenti', 'Compagnon', 'Maître', 'Grand maître', 'Sage', 'Légende', 'Immortel'],
  es: ['Novato', 'Aprendiz', 'Oficial', 'Maestro', 'Gran maestro', 'Sabio', 'Leyenda', 'Inmortal'],
  it: ['Novizio', 'Apprendista', 'Esperto', 'Maestro', 'Gran maestro', 'Saggio', 'Leggenda', 'Immortale'],
};

// Every track has its own title (index: tr, en, de, fr, es, it); the tier goes before it
// ("Usta Meddah", "Master Storyteller") or after it ("Geschichtenerzähler · Meister").
const ROLES = {
  wordsmith: ['Kelimebaz', 'Wordsmith', 'Wortschmied', 'Artisan des mots', 'Forjador de palabras', 'Fabbro di parole'],
  acrobat: ['Harf Cambazı', 'Letter Acrobat', 'Buchstabenakrobat', 'Acrobate des lettres', 'Acróbata de letras', 'Acrobata delle lettere'],
  gladiator: ['Kelime Gladyatörü', 'Word Gladiator', 'Wortgladiator', 'Gladiateur des mots', 'Gladiador de palabras', 'Gladiatore delle parole'],
  sharpshooter: ['Keskin Nişancı', 'Sharpshooter', 'Scharfschütze', "Tireur d'élite", 'Francotirador', 'Cecchino'],
  marathoner: ['Uzun Soluklu', 'Long-Hauler', 'Langstreckler', 'Marathonien', 'Maratoniano', 'Maratoneta'],
  meaning: ['Anlam Avcısı', 'Meaning Hunter', 'Bedeutungsjäger', 'Chasseur de sens', 'Cazador de significados', 'Cacciatore di significati'],
  bookworm: ['Sözlük Kurdu', 'Dictionary Worm', 'Wörterbuchwurm', 'Rat de dictionnaire', 'Ratón de diccionario', 'Topo di dizionario'],
  knight: ['Kelime Şövalyesi', 'Word Knight', 'Wortritter', 'Chevalier des mots', 'Caballero de las palabras', 'Cavaliere delle parole'],
  walkingdict: ['Ayaklı Sözlük', 'Walking Dictionary', 'Wandelndes Lexikon', 'Dictionnaire ambulant', 'Diccionario andante', 'Dizionario ambulante'],
  idiom: ['Deyim Avcısı', 'Idiom Hunter', 'Redewendungsjäger', "Chasseur d'expressions", 'Cazador de modismos', 'Cacciatore di modi di dire'],
  juggler: ['Laf Cambazı', 'Phrase Juggler', 'Phrasenjongleur', "Jongleur d'expressions", 'Malabarista de frases', 'Giocoliere di frasi'],
  idiomchamp: ['Deyim Şampiyonu', 'Idiom Champion', 'Redewendungs-Champion', 'Champion des expressions', 'Campeón de modismos', 'Campione dei modi di dire'],
  silvertongue: ['Laf Ebesi', 'Silver Tongue', 'Silberzunge', 'Beau parleur', 'Pico de oro', "Lingua d'argento"],
  proverb: ['Atasözü Avcısı', 'Proverb Hunter', 'Sprichwortjäger', 'Chasseur de proverbes', 'Cazador de refranes', 'Cacciatore di proverbi'],
  storyteller: ['Meddah', 'Storyteller', 'Geschichtenerzähler', 'Conteur', 'Cuentacuentos', 'Cantastorie'],
  wrestler: ['Atasözü Pehlivanı', 'Proverb Champion', 'Sprichwort-Champion', 'Champion des proverbes', 'Campeón de refranes', 'Campione dei proverbi'],
  owl: ['Bilge Baykuş', 'Wise Owl', 'Weise Eule', 'Chouette savante', 'Búho sabio', 'Gufo saggio'],
  duelist: ['Düellocu', 'Duelist', 'Duellant', 'Duelliste', 'Duelista', 'Duellante'],
  challenger: ['Meydan Okuyan', 'Challenger', 'Herausforderer', 'Challenger', 'Retador', 'Sfidante'],
  detective: ['Dedektif', 'Detective', 'Detektiv', 'Détective', 'Detective', 'Detective'],
  skeptic: ['Şüpheci', 'Skeptic', 'Skeptiker', 'Sceptique', 'Escéptico', 'Scettico'],
  treasure: ['Hazine Avcısı', 'Treasure Hunter', 'Schatzjäger', 'Chasseur de trésors', 'Cazador de tesoros', 'Cacciatore di tesori'],
  record: ['Rekortmen', 'Record Breaker', 'Rekordbrecher', 'Briseur de records', 'Rompe récords', 'Primatista'],
  alchemist: ['Harf Simyacısı', 'Letter Alchemist', 'Buchstabenalchemist', 'Alchimiste des lettres', 'Alquimista de letras', 'Alchimista delle lettere'],
  wizard: ['Harf Büyücüsü', 'Letter Wizard', 'Buchstabenzauberer', 'Sorcier des lettres', 'Mago de las letras', 'Mago delle lettere'],
  miner: ['Kelime Madencisi', 'Word Miner', 'Wortschürfer', 'Mineur de mots', 'Minero de palabras', 'Minatore di parole'],
  eagle: ['Kartal Göz', 'Eagle Eye', 'Adlerauge', 'Œil de lynx', 'Ojo de halcón', 'Occhio di falco'],
  tracker: ['İz Sürücü', 'Tracker', 'Fährtenleser', 'Pisteur', 'Rastreador', 'Segugio'],
  harvester: ['Fırtına Hasatçısı', 'Storm Harvester', 'Sturmernter', 'Moissonneur de tempête', 'Cosechador de tormentas', 'Mietitore di tempeste'],
  chaser: ['Fırtına Avcısı', 'Storm Chaser', 'Sturmjäger', 'Chasseur de tempêtes', 'Cazador de tormentas', 'Cacciatore di tempeste'],
  rider: ['Kasırga Binicisi', 'Storm Rider', 'Sturmreiter', 'Chevaucheur de tempête', 'Jinete de la tormenta', 'Cavaliere della tempesta'],
  calculator: ['Hesap Makinesi', 'Human Calculator', 'Rechenkünstler', 'Calculateur prodige', 'Calculadora humana', 'Calcolatrice umana'],
  numjuggler: ['Rakam Cambazı', 'Number Juggler', 'Zahlenjongleur', 'Jongleur de chiffres', 'Malabarista de números', 'Giocoliere di numeri'],
  numwizard: ['Sayı Sihirbazı', 'Number Wizard', 'Zahlenzauberer', 'Magicien des chiffres', 'Mago de los números', 'Mago dei numeri'],
  polyglot: ['Poliglot', 'Polyglot', 'Polyglott', 'Polyglotte', 'Políglota', 'Poliglotta'],
  streak: ['Azim Abidesi', 'Iron Will', 'Dauerbrenner', 'Infatigable', 'Incansable', 'Instancabile'],
  explorer: ['Kaşif', 'Explorer', 'Entdecker', 'Explorateur', 'Explorador', 'Esploratore'],
};

// What a tier asks for ({n} = the number). Index: tr, en, de, fr, es, it.
const GOALS = {
  'words.classic': ['{n} kelime bil', 'Guess {n} words', 'Errate {n} Wörter', 'Devine {n} mots', 'Adivina {n} palabras', 'Indovina {n} parole'],
  'words.meaning': [
    '{n} kelimeyi anlamından bil',
    'Guess {n} words from their meaning',
    'Errate {n} Wörter anhand ihrer Bedeutung',
    'Devine {n} mots grâce à leur définition',
    'Adivina {n} palabras por su significado',
    'Indovina {n} parole dal loro significato',
  ],
  'words.idiom': ['{n} deyim bil', 'Complete {n} idioms', 'Vervollständige {n} Redewendungen', 'Complète {n} expressions', 'Completa {n} modismos', 'Completa {n} modi di dire'],
  'words.proverb': ['{n} atasözü bil', 'Complete {n} proverbs', 'Vervollständige {n} Sprichwörter', 'Complète {n} proverbes', 'Completa {n} refranes', 'Completa {n} proverbi'],
  long: [
    '7 ya da 8 harfli {n} kelime bil',
    'Guess {n} words of 7 or 8 letters',
    'Errate {n} Wörter mit 7 oder 8 Buchstaben',
    'Devine {n} mots de 7 ou 8 lettres',
    'Adivina {n} palabras de 7 u 8 letras',
    'Indovina {n} parole di 7 o 8 lettere',
  ],
  perfect: [
    '{n} seriyi hiç kaçırmadan bitir',
    'Finish {n} series without a miss',
    'Beende {n} Serien ohne Fehler',
    'Termine {n} séries sans faute',
    'Termina {n} series sin fallar',
    'Completa {n} serie senza errori',
  ],
  games: ['{n} oyun bitir', 'Finish {n} games', 'Beende {n} Spiele', 'Termine {n} parties', 'Termina {n} partidas', 'Completa {n} partite'],
  wins: [
    'Online maçlarda {n} kez birinci ol',
    'Finish first in {n} online matches',
    'Werde {n}-mal Erster in Online-Spielen',
    'Termine premier dans {n} parties en ligne',
    'Queda primero en {n} partidas en línea',
    'Arriva primo in {n} partite online',
  ],
  'wins.opponent': ['{n} düello kazan', 'Win {n} duels', 'Gewinne {n} Duelle', 'Gagne {n} duels', 'Gana {n} duelos', 'Vinci {n} duelli'],
  'wins.liar': ['{n} oyun kazan', 'Win {n} games', 'Gewinne {n} Spiele', 'Gagne {n} parties', 'Gana {n} partidas', 'Vinci {n} partite'],
  points: [
    'Toplam {n} puan topla',
    'Score {n} points in total',
    'Sammle insgesamt {n} Punkte',
    'Marque {n} points au total',
    'Consigue {n} puntos en total',
    'Totalizza {n} punti',
  ],
  best: [
    'Tek oyunda {n} puan yap',
    'Score {n} points in one game',
    'Hole {n} Punkte in einem Spiel',
    'Marque {n} points en une partie',
    'Consigue {n} puntos en una partida',
    'Fai {n} punti in una partita',
  ],
  langs: ['{n} farklı dilde oyna', 'Play in {n} languages', 'Spiele in {n} Sprachen', 'Joue dans {n} langues', 'Juega en {n} idiomas', 'Gioca in {n} lingue'],
  streak: [
    '{n} gün üst üste oyun bitir',
    'Finish a game {n} days in a row',
    'Beende an {n} Tagen in Folge ein Spiel',
    'Termine une partie {n} jours d’affilée',
    'Termina una partida {n} días seguidos',
    'Completa una partita per {n} giorni di fila',
  ],
  modes: [
    '{n} farklı modda oyun bitir',
    'Finish games in {n} different modes',
    'Beende Spiele in {n} verschiedenen Modi',
    'Termine des parties dans {n} modes différents',
    'Termina partidas en {n} modos distintos',
    'Completa partite in {n} modalità diverse',
  ],
};

const LANG_INDEX = { tr: 0, en: 1, de: 2, fr: 3, es: 4, it: 5 };
const langIndex = (lang) => LANG_INDEX[lang] ?? 1;

// Every track reaches at least Usta (4 tiers); the long ones go on to Ölümsüz (8 tiers).
const WORDS = [5, 20, 50, 100, 250, 500, 1000, 2500];
const GAMES = [5, 25, 100, 250];
const WINS = [5, 20, 50, 100];
const PERFECT = [3, 10, 25, 50];
const DUELS = [5, 20, 50, 100, 200, 350, 500, 1000];
const POINTS = [1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000];
const BEST = [300, 600, 1000, 1500];
const CALC_POINTS = [100, 500, 1000, 2500, 5000, 10000, 25000, 50000];
const CALC_BEST = [15, 25, 35, 45];

const track = (mode, stat, role, goal, steps) => ({ id: `${mode}.${stat}`, mode, stat, role, goal, steps });

/**
 * The tracks, in the order shown on the page. stat (lib/achievements-catalog.js statsFromRows):
 *   words    words guessed (Deyim/Atasözü: phrases completed)
 *   long     Klasik: 7- and 8-letter words guessed
 *   perfect  series finished with every word guessed
 *   games    games finished
 *   wins     first place in an online match (Yalancıyı bul: games won)
 *   points   points in total · best: the most points in one game
 *   langs    languages played · streak: most days in a row with a finished game · modes: modes played
 */
export const TRACKS = [
  track('classic', 'words', 'wordsmith', 'words.classic', WORDS),
  track('classic', 'long', 'marathoner', 'long', [10, 50, 150, 400]),
  track('classic', 'perfect', 'sharpshooter', 'perfect', PERFECT),
  track('classic', 'wins', 'gladiator', 'wins', WINS),
  track('classic', 'games', 'acrobat', 'games', GAMES),
  track('meaning', 'words', 'meaning', 'words.meaning', WORDS),
  track('meaning', 'perfect', 'walkingdict', 'perfect', PERFECT),
  track('meaning', 'wins', 'knight', 'wins', WINS),
  track('meaning', 'games', 'bookworm', 'games', GAMES),
  track('idiom', 'words', 'idiom', 'words.idiom', WORDS),
  track('idiom', 'perfect', 'silvertongue', 'perfect', PERFECT),
  track('idiom', 'wins', 'idiomchamp', 'wins', WINS),
  track('idiom', 'games', 'juggler', 'games', GAMES),
  track('proverb', 'words', 'proverb', 'words.proverb', WORDS),
  track('proverb', 'perfect', 'owl', 'perfect', PERFECT),
  track('proverb', 'wins', 'wrestler', 'wins', WINS),
  track('proverb', 'games', 'storyteller', 'games', GAMES),
  track('opponent', 'wins', 'duelist', 'wins.opponent', DUELS),
  track('opponent', 'games', 'challenger', 'games', GAMES),
  track('liar', 'wins', 'detective', 'wins.liar', DUELS),
  track('liar', 'games', 'skeptic', 'games', GAMES),
  track('letters', 'points', 'treasure', 'points', POINTS),
  track('letters', 'best', 'record', 'best', BEST),
  track('letters', 'wins', 'wizard', 'wins', WINS),
  track('letters', 'games', 'alchemist', 'games', GAMES),
  track('grid', 'points', 'miner', 'points', POINTS),
  track('grid', 'best', 'record', 'best', BEST),
  track('grid', 'wins', 'tracker', 'wins', WINS),
  track('grid', 'games', 'eagle', 'games', GAMES),
  track('tornado', 'points', 'harvester', 'points', POINTS),
  track('tornado', 'best', 'record', 'best', BEST),
  track('tornado', 'wins', 'rider', 'wins', WINS),
  track('tornado', 'games', 'chaser', 'games', GAMES),
  track('wordcalc', 'points', 'calculator', 'points', CALC_POINTS),
  track('wordcalc', 'best', 'record', 'best', CALC_BEST),
  track('wordcalc', 'wins', 'numwizard', 'wins', WINS),
  track('wordcalc', 'games', 'numjuggler', 'games', GAMES),
  track('all', 'langs', 'polyglot', 'langs', [2, 3, 4, 6]),
  track('all', 'streak', 'streak', 'streak', [3, 7, 14, 30]),
  track('all', 'modes', 'explorer', 'modes', [3, 5, 7, 10]),
];

/** The sections of the page, in order ('all' = Genel). */
export const ACHIEVEMENT_MODES = [...new Set(TRACKS.map((t) => t.mode))];

/** Every achievement: { code, track, mode, stat, n, tier }. */
export const ACHIEVEMENTS = TRACKS.flatMap((track) =>
  track.steps.map((n, tier) => ({ code: `${track.id}.${tier + 1}`, track: track.id, mode: track.mode, stat: track.stat, n, tier })),
);

const BY_CODE = new Map(ACHIEVEMENTS.map((a) => [a.code, a]));
const TRACK_BY_ID = new Map(TRACKS.map((t) => [t.id, t]));

export function achievementByCode(code) {
  return BY_CODE.get(code) ?? null;
}

export function trackById(id) {
  return TRACK_BY_ID.get(id) ?? null;
}

export function tierName(lang, tier) {
  return (TIERS[lang] ?? TIERS.en)[tier] ?? '';
}

export function roleName(lang, role) {
  return ROLES[role]?.[langIndex(lang)] ?? '';
}

/** "Çırak Kelimebaz" · "Apprentice Wordsmith" · "Wortschmied · Lehrling" … */
export function achievementName(lang, a) {
  const track = trackById(a.track);
  const tier = tierName(lang, a.tier);
  const role = roleName(lang, track?.role);
  return lang === 'tr' || lang === 'en' ? `${tier} ${role}` : `${role} · ${tier}`;
}

export function formatNumber(lang, n) {
  try {
    return Number(n).toLocaleString(lang === 'tr' ? 'tr-TR' : lang);
  } catch {
    return String(n);
  }
}

/** "20 kelime bil" · "Guess 20 words" … */
export function achievementGoal(lang, a) {
  const track = trackById(a.track);
  const text = GOALS[track?.goal]?.[langIndex(lang)] ?? '';
  return text.replace('{n}', formatNumber(lang, a.n));
}

/** The achievements these stats reach: stats = { [mode]: { words, games, wins, points }, all: { langs, days } }. */
export function reachedCodes(stats) {
  return ACHIEVEMENTS.filter((a) => (stats?.[a.mode]?.[a.stat] ?? 0) >= a.n).map((a) => a.code);
}

/**
 * A track's state for the page: which tiers are done, the current value, and the next goal.
 * unlocked: Set of codes.
 */
export function trackProgress(track, stats, unlocked) {
  const value = stats?.[track.mode]?.[track.stat] ?? 0;
  const tiers = track.steps.map((n, tier) => {
    const code = `${track.id}.${tier + 1}`;
    return { code, n, tier, done: unlocked.has(code) || value >= n };
  });
  const next = tiers.find((x) => !x.done) ?? null;
  const prevN = next ? (next.tier > 0 ? track.steps[next.tier - 1] : 0) : 0;
  const ratio = next ? Math.max(0, Math.min(1, (value - prevN) / (next.n - prevN))) : 1;
  return { value, tiers, next, ratio };
}

// Database rows (lib/achievements.js statsFor) → the numbers the tracks count.
const num = (v) => Number(v ?? 0) || 0;

/** The longest run of consecutive days in a list of 'YYYY-MM-DD' dates. */
export function longestStreak(days) {
  const sorted = [...new Set(days.map((d) => String(d).slice(0, 10)))].sort();
  let best = 0;
  let run = 0;
  let prev = null;
  for (const d of sorted) {
    const t = Date.parse(`${d}T00:00:00Z`);
    if (Number.isNaN(t)) continue;
    run = prev !== null && t - prev === 86400000 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return best;
}

/**
 * Database rows → { [mode]: { games, words, long, perfect, wins, points, best }, all: { langs, streak, modes } }.
 *   byMode: one row per mode (lib/achievements.js statsFor) · all: { langs } · days: the dates played
 */
export function statsFromRows(byMode, all, days = []) {
  const stats = {};
  for (const r of byMode) {
    stats[r.mode] = {
      games: num(r.games),
      words: num(r.words),
      long: num(r.long),
      perfect: num(r.perfect),
      // Yalancıyı bul: a game is won or lost by the team (words_correct = 1 when won)
      wins: r.mode === 'liar' ? num(r.words) : num(r.wins),
      points: num(r.points),
      best: num(r.best),
    };
  }
  stats.all = {
    langs: num(all?.langs),
    streak: longestStreak(days),
    modes: byMode.filter((r) => num(r.games) > 0 && TRACKS.some((t) => t.mode === r.mode)).length,
  };
  return stats;
}
