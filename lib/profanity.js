// Swear words, insults and slurs in the six game languages: censoring chat, refusing usernames and
// keeping such words out of the secret-word pools. No dependencies (server, scripts and tests).
//
// Lists are written in a folded form: lower case, accents removed (ş→s, ö→o, é→e, ß→ss), but Turkish
// ı and Spanish ñ kept (sık "often" is not sik, cono "cone" is not coño).
//   word     the whole word only
//   word*    any word starting with it (Turkish and German add endings: orospu → orospular)
//   ~        (before either) also a normal word in another language (English "pic", Spanish "con"):
//            only checked in that language's rooms, never in usernames of the other languages
// Matching also sees through common tricks: capitals, repeated letters (fuuuck), digits and symbols
// used as letters (sh1t, $hit, @mk) and letters split by spaces or dots (f u c k, s.i.k).

const LISTS = {
  tr: [
    'amk', 'amq', 'aq', '~mk', '~sg', 'amina*', 'aminako*', 'amcık*', 'amcik*', 'amık', '~amı',
    'orospu*', 'orosbu*', 'oruspu*', 'orspu*', 'kahpe*', 'kaltak*', 'surtuk*', 'yavsak*', 'pezevenk*',
    'pust', 'pustt', 'ibne*', 'gavat*', '~got', 'gotu', 'gotun*', 'gotveren*', 'gotlek*', 'gotos*',
    '~sik', 'siki', 'sikim*', 'sikik*', 'sikis*', 'sikiy*', 'sikey*', 'siker*', 'siktir*', 'siktim',
    'sikti', 'sikic*', 'sikec*', 'sikm*', 'sokuk*', 'yarrak*', 'yarak', 'yarram*', 'dalyarak*',
    'dalyarrak*', 'tasak*', 'tassak*', '~pic', 'piclik*', 'piclerin', 'serefsiz*', 'gerizekalı*',
    'gerizekali*', 'hassiktir*', 'anani*sik*', 'bok', 'boktan', 'bokum*',
  ],
  en: [
    'fuck*', 'fuk', 'fuking', 'fck*', 'fcuk*', 'phuck*', 'motherfuck*', 'mofo', 'wtf', 'stfu', 'shit*',
    'bullshit*', 'bitch*', 'bastard*', 'asshole*', 'arsehole*', '~ass', 'dumbass*', 'jackass*',
    'dickhead*', '~dick', 'dicks', 'cunt*', 'twat*', 'wanker*', 'whore*', 'slut*', 'nigger*', 'nigga*',
    'faggot*', '~fag', 'fags', '~retard', 'retarded', '~cock', 'cocksuck*', '~pussy', '~tits',
    '~prick', '~piss', 'pissed', 'kike*', '~spic', '~chink', '~dyke', 'tranny*', '~coon', '~paki',
    'raghead*', 'wetback*', 'jizz*', '~cum', 'cumshot*', 'porn*', 'rapist*', 'pedophil*', 'paedophil*', 'pedofil*',
  ],
  de: [
    'scheis*', 'scheiss*', 'arschloch*', '~arsch', 'arschgeige*', 'fotze*', 'hure*', 'hurensohn*',
    'wichser*', 'wixer*', 'wixxer*', '~fick*', 'ficken', 'fickt', 'fickdich', 'schlampe*',
    'missgeburt*', 'spast*', '~mongo', 'schwuchtel*', 'kanake*', 'neger*', 'vollidiot*', 'drecksau*',
    'dreckssau*', 'hackfresse*', 'pisser*', 'nutte*', 'mistgeburt*', 'bastard*',
  ],
  fr: [
    'putain*', 'pute*', 'salope*', 'salaud*', 'connard*', 'connasse*', '~con', '~conne', 'merde*',
    'encule*', 'enfoire*', '~bite', 'couille*', 'nique*', 'niquer*', 'ntm', 'fdp', 'batard*', '~pd',
    '~pede', '~tapette', 'gouine*', 'bougnoule*', 'youpin*', 'negre*', 'pouffiasse*', 'trouduc*',
    'enculer*', 'baiser',
  ],
  es: [
    'puta*', 'puto*', 'hijoputa*', 'hijodeputa*', 'cabron*', 'gilipolla*', 'pendejo*', 'pendeja*',
    '~verga', 'coño', 'joder*', 'jodete', 'jodido*', 'mierda*', 'culero*', '~culo', 'maricon*',
    '~marica', '~zorra', 'chinga*', 'chingada*', '~pinche', '~mamon', 'cojones', '~polla', 'follar*',
    'sudaca*', 'malparido*', 'huevon*', 'boludo*', 'pelotudo*', 'conchatumadre*', 'bastardo*',
  ],
  it: [
    'cazzo*', 'cazzi', 'stronzo*', 'stronza*', 'vaffanculo*', 'fanculo*', '~culo', 'merda*',
    'puttana*', 'puttane', '~troia', 'troie', 'coglion*', 'minchia*', '~figa', 'porcodio*',
    'porcamadonna*', 'diocane*', 'frocio*', 'froci', '~finocchio', 'bastardo*', 'zoccola*', 'mignotta*',
    'bocchinar*', 'ricchione*', 'terrone*', '~negro',
  ],
};

/** Names nobody may take (they would look like the game's staff). */
const RESERVED = ['admin', 'administrator', 'moderator', 'mod', 'guessletters', 'support', 'destek',
  'yonetici', 'yonetim', 'system', 'sistem', 'official', 'resmi', 'staff', 'root'];

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '€': 'e' };
const FOLD = { ş: 's', ğ: 'g', ç: 'c', ö: 'o', ü: 'u', â: 'a', î: 'i', û: 'u', ß: 'ss', œ: 'oe', æ: 'ae' };

/** Fold one word for matching: lower case, no accents (but ı and ñ kept), tricks undone. */
export function foldWord(word, lang) {
  let t = String(word ?? '').toLocaleLowerCase(lang === 'tr' ? 'tr-TR' : 'en-US');
  t = [...t].map((c) => LEET[c] ?? FOLD[c] ?? c).join('');
  t = t.replace(/ñ/g, '\u0001').replace(/ı/g, '\u0002');
  t = t.normalize('NFD').replace(/[̀-ͯ]/g, '');
  t = t.replace(/\u0001/g, 'ñ').replace(/\u0002/g, 'ı');
  return t.replace(/[^\p{L}]/gu, '');
}

/** Repeated letters as one (fuuuck → fuck, ssshit → shit). */
const squeeze = (t) => t.replace(/(\p{L})\1+/gu, '$1');

function compile(entry, lang) {
  const ambiguous = entry.startsWith('~');
  const body = entry.replace(/^~/, '');
  const prefix = body.endsWith('*');
  const stem = body.replace(/\*$/, '');
  // "anani*sik*": two parts in one word
  const parts = stem.split('*');
  return { lang, ambiguous, prefix, stem, parts, squeezed: squeeze(stem) };
}
const RULES = Object.entries(LISTS).flatMap(([lang, list]) => list.map((e) => compile(e, lang)));

function ruleMatches(rule, token) {
  if (rule.parts.length > 1) {
    let at = 0;
    for (const p of rule.parts) {
      const i = token.indexOf(p, at);
      if (i < 0 || (at === 0 && i !== 0)) return false;
      at = i + p.length;
    }
    return true;
  }
  const test = (t, s) => (rule.prefix ? t.startsWith(s) : t === s);
  if (test(token, rule.stem)) return true;
  // fuuuck → fuck: only when the word really has doubled letters ("cone" is not "conne") and for
  // longer stems ("ass" squeezed would be "as", a normal word)
  const sq = squeeze(token);
  return sq !== token && rule.squeezed.length >= 4 && test(sq, rule.squeezed);
}

/** Rules that apply in a room of this language (unambiguous ones of every language + its own). */
function rulesFor(lang) {
  return RULES.filter((r) => !r.ambiguous || r.lang === lang);
}

/** Is this single word a swear word or slur (in `lang` or unambiguously in any game language)? */
export function isOffensiveWord(word, lang) {
  const token = foldWord(word, lang);
  if (!token) return false;
  return rulesFor(lang).some((r) => ruleMatches(r, token));
}

/**
 * The message with every swear word replaced by asterisks (same length). Also catches words
 * split into single letters (f u c k, s.i.k) and written with symbols (sh1t, f*ck is kept only
 * when it matches after the * is dropped).
 */
export function censorText(text, lang) {
  const source = String(text ?? '');
  // words: runs of letters, digits and letter-like symbols, e.g. "sh1t", "$hit", "f*ck"
  const re = /[\p{L}\p{N}@$!€*]+/gu;
  const tokens = [...source.matchAll(re)].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }));
  const hide = new Array(tokens.length).fill(false);
  const bad = (s) => {
    const cleaned = s.replace(/\*/g, '');
    return cleaned.length > 0 && /\p{L}|[@$!€0-9]/u.test(cleaned) && isOffensiveWord(cleaned, lang);
  };
  tokens.forEach((t, i) => {
    if (bad(t.text)) hide[i] = true;
  });
  // single letters in a row with only spaces, dots, dashes between them: "f u c k", "s.i.k"
  for (let i = 0; i < tokens.length; ) {
    let j = i;
    while (j < tokens.length && [...tokens[j].text].length === 1 && (j === i || /^[\s.\-_]{1,2}$/.test(source.slice(tokens[j - 1].end, tokens[j].start)))) j++;
    if (j - i >= 3) {
      const joined = tokens.slice(i, j).map((t) => t.text).join('');
      if (bad(joined)) for (let k = i; k < j; k++) hide[k] = true;
    }
    i = Math.max(j, i + 1);
  }
  let out = '';
  let pos = 0;
  tokens.forEach((t, i) => {
    if (!hide[i]) return;
    out += source.slice(pos, t.start) + '*'.repeat([...t.text].length);
    pos = t.end;
  });
  return out + source.slice(pos);
}

/** Does the text contain anything censorText would hide? */
export function hasProfanity(text, lang) {
  return censorText(text, lang) !== String(text ?? '');
}

/**
 * Is this username not allowed? Checks the whole name and its parts (split at _ . - digits and
 * capitals: "BigFuckr", "orospu_cocugu", "mr.shit99"), every language's unambiguous words and the
 * reserved staff names.
 */
export function isOffensiveUsername(name) {
  const raw = String(name ?? '');
  const whole = foldWord(raw, 'en');
  if (!whole) return false;
  if (RESERVED.some((r) => whole === r || squeeze(whole) === r)) return true;
  const parts = raw
    .replace(/([a-zçğıöşü])([A-ZÇĞİÖŞÜ])/g, '$1 $2')
    .split(/[\s_.\-]+/)
    .map((p) => foldWord(p, 'en'))
    .filter(Boolean);
  const unambiguous = RULES.filter((r) => !r.ambiguous);
  const hit = (token) => unambiguous.some((r) => ruleMatches(r, token));
  if ([whole, ...parts].some(hit)) return true;
  // swear words hidden inside a longer name ("xxfuckxx", "benorospuyum"): only stems that are never
  // part of a normal word (not "amina" — stamina — or "yarak" — oynayarak)
  const sq = squeeze(whole);
  return INSIDE.some((stem) => whole.includes(stem) || (sq !== whole && sq.includes(squeeze(stem))));
}

const INSIDE = [
  'fuck', 'shit', 'bitch', 'nigger', 'nigga', 'faggot', 'whore', 'asshole', 'dickhead', 'wanker',
  'motherfuck', 'bullshit', 'porno', 'orospu', 'siktir', 'pezevenk', 'kahpe', 'yavsak', 'amcik',
  'yarrak', 'gotveren', 'putain', 'salope', 'connard', 'encule', 'hijoputa', 'gilipollas', 'pendejo',
  'cabron', 'mierda', 'cazzo', 'stronzo', 'vaffanculo', 'puttana', 'coglion', 'scheiss', 'arschloch',
  'hurensohn', 'fotze', 'wichser', 'schlampe',
];
