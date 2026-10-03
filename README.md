# GuessLetters

A word-guessing game in six languages (Türkçe, English, Deutsch, Français, Español, Italiano) built with Next.js
(React) and MySQL, running on your own server (VPS) with Docker: see **[DEPLOY.md](DEPLOY.md)**.

- **Languages:** the language picker (first page, menu, and the "TR ▾" menu in the header; a new visitor gets their
  browser's language) changes both the interface and the words. Every mode works in every language, and each
  language has its own leaderboards. Interface texts: Turkish and English in `lib/i18n.js`, the others in
  `lib/i18n/<lang>.js` (`node scripts/check-i18n.mjs` checks they are complete).
- **Look:** "letter cards on paper" (`app/globals.css`): cream paper, letters as small cards that turn over when a
  guess is checked (teal = right place, ochre = elsewhere in the word, grey = not in the word), a night version for
  dark system settings.

- Register / log in with email + password (no email confirmation). Nobody can play without an account.
  Registering with an email that already exists shows a warning.
- Single player or multiplayer → 4, 5, 6, 7 or 8 letters, or **Karışık / Mixed** → one word, or a serial run of 5 words.
- **Karışık / Mixed:** every word gets a random length of 4-8 letters (one word or a series of 5). Each word follows the
  rules of its own length (tries and points, e.g. a 5-letter word is worth 100 and an 8-letter word 1200); points go to
  the classic leaderboard (length filter "Karışık"). Stored as `games.word_length = 0`.
- 5 guesses per word (6 for 7 and 8-letter words). Green = right letter, right place. Yellow = in the word, wrong place. Gray = not in the word.
  When the guesses run out the answer is shown.
- Every guess must be a real Turkish word: checked against TDK's dictionary list (loaded into MySQL),
  then TDK's own dictionary API (`sozluk.gov.tr/gts`, one request per word) for anything not stored.
- **Online count** (switched off: `SHOW_ONLINE_COUNT` in `lib/features.js`) in the top bar ("5 oyuncu online"): every open
  page of a logged-in player checks in once a minute while visible (`POST /api/presence`, `lib/presence.js`); a player
  counts as online for 2 minutes after their last check-in. On narrow screens the line moves under the top bar.
- Multiplayer, two ways (invite links: no player limit; lobby matches: up to 10 players):
  - **Arkadaşlarınla oyna / Play with friends:** creating a challenge gives an invite link; everyone who joins gets the same words.
  - **Oyuncu bul / Find players** (website and app; `SHOW_MATCHMAKING` in `lib/features.js` can hide it): a lobby that matches online players who chose exactly the same game
    (language, mode, letters, single/serial). Language, mode and type always match; a lobby that has waited 30 seconds
    (`MATCH_LENGTH_FLEX_SECONDS`) without enough players may merge with one of another word length (classic, Karışık,
    Rakibine sor) and plays that lobby's length, so each player gets a length one of them chose. Once the minimum is there (2; Yalancıyı bul: 3) a 20-second countdown
    starts and more players can still join; at 10 players it starts at once. Players who close the page are dropped
    from the lobby after 45 seconds; players who searched at the same moment are merged into one lobby. The menu shows how many
    players are waiting in each queue ("3 oyuncu bekliyor", refreshed every 10 seconds, `GET /api/match`). In Rakibine sor
    matches everyone has 90 seconds to write their word. Timings live in `lib/scoring.js`, the logic in `lib/matchmaking.js`.
- Daily and weekly leaderboards (Istanbul time), filterable by word length and challenge type.

## How the random words work

Secret words are **not** fetched from TDK at game time. They come from a word list that you build **once before
launch** from the full list of TDK Güncel Türkçe Sözlük entries:

1. `npm run words:build` first tries TDK's own file (`https://sozluk.gov.tr/autocomplete.json`). TDK stopped serving
   that file in 2026 (the address now returns the home page), so the script falls back to a public copy of the same
   dictionary: [ogun/guncel-turkce-sozluk](https://github.com/ogun/guncel-turkce-sozluk) (12th edition, 99,236
   entries, MIT license). From the entries it keeps single, lower-case entries (so no phrases or proper nouns)
   made only of the 29 Turkish letters, 3–10 letters long. `â/î/û` are folded to `a/i/u`. The result
   goes into `data/valid-words.json`, the list of accepted guesses.
2. From those, it keeps the most common words, ranked with a Turkish word-frequency list (OpenSubtitles 2018,
   full list). The default is 2000 per length (1000 for 4 letters, where rarer words get obscure), which goes into
   `data/answer-words.json`. Without this step, players would get
   obscure dictionary words nobody could guess.
3. `npm run db:setup` loads both lists into MySQL (`valid_words` and `words`).
4. At game time the server runs `SELECT ... FROM words WHERE word_length = ? AND active = 1 ORDER BY RAND() LIMIT n`,
   skipping words the player saw in the last 30 days. The secret word never reaches the browser.

Review `data/answer-words.txt`, put anything unwanted in `data/blocklist.txt` (and extra picks in
`data/extra-answers.txt`), then run both commands again. Re-running is safe: words removed from the list are
deactivated rather than deleted, so old games still work.

## Kelime anlamı modu

A fourth option on the length screen. The player sees a word's meaning from the TDK Güncel Türkçe Sözlük
(the answer is masked in the text) and the letter count, and has 3 tries. Any word can be typed (no dictionary
check); only the exact answer scores. Words are common 4–8 letter words; points are 80 (4 letters) to 160
(8 letters), 60% on the 2nd try, 30% on the 3rd. Scores go to a separate leaderboard (Liderlik → Kelime anlamı).

Clues are stored in the database by `npm run words:build` + `npm run db:setup` (from the TDK dictionary copy).
If a word has no stored clue, the server asks TDK's API (`sozluk.gov.tr/gts`) once and saves the answer.
A meaning that says nothing once the answer is hidden ("Açmak işi" → "___ işi", "► ___", "the act of ___")
is never used: the next meaning is tried, and a word with no such meaning is left out of the mode (`lib/clue-quality.js`).

## Deyim modu and Atasözü modu / Idiom and Proverb modes (single player and multiplayer)

One word of a Turkish idiom or proverb is hidden; the player sees the phrase and its TDK meaning and types the
hidden word: "Damlaya damlaya ___ olur" → göl. Same rules and points as Kelime anlamı modu (3 tries, any word may
be typed, only the right one counts), one word or a series of 5, each mode with its own leaderboard. The phrases
come from the same TDK file as everything else (`npm run words:build` → `data/phrases.json`, `lib/phrases.js`):
proverbs are the entries TDK explains as '"…" anlamında kullanılan bir söz', idioms are TDK's verb phrases
("göz atmak") except plain compound verbs ("bombardıman etmek"); only phrases whose words are all in everyday use,
most common first (2,000 idioms, 1,000 proverbs). The hidden word is the phrase's most specific content word
(the noun rather than the verb) and is also hidden inside the meaning.

English (`npm run words:build:en -- --wordnet-dir=…` → `data/en/phrases.json`, already built, `lib/phrases-en.js`):
idioms are Open English WordNet's verb phrases of 3+ words ("kick the bucket", "pull someone's leg", "bring home the
bacon") with their WordNet definition, about 300; proverbs come from the MAPS dataset (Multicultural Proverbs and
Sayings, Apache 2.0, stored in `data/en/sources/maps-proverbs.json`) with its explanation, about 300. Phrases to
leave out go in `data/en/phrase-blocklist.txt`. Each language has its own Idiom and Proverb leaderboards.

**Harf al (Kelime anlamı, Deyim, Atasözü):** shows one letter of the word in its place, at random. Every letter
keeps 0.6 × (1 − 1/length) of the word's points, so a letter costs more on short words (it gives away more of
them) and always more than a wrong guess (the 2nd try keeps 60%). One letter keeps 45% of a 4-letter word, 48% of
5, 50% of 6, 51% of 7 and 53% of 8: a 5-letter word is 100 on the 1st try, 60 on the 2nd, 48 on the 1st with one
letter, 23 with two. With every letter shown the word is worth 0 and doesn't count as found (so it can't earn the
series time bonus either). `HINT_BASE` / `hintKeep` in `lib/scoring.js`.

## Rakibine sor modu (multiplayer only)

The 5th card on the length screen (enabled after choosing "Çok oyunculu"). The host picks 4, 5, 6, 7 or 8 letters and
shares the link. In the lobby players join; the host starts word entry (2+ players). Everyone submits one word,
checked against the TDK dictionary (invalid words are rejected with a warning). When the last word is in (or the
host starts early), each player gets every opponent's word, never their own, so the number of words = players − 1.
Guessing uses the classic rules (colors, 5 tries, dictionary-checked guesses, classic points), and the word's
author earns 150/100/75/50/15 points (4/5/6/7/8 letters: shorter words are harder to guess, so they earn more) for every opponent who fails to guess it. Guessing lasts 15 minutes.
Scores go to a separate leaderboard (Liderlik → Rakibine sor).

## Yalancıyı bul modu (multiplayer only)

The 6th card on the length screen (enabled after choosing "Çok oyunculu"). The host shares the link; players join
the lobby and can chat. The host starts the game (3+ players): a random common word is picked (a random length of 4, 5, 6, 7 or 8 letters, then a random word of that length) and shown
to everyone except the liar: one random player, or **two when more than 6 players start** (the two liars see each
other's name, `liar_state.imposter2_id`). Each round is 2 minutes of chat, then a 60-second vote
(ends early once everyone still in has voted; click a name to vote). The player with the most votes is out; a tie
or no votes means nobody is out. When every liar has been voted out, the crew wins and every non-liar (including
players voted out) gets 100 points. When as many liars as other players remain (1 vs 1, or 2 vs 2), the liars win
and share 100 × the number of players (one liar: all of it; two: half each). Scores go to a separate leaderboard
(Liderlik → Yalancıyı bul). Rules: `lib/liar-rules.js`. There is no background timer, so phases advance whenever a
player's page refreshes (every 1.5 s).

## Kelime türet / Word builder (single player and multiplayer)

- 10 letters from a shuffled common 10-letter word of the chosen language, so a 10-letter word always exists.
  Make as many 3-10 letter words as you can in 3 minutes; each letter once per word.
- Every word is checked in the dictionary: Turkish in the stored TDK copy, then the TDK API; English with
  dictionaryapi.dev (the ENABLE list when the API can't be reached).
- Points: 3 letters 10 · 4 → 20 · 5 → 40 · 6 → 70 · 7 → 110 · 8 → 160 · 9 → 220 · 10 → 290. A word counts once per
  player. Separate leaderboard (per language).
- Multiplayer (invite link or Find players): everyone gets the same letters; if two players find the same word,
  both score it.
- Word lists: `npm run words:build` writes `data/letters-seeds.json` (common 10-letter Turkish words for the
  boards) and stores 3-10 letter dictionary words; English is already built in `data/en`. Until the Turkish seeds
  are loaded, boards are a common 8-letter word plus 2 frequent letters.

## German, French, Spanish, Italian

Built from each language's **own Wiktionary**, the way the Turkish lists come from TDK
(`scripts/build-wordlist-wikt.mjs`, `lib/wiktextract.js`):

```bash
npm run words:build:de      # also :fr :es :it, or words:build:intl for all of them (+ English phrases)
npm run db:setup
```

- **Source:** [kaikki.org](https://kaikki.org/dictionary/rawdata.html)'s machine-readable copy of the German, French,
  Spanish and Italian Wiktionary (CC BY-SA 4.0; downloads of 295 MB, 700 MB, 97 MB and 42 MB, saved in
  `data/.cache`), plus the [FrequencyWords](https://github.com/hermitdave/FrequencyWords) lists (OpenSubtitles).
- **Secret words** (classic, Karışık, Rakibine sor, Yalancıyı bul): head words (nouns, verbs, adjectives, adverbs;
  no names, no inflected forms) of 4-8 letters that have at least one sense Wiktionary doesn't label archaic, rare,
  regional, slang or vulgar, most frequent first: up to 2000 per length (1000 for 4 letters), only among the 60,000
  most frequent words (`--max-rank`).
- **Meaning mode:** the same words with their Wiktionary definition in the language itself; definitions that use the
  word itself ("Gartenanlage" for "Garten") or say too little once it is hidden are skipped (`lib/clue-quality.js`).
- **Idioms and proverbs:** entries Wiktionary marks as such (German "Redewendung" / "Sprichwort", Spanish
  "Locución" / "Refrán", Italian "Locuzione", French figurative "Locution" and proverbs), made only of everyday
  words, ranked by how many languages Wiktionary translates them into (well-known phrases are translated widely):
  up to 1500 idioms and 700 proverbs. The hidden word is a content word of 3-8 letters (German nouns preferred,
  never the leading verb of an idiom); the meaning never contains it.
- **Letters:** every accented letter is a letter of its own, with its own key: German Ä Ö Ü ẞ, French É È Ê Ë À Â Î Ï Ô Û Ù Ü Ç, Spanish Ñ Á É Í Ó Ú Ü, Italian À È É Ì Ò Ù (É is not E, so it isn't green for an E). Words with any other letter are left out; œ/æ are written oe/ae. (Changed in the GuessLetters update: rebuild the lists with `npm run words:build:intl`, then `npm run db:setup`.) Keyboards: German QWERTZ, French AZERTY,
  Spanish and Italian QWERTY, each with its accented letters.
- **Accepted guesses:** every word and inflected form of the language in its Wiktionary (loaded into
  `valid_words_intl`); anything else is asked to that language's Wiktionary API once (`lib/wiktionary.js`) and
  remembered, so every real word counts.
- The build prints how many words, idioms and proverbs it found, and writes `data/<lang>/answer-words.txt` for a
  manual review. `data/<lang>/blocklist.txt` (words) and `phrase-blocklist.txt` (whole phrases) remove anything you
  don't want.

## English

- **Validation** works like Turkish: stored words are answered at once (`data/en/dict-words.json`: WordNet head
  words plus common everyday words, without plain plurals / verb forms, about 44,000 words of 3-10 letters),
  anything else is asked to the [Free Dictionary API](https://dictionaryapi.dev) once and remembered.
- **Meanings / API details:** the [Free Dictionary API](https://dictionaryapi.dev) (`api.dictionaryapi.dev`).
  A guess is accepted when the API has an entry for it; words it confirmed are remembered in `valid_words_en`.
  If the API can't be reached or is rate-limited, the guess is checked against the ENABLE word list instead,
  so the game keeps working. In Kelime anlamı modu, the first definition that isn't marked obsolete/archaic is the
  clue (the answer is hidden as `___`) when a word has no stored WordNet definition.
- **Meaning mode** uses definitions stored with the word list (already built in `data/en/meaning-words.json`),
  taken from [Open English WordNet](https://en-word.net/) (CC BY 4.0, based on Princeton WordNet; credited on the
  privacy page): the word's main part of speech, its first sense that isn't offensive, with the word hidden as `___`.
  No request is made while playing. To rebuild: clone https://github.com/globalwordnet/english-wordnet and run
  `npm run words:build:en -- --wordnet-dir=english-wordnet/src/yaml`. (Without WordNet, definitions are fetched from
  dictionaryapi.dev during play, which is slow and sometimes unavailable.)
- **Secret words** (`npm run words:build:en`, already built in `data/en/`): ENABLE dictionary words (public domain,
  no proper nouns) that are among the 50,000 most frequent words in English subtitles (OpenSubtitles) **and** in
  dolph/dictionary's `popular.txt`, most common first. Plurals (apples, knives) and plain inflections whose base is
  more common (walked, running) are removed; words like "morning" stay. `data/en/blocklist.txt` removes crude words,
  and dictionary entries people read as names (jones, paris). Result: 2,000 words each for 5, 6, 7 and 8 letters (about 1,460 for 4 letters: WordNet head words only, to skip
  short names and abbreviations),
  and 2,000 each for 5-8 letters (about 1,600 for 4 letters, where common words run out) in Kelime anlamı modu. Read `data/en/answer-words.txt`, add anything you don't like
  to the blocklist, re-run the build and `npm run db:setup`.
- Rakibine sor: a word a player writes must be a real English word (same check as guesses).
- **More idioms and proverbs:** `npm run words:build:en-phrases` (English: up to 2000 idioms of common words, at least 1000) adds English Wiktionary's idiomatic phrases and
  proverbs (made of everyday words, widely translated first) to the WordNet idioms and MAPS proverbs, up to 1500
  idioms and 700 proverbs.

## Reporting, blocking, moderation

Required by Google Play for apps with user-generated content (the Yalancıyı bul chat and usernames):

- **Report / block:** tapping another player's name (chat, lobbies, standings, leaderboards) opens a panel to report
  the player or that chat message (reason + optional note; the message text is copied into the report) and to block
  them. Blocked players' messages are hidden from the blocker, and lobby matches never put the two together (either
  way). Players manage their blocks on the Account page. Community rules: `/kurallar`; signing up accepts them.
- **Moderation:** usernames listed in `ADMIN_USERNAMES` (.env) can open **`/yonetim`**: open reports, newest first,
  with the reported message; per report "Sorun yok", "Mesajı sil" or "Hesabı kapat" (bans the player: logged out
  everywhere within a minute, can't log in, their messages are hidden). Code: `lib/moderation.js`; tables
  `reports`, `user_blocks`, column `users.banned_at` (added by `db:setup`).

## How to play, splash screen, daily reminder

- **Tutorials:** every mode has a few "how to play" slides with small pictures (`lib/tutorials.js`,
  `components/Tutorial.jsx`, texts `tut*` in every language). They open by themselves the first time a player meets
  that mode on a device (remembered in the browser's storage), from the "?" button in games and rooms, and for all
  modes from "Nasıl oynanır? / How to play" in the menu.
- **Splash screen (app):** the logo as letter cards on paper while the game loads (Android 12+ shows the system
  splash with the app icon first).
- **Daily reminder (app):** made entirely on the phone, with no server and no Google service: the app sets an alarm
  at the time the player chooses (Account page, default 19:00) and shows a notification only if the game wasn't
  opened that day. Settings live only on the phone; nothing is logged anywhere (`android/.../Reminders.java`).
  Notifications about games (match found, your turn) are not possible this way, since the phone can't learn about
  them while the app is closed without a server or push service.

## Scoring

| | 4 letters | 5 letters | 6 letters | 7 letters | 8 letters |
|---|---|---|---|---|---|
| Tries | 5 | 5 | 5 | 6 | 6 |
| Word solved on guess 1 | 50 | 100 | 150 | 800 | 1200 |
| Each extra guess | −20% | −20% | −20% | −20% (6th guess: same as 5th) | −20% (6th guess: same as 5th) |
| Rakibine sor: author, per opponent who misses | 150 | 100 | 75 | 50 | 15 |

Serial runs also get a time bonus: `(300 − seconds) × base/100 × (words correct / 5)`; in a Karışık series `base`
is the average of its words' base points.
Leaderboards add up the score of every finished challenge (single player and multiplayer) since midnight (daily)
or Monday midnight (weekly), Istanbul time. All numbers live in `lib/scoring.js`.

## Setup

On your computer (development): Node.js 22.9+ and a MySQL 8 database (e.g. MySQL installed locally, or the
database from `docker compose up db`).

```bash
npm install
cp .env.example .env.local        # DB_HOST/DB_USER/DB_PASSWORD/DB_NAME and JWT_SECRET
npm run words:build               # Turkish: downloads TDK's list and builds data/*.json
npm run words:build:en            # optional: rebuilds data/en/*.json (already included)
npm run words:build:intl          # German, French, Spanish, Italian + more English idioms (large downloads)
npm run db:setup                  # creates/updates the tables and loads every language that has been built
npm run dev                       # http://localhost:3000
npm test                          # game-logic, word-list and translation tests
```

If neither Turkish source can be downloaded from your network, download `sozluk/v12/v12.gts.json.tar.gz` from
https://github.com/ogun/guncel-turkce-sozluk in your browser and run
`npm run words:build -- --tdk-file=path/to/v12.gts.json.tar.gz` (a `.json`, `.jsonl`, `.txt` or `.gz` list works too).
Defaults: 2000 classic words and 2000 meaning-mode words per length, 2000 Kelime türet board words, ranked with the
full frequency list. Options: `--per-length=4000` (bigger pool, e.g. 12,000 classic words), `--meaning-per-length=…`,
`--seeds=…`, `--freq=50k` (smaller frequency list), `--freq-file=path`, `--no-freq` (every dictionary word qualifies).

## Deploy (VPS)

Website, API and MySQL run on one server with Docker Compose (`docker-compose.yml`: MySQL 8.4, the app, and Caddy
for automatic HTTPS on your domain). Step by step, including testing on localhost: **[DEPLOY.md](DEPLOY.md)**.

## Android app (Google Play)

`android/` is an Android Studio project (Java): your site in a full-screen WebView, with no ads.
The page and the app talk through `window.KelimeApp` (`lib/app-bridge.js`, `android/.../AppBridge.java`):
the app's share sheet for invite links. The release app opens your domain (https only); the debug build opens the
game on your computer (`http://10.0.2.2:3000` from the emulator). Step by step: **[ANDROID.md](ANDROID.md)**.

## Project layout

```
app/                     pages and API routes (App Router)
  api/auth/*             register, login, logout
  api/games/*            start a single-player game, read state, submit a guess
  api/rooms/*            create / view / join / close a multiplayer challenge
  api/leaderboard        daily & weekly totals
components/              AuthForm, Menu, Game, Board, Keyboard, Room, Leaderboard
lib/
  turkish.js             Turkish casing, letters, green/yellow/gray check
  lang.js                letters, normalizing and keyboards of the six languages
  i18n.js, i18n/*.js     interface text: Turkish + English, German, French, Spanish, Italian
  english.js             dictionaryapi.dev lookups and English clues
  wordlist-en.js         filters for building the English word lists
  scoring.js             points, time bonus, room durations
  game.js                word picking, game state, guess handling
  rooms.js               multiplayer challenges (invite links and lobby matches)
  matchmaking.js         lobby matches: joining, presence, countdown, starting every mode
  match-rules.js         lobby rules without a database (min players, countdown, which lobby)
  validate.js            Turkish: valid_words + TDK · English: dictionaryapi.dev + ENABLE fallback ·
                         German/French/Spanish/Italian: valid_words_intl + Wiktionary API (wiktionary.js)
  wiktextract.js         picking words, meanings, idioms, proverbs from Wiktionary data (kaikki.org)
  wordlist.js            filters for building the word lists
scripts/                 build-wordlist.mjs (tr), build-wordlist-en.mjs, build-wordlist-wikt.mjs (de fr es it,
                         English phrases), setup-db.mjs, check-i18n.mjs
data/en/                 English word lists and blocklist (data/de, fr, es, it: created by the builds)
Dockerfile, docker-compose.yml, Caddyfile   the server setup (DEPLOY.md)
sql/schema.sql           tables
```

## Notes and limits

- Guesses are checked on the server: cached list first, then TDK. The TDK API only knows dictionary head words, so
  inflected forms like "kitabı" are rejected. That's the usual rule for Turkish Wordle games.
- If TDK can't be reached, words that aren't in the stored list are rejected (the stored list has every TDK entry
  of 3-10 letters, so this almost never matters).
- English follows the same rule: a word needs its own dictionaryapi.dev entry with a real definition; entries that
  are only "plural of …" / "past tense of …" don't count (so "planes" is rejected, "trained" as an adjective is fine).
- Multiplayer updates by polling (no WebSockets needed). To keep request costs down, the interval follows
  the situation (`lib/poll.js`): 10 s while you play your own game in a room (only the standings need it), 4-12 s
  while watching, 2-3 s in a lobby, 1.5-3 s in Yalancıyı bul rounds, and slower while nothing changes; background tabs
  pause (lobbies keep checking in every 5 s). The server also skips work that isn't due on each check.
  Each player's timer starts when they join. The challenge closes for everyone after 10 minutes (one word) or
  20 minutes (serial), or earlier as soon as every player has finished (invite rooms: at least 2 players).
  Yalancıyı bul ends when one side has won. There is no manual "end for everyone" button.
- Timed games whose players left (a Kelime türet round after its 3 minutes, a game in a room that has closed) are
  closed when the leaderboard is loaded (at most once a minute, `lib/sweep.js`), at the moment their time ran out,
  so their points count. Untimed single-player games still count only when played to the end.
- Sessions are signed httpOnly cookies (30 days). Passwords are hashed with bcrypt.
- Not included yet: password reset, and rate limiting on login and guesses (Caddy's rate-limit module or a
  firewall such as Cloudflare in front of the server can add it before a public launch).
