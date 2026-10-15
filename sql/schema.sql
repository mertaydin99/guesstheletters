-- Kelime Oyunu schema (MySQL 8 / TiDB compatible).
-- Safe to run more than once: every statement is CREATE ... IF NOT EXISTS.
--
-- Word columns use utf8mb4_bin on purpose: the default (accent-insensitive)
-- collations treat ı = i, ç = c, ş = s ... which would merge different words.
-- All timestamps are stored in UTC (the app always passes them in).

CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(191) NOT NULL,
  username      VARCHAR(20)  NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  has_password  TINYINT(1)   NOT NULL DEFAULT 1, -- 0: made with "Google ile devam et", no password yet
  google_sub    VARCHAR(64)  NULL,             -- Google account id (lib/google-auth.js)
  created_at    DATETIME     NOT NULL,
  last_seen     DATETIME     NULL,             -- last time an app page of theirs checked in (online count)
  banned_at     DATETIME     NULL,             -- banned by an admin (reports): logged out, can't log in
  is_bot        TINYINT(1)   NOT NULL DEFAULT 0, -- "Oyuncu bul" filled-in opponent (fillers.js): never logs in, no leaderboard
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_last_seen (last_seen),
  KEY idx_users_bot (is_bot),
  KEY idx_users_created (created_at),
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_google (google_sub)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Secret-word pools (the common words picked at random).
--   active = 1          → used in the classic game (5-7 letters)
--   meaning_active = 1  → used in Kelime anlamı modu, with `clue` = its TDK meaning (answer hidden)
CREATE TABLE IF NOT EXISTS words (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lang           VARCHAR(2) NOT NULL DEFAULT 'tr', -- 'tr' or 'en'
  word           VARCHAR(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  word_length    TINYINT UNSIGNED NOT NULL,
  active         TINYINT(1) NOT NULL DEFAULT 1,
  meaning_active TINYINT(1) NOT NULL DEFAULT 0,
  clue           TEXT NULL,
  letters_seed   TINYINT(1) NOT NULL DEFAULT 0, -- Kelime türet: common 10-letter word used for boards
  UNIQUE KEY uq_words_lang_word (lang, word),
  KEY idx_words_pick (word_length, active),
  KEY idx_words_meaning (meaning_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Every accepted guess: the full 5-7 letter TDK list plus words confirmed by the TDK API.
CREATE TABLE IF NOT EXISTS valid_words (
  word     VARCHAR(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  source   VARCHAR(16) NOT NULL DEFAULT 'tdk-list',
  added_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- English guesses: the local list (ENABLE 'list' + dictionary words 'dict', answered at once) and
-- words confirmed by dictionaryapi.dev ('api'); the API is only asked for words not in the list.
CREATE TABLE IF NOT EXISTS valid_words_en (
  word     VARCHAR(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  source   VARCHAR(8) NOT NULL DEFAULT 'list', -- 'dict' / 'list' local list · 'api' confirmed by dictionaryapi.dev
  added_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- German, French, Spanish, Italian guesses: every word and inflected form from that language's
-- Wiktionary (source 'list', loaded by db:setup) plus words Wiktionary's API confirmed during play ('api').
CREATE TABLE IF NOT EXISTS valid_words_intl (
  lang     VARCHAR(2) NOT NULL,
  word     VARCHAR(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  source   VARCHAR(8) NOT NULL DEFAULT 'list',
  added_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (lang, word)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Multiplayer challenges.
CREATE TABLE IF NOT EXISTS rooms (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code        CHAR(6) NOT NULL,
  host_id     INT UNSIGNED NOT NULL,
  word_length TINYINT UNSIGNED NOT NULL,          -- 0 in meaning mode (mixed lengths)
  type        ENUM('single','serial') NOT NULL,
  mode        VARCHAR(10) NOT NULL DEFAULT 'classic', -- 'classic', 'meaning', 'opponent' or 'liar'
  lang        VARCHAR(2) NOT NULL DEFAULT 'tr',       -- language of the words: 'tr' or 'en'
  phase       VARCHAR(10) NOT NULL DEFAULT 'play',    -- opponent: lobby → submit → guess; liar: lobby → round ⇄ vote → over
  status      ENUM('open','closed') NOT NULL DEFAULT 'open',
  matchmaking TINYINT(1) NOT NULL DEFAULT 0,          -- 1 = lobby match (strangers), 0 = invite link
  deadline_at DATETIME NULL,                          -- match: countdown end in the lobby, word-entry end (opponent)
  round_id    INT UNSIGNED NULL,                      -- Word builder: the room's letters (letter_rounds.id)
  rematch_code CHAR(6) NULL,                          -- invite rooms: the "Rövanş" room opened after this one
  created_at  DATETIME NOT NULL,
  ends_at     DATETIME NOT NULL,
  UNIQUE KEY uq_rooms_code (code),
  KEY idx_rooms_match (matchmaking, phase, mode, lang),
  KEY idx_rooms_ends (ends_at),
  KEY idx_rooms_round (round_id),
  CONSTRAINT fk_rooms_host FOREIGN KEY (host_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Rakibine sor modu: who joined the room, and the word each player submitted.
CREATE TABLE IF NOT EXISTS room_players (
  room_id      INT UNSIGNED NOT NULL,
  user_id      INT UNSIGNED NOT NULL,
  joined_at    DATETIME NOT NULL,
  word         VARCHAR(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
  submitted_at DATETIME NULL,
  eliminated   TINYINT(1) NOT NULL DEFAULT 0, -- Yalancıyı bul: voted out
  last_seen    DATETIME NULL,                 -- lobby matches: last poll, to drop players who left
  PRIMARY KEY (room_id, user_id),
  KEY idx_room_players_user (user_id),          -- "the lobbies I'm waiting in" (Oyuncu bul)
  CONSTRAINT fk_room_players_room FOREIGN KEY (room_id) REFERENCES rooms(id),
  CONSTRAINT fk_room_players_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The words of a challenge, fixed when the room is created (same for every player).
CREATE TABLE IF NOT EXISTS room_words (
  room_id  INT UNSIGNED NOT NULL,
  position TINYINT UNSIGNED NOT NULL,
  word_id  INT UNSIGNED NOT NULL,
  phrase_id INT UNSIGNED NULL, -- Deyim / Atasözü modes: the phrase (word_id = its hidden word)
  PRIMARY KEY (room_id, position),
  CONSTRAINT fk_room_words_room FOREIGN KEY (room_id) REFERENCES rooms(id),
  CONSTRAINT fk_room_words_word FOREIGN KEY (word_id) REFERENCES words(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One row per player per challenge (single player or inside a room).
CREATE TABLE IF NOT EXISTS games (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id          INT UNSIGNED NOT NULL,
  room_id          INT UNSIGNED NULL,
  word_length      TINYINT UNSIGNED NOT NULL,          -- 0: meaning mode or Karışık (every word its own length)
  type             ENUM('single','serial') NOT NULL,
  mode             VARCHAR(10) NOT NULL DEFAULT 'classic', -- 'classic', 'meaning', 'opponent', 'liar' or 'letters'
  lang             VARCHAR(2) NOT NULL DEFAULT 'tr',       -- language of the words: 'tr' or 'en'
  status           ENUM('playing','finished') NOT NULL DEFAULT 'playing',
  word_count       TINYINT UNSIGNED NOT NULL,
  current_position TINYINT UNSIGNED NOT NULL DEFAULT 0,
  words_correct    TINYINT UNSIGNED NOT NULL DEFAULT 0,
  score            INT NOT NULL DEFAULT 0,
  time_bonus       INT NOT NULL DEFAULT 0,
  round_id         INT UNSIGNED NULL,                   -- Word builder: letter_rounds.id · newer modes: mode_rounds.id
  stage_started_at DATETIME NULL,                       -- Bir kelime bir işlem: when the current stage began
  started_at       DATETIME NOT NULL,
  finished_at      DATETIME NULL,
  UNIQUE KEY uq_games_room_user (room_id, user_id),
  KEY idx_games_leaderboard (status, finished_at),
  KEY idx_games_user (user_id, started_at),
  KEY idx_games_cleanup (status, started_at),
  KEY idx_games_round (round_id),
  CONSTRAINT fk_games_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_games_room FOREIGN KEY (room_id) REFERENCES rooms(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS game_words (
  game_id      INT UNSIGNED NOT NULL,
  position     TINYINT UNSIGNED NOT NULL,
  word_id      INT UNSIGNED NOT NULL,
  finished     TINYINT(1) NOT NULL DEFAULT 0,
  solved       TINYINT(1) NOT NULL DEFAULT 0,
  guesses_used TINYINT UNSIGNED NOT NULL DEFAULT 0,
  author_id    INT UNSIGNED NULL, -- Rakibine sor modu: the player who submitted this word
  phrase_id    INT UNSIGNED NULL, -- Deyim / Atasözü modes: the phrase (word_id = its hidden word)
  revealed     VARCHAR(40) NULL,  -- "Harf al": letter positions shown so far, e.g. "0,3"
  free_revealed TINYINT UNSIGNED NOT NULL DEFAULT 0, -- of those, given for a watched ad (no point penalty)
  extra_guesses TINYINT UNSIGNED NOT NULL DEFAULT 0, -- one more guess for a watched ad (Android app)
  PRIMARY KEY (game_id, position),
  KEY idx_game_words_word (word_id),
  CONSTRAINT fk_game_words_game FOREIGN KEY (game_id) REFERENCES games(id),
  CONSTRAINT fk_game_words_word FOREIGN KEY (word_id) REFERENCES words(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS guesses (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  game_id    INT UNSIGNED NOT NULL,
  position   TINYINT UNSIGNED NOT NULL,
  guess      VARCHAR(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  pattern    VARCHAR(16) NOT NULL,
  created_at DATETIME NOT NULL,
  KEY idx_guesses_game (game_id, position),
  CONSTRAINT fk_guesses_game FOREIGN KEY (game_id) REFERENCES games(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Yalancıyı bul modu: one row per started game (secret word, imposter, current round).
CREATE TABLE IF NOT EXISTS liar_state (
  room_id       INT UNSIGNED NOT NULL PRIMARY KEY,
  word_id       INT UNSIGNED NOT NULL,
  imposter_id   INT UNSIGNED NOT NULL,
  imposter2_id  INT UNSIGNED NULL,  -- the second liar (games that started with more than 6 players)
  player_count  TINYINT UNSIGNED NOT NULL,
  round_no      TINYINT UNSIGNED NOT NULL DEFAULT 1,
  phase_ends_at DATETIME NOT NULL,
  started_at    DATETIME NOT NULL,
  winner        VARCHAR(10) NULL,  -- 'crew' or 'imposter' when the game is over
  last_event    TEXT NULL,         -- JSON: result of the last vote
  CONSTRAINT fk_liar_state_room FOREIGN KEY (room_id) REFERENCES rooms(id),
  CONSTRAINT fk_liar_state_word FOREIGN KEY (word_id) REFERENCES words(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS liar_votes (
  room_id    INT UNSIGNED NOT NULL,
  round_no   TINYINT UNSIGNED NOT NULL,
  voter_id   INT UNSIGNED NOT NULL,
  target_id  INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL,
  PRIMARY KEY (room_id, round_no, voter_id),
  CONSTRAINT fk_liar_votes_room FOREIGN KEY (room_id) REFERENCES rooms(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Room chat (Yalancıyı bul).
CREATE TABLE IF NOT EXISTS room_messages (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_id    INT UNSIGNED NOT NULL,
  user_id    INT UNSIGNED NOT NULL,
  body       VARCHAR(300) NOT NULL,
  created_at DATETIME NOT NULL,
  KEY idx_room_messages_room (room_id, id),
  CONSTRAINT fk_room_messages_room FOREIGN KEY (room_id) REFERENCES rooms(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Kelime türet / Word builder: one set of 10 letters (a round), shared by everyone in a room.
--   letters  = the 10 letters in board order (lower case, no separator)
--   possible = not used any more (kept so older databases don't need a change)
CREATE TABLE IF NOT EXISTS letter_rounds (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lang       VARCHAR(2) NOT NULL DEFAULT 'tr',
  letters    VARCHAR(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  seed_word  VARCHAR(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  possible   MEDIUMTEXT NULL,
  created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Words a player formed in a Word builder game.
CREATE TABLE IF NOT EXISTS letter_words (
  game_id    INT UNSIGNED NOT NULL,
  word       VARCHAR(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  points     SMALLINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL,
  PRIMARY KEY (game_id, word),
  CONSTRAINT fk_letter_words_game FOREIGN KEY (game_id) REFERENCES games(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Deyim / Atasözü (Idiom / Proverb) modes: an idiom or proverb with one word hidden.
--   Turkish from TDK; English idioms from Open English WordNet, English proverbs from MAPS.
--   word_id = the hidden word (the answer), masked = the phrase with "___", meaning = its meaning
CREATE TABLE IF NOT EXISTS phrases (
  id      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  kind    VARCHAR(10) NOT NULL, -- 'idiom' or 'proverb'
  lang    VARCHAR(2) NOT NULL DEFAULT 'tr',
  phrase  VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  word_id INT UNSIGNED NOT NULL,
  masked  VARCHAR(191) NOT NULL,
  meaning TEXT NOT NULL,
  active  TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_phrases_lang (kind, lang, phrase),
  KEY idx_phrases_active (kind, lang, active),
  CONSTRAINT fk_phrases_word FOREIGN KEY (word_id) REFERENCES words(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Reports of chat messages / players (Google Play: user-generated content must be reportable).
CREATE TABLE IF NOT EXISTS reports (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reporter_id   INT UNSIGNED NULL,
  reported_id   INT UNSIGNED NULL,
  reported_name VARCHAR(40) NOT NULL,
  room_id       INT UNSIGNED NULL,
  message_id    INT UNSIGNED NULL,
  message_body  VARCHAR(400) NULL,        -- copy of the reported message, kept for review
  reason        VARCHAR(20) NOT NULL,     -- offensive, harassment, spam, username, cheating, other
  note          VARCHAR(300) NULL,
  status        VARCHAR(10) NOT NULL DEFAULT 'open', -- 'open' or 'done'
  created_at    DATETIME NOT NULL,
  handled_at    DATETIME NULL,
  KEY idx_reports_status (status, created_at),
  KEY idx_reports_reporter (reporter_id, created_at),
  KEY idx_reports_reported (reported_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Players a player has blocked: their chat messages are hidden, and lobby matches never put them together.
CREATE TABLE IF NOT EXISTS user_blocks (
  blocker_id INT UNSIGNED NOT NULL,
  blocked_id INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id),
  KEY idx_user_blocks_blocked (blocked_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- Players banned from /yonetim ("Yasakla ve sil"): their account and data are deleted, and the
-- email address and username are kept here so they can't sign up again with them.
CREATE TABLE IF NOT EXISTS banned_accounts (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email      VARCHAR(191) NOT NULL,
  username   VARCHAR(40) NOT NULL,
  banned_by  VARCHAR(40) NULL,
  banned_at  DATETIME NOT NULL,
  UNIQUE KEY uq_banned_email (email),
  KEY idx_banned_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The content of a game of the newer modes, as JSON, shared by everyone in a room
-- (games.round_id / rooms.round_id): Kelime Avı the grid, Kelime Kasırgası the rules,
-- Bir kelime bir işlem the letters and numbers of every round.
CREATE TABLE IF NOT EXISTS mode_rounds (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  mode       VARCHAR(10) NOT NULL,
  lang       VARCHAR(2) NOT NULL DEFAULT 'tr',
  data       MEDIUMTEXT NOT NULL,
  created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bir kelime bir işlem: a player's answer to each stage (round_no 0-2, stage 'word' or 'calc').
CREATE TABLE IF NOT EXISTS wordcalc_answers (
  game_id    INT UNSIGNED NOT NULL,
  round_no   TINYINT UNSIGNED NOT NULL,
  stage      VARCHAR(4) NOT NULL,
  word       VARCHAR(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
  joker      VARCHAR(2) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
  word_len   TINYINT UNSIGNED NOT NULL DEFAULT 0,   -- 0: no valid word
  result     INT UNSIGNED NULL,                    -- numbers stage: the answer (NULL: none)
  distance   INT UNSIGNED NULL,
  ops        TINYINT UNSIGNED NOT NULL DEFAULT 0,
  steps      TEXT NULL,                            -- JSON, to show the player's working
  points     SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  PRIMARY KEY (game_id, round_no, stage),
  CONSTRAINT fk_wordcalc_answers_game FOREIGN KEY (game_id) REFERENCES games(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- "Oyuncu bul": the timeline of a filled-in opponent's game (fillers.js).
CREATE TABLE IF NOT EXISTS filler_plans (
  game_id INT UNSIGNED NOT NULL PRIMARY KEY,
  plan    MEDIUMTEXT NOT NULL,
  step    SMALLINT UNSIGNED NOT NULL DEFAULT 0,  -- events already applied
  CONSTRAINT fk_filler_plans_game FOREIGN KEY (game_id) REFERENCES games(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Kelime Kasırgası, "Oyuncu bul": players tied on top after the 8 rounds play 10-second
-- sudden-death rounds. The first round one of them answers and another doesn't decides it.
CREATE TABLE IF NOT EXISTS tornado_overtime (
  room_id        INT UNSIGNED NOT NULL PRIMARY KEY,
  started_at     DATETIME NOT NULL,                       -- the first overtime round begins
  players        VARCHAR(255) NOT NULL,                   -- JSON: game ids still in
  next_round     TINYINT UNSIGNED NOT NULL DEFAULT 0,     -- the first round not settled yet
  status         VARCHAR(8) NOT NULL DEFAULT 'on',        -- 'on' | 'done'
  winner_game_id INT UNSIGNED NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Words a dictionary API said are not words (all languages), so a repeated wrong guess is answered
-- at once instead of asking the API again. Forgotten after 30 days (dictionaries change).
CREATE TABLE IF NOT EXISTS rejected_words (
  lang       VARCHAR(2) NOT NULL,
  word       VARCHAR(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  checked_at DATETIME NOT NULL,
  PRIMARY KEY (lang, word)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Leaderboards: one row per finished game of a real player, kept for good. Games themselves (and
-- their words, guesses, rooms…) are deleted a day after they finish (lib/cleanup.js); their result
-- stays here. Filled-in "Oyuncu bul" opponents are never written here.
CREATE TABLE IF NOT EXISTS scores (
  game_id       INT UNSIGNED NOT NULL PRIMARY KEY,      -- the game it came from (that row is deleted later)
  user_id       INT UNSIGNED NOT NULL,
  mode          VARCHAR(10) NOT NULL,
  lang          VARCHAR(2) NOT NULL,
  type          ENUM('single','serial') NOT NULL,
  word_length   TINYINT UNSIGNED NOT NULL,
  score         INT NOT NULL,
  words_correct SMALLINT UNSIGNED NOT NULL,
  word_count    SMALLINT UNSIGNED NOT NULL,
  won           TINYINT(1) NOT NULL DEFAULT 0,          -- online match: finished first (Başarımlar)
  finished_at   DATETIME NOT NULL,
  KEY idx_scores_board (mode, lang, finished_at),
  KEY idx_scores_finished (finished_at),
  KEY idx_scores_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Secret words and phrases a player had lately (kind 'w' word, 'p' phrase), so the next games pick
-- others for 30 days. Small rows, deleted after 30 days.
CREATE TABLE IF NOT EXISTS seen_words (
  user_id INT UNSIGNED NOT NULL,
  kind    CHAR(1) NOT NULL,
  item_id INT UNSIGNED NOT NULL,
  seen_at DATETIME NOT NULL,
  PRIMARY KEY (user_id, kind, item_id),
  KEY idx_seen_words_at (seen_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Friends: a request (status 'pending', user_id → friend_id) that the other player accepts
-- ('accepted': one row per friendship, either direction). notified = 1 once the "friend request"
-- message was shown to the other player. Kept until removed (or an account is deleted).
CREATE TABLE IF NOT EXISTS friends (
  user_id    INT UNSIGNED NOT NULL,
  friend_id  INT UNSIGNED NOT NULL,
  status     ENUM('pending','accepted') NOT NULL DEFAULT 'pending',
  notified   TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  PRIMARY KEY (user_id, friend_id),
  KEY idx_friends_friend (friend_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Game invites to a friend (kind 'invite') or to the players of a finished game (kind 'rematch').
-- Shown once (seen = 1); deleted after a day by the cleanup (lib/cleanup.js).
CREATE TABLE IF NOT EXISTS game_invites (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  from_id    INT UNSIGNED NOT NULL,
  to_id      INT UNSIGNED NOT NULL,
  room_code  CHAR(6) NOT NULL,
  kind       VARCHAR(10) NOT NULL DEFAULT 'invite',
  seen       TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_game_invites (from_id, to_id, room_code),
  KEY idx_game_invites_to (to_id, seen, created_at),
  KEY idx_game_invites_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Feedback from players: a problem with a word or its meaning (from the game's word list), or a
-- general message (footer link). Reviewed in /yonetim. Kept until handled (then 90 days).
CREATE TABLE IF NOT EXISTS feedback (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    INT UNSIGNED NULL,
  kind       VARCHAR(16) NOT NULL,              -- wrong_word, wrong_meaning, offensive, bug, idea, other
  lang       VARCHAR(2) NULL,
  mode       VARCHAR(10) NULL,
  word       VARCHAR(80) NULL,
  clue       VARCHAR(400) NULL,
  message    VARCHAR(600) NULL,
  status     VARCHAR(10) NOT NULL DEFAULT 'open', -- 'open' or 'done'
  created_at DATETIME NOT NULL,
  handled_at DATETIME NULL,
  KEY idx_feedback_status (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Daily counters for the admin statistics (things whose rows are deleted after the game, e.g. how many
-- "Oyuncu bul" matches started and how many used filled-in opponents). One row per day and name.
CREATE TABLE IF NOT EXISTS daily_stats (
  day   DATE NOT NULL,
  name  VARCHAR(32) NOT NULL,
  value INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (day, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Rewarded ads (Android app): a player asks to watch an ad for a free letter or one more guess; the
-- reward is given once Google confirms the ad was watched (server-side verification, lib/ads.js).
-- Deleted after a day by the cleanup.
CREATE TABLE IF NOT EXISTS ad_rewards (
  token          CHAR(32) NOT NULL PRIMARY KEY,
  user_id        INT UNSIGNED NOT NULL,
  game_id        INT UNSIGNED NOT NULL,
  position       TINYINT UNSIGNED NOT NULL,
  kind           VARCHAR(8) NOT NULL,              -- 'hint' or 'guess'
  status         VARCHAR(10) NOT NULL DEFAULT 'pending', -- pending → verified → used
  transaction_id VARCHAR(80) NULL,
  created_at     DATETIME NOT NULL,
  verified_at    DATETIME NULL,
  UNIQUE KEY uq_ad_rewards_tx (transaction_id),
  KEY idx_ad_rewards_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Başarımlar (achievements, lib/achievements-catalog.js): one row per achievement a player unlocked.
-- seen: 0 until the unlock pop-up showed it (then the number that claimed it, lib/achievements.js).
-- Kept for good; deleted with the account (also when banned).
CREATE TABLE IF NOT EXISTS achievements (
  user_id     INT UNSIGNED NOT NULL,
  code        VARCHAR(32) NOT NULL,
  unlocked_at DATETIME NOT NULL,
  seen        INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, code),
  KEY idx_achievements_seen (user_id, seen)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

