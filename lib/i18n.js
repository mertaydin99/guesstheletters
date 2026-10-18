// Interface text. t(lang, key, vars) fills {placeholders}. Shared by server and browser.
// Turkish and English live here as [tr, en] pairs; German, French, Spanish and Italian in
// lib/i18n/<lang>.js (a key missing there falls back to English). Game words come from each
// language's word list.
import de from './i18n/de.js';
import fr from './i18n/fr.js';
import es from './i18n/es.js';
import it from './i18n/it.js';

const MORE = { de, fr, es, it };

const STRINGS = {
  // ── common ──
  loading: ['Yükleniyor…', 'Loading…'],
  home: ['Ana sayfa', 'Home'],
  newGame: ['Yeni oyun', 'New game'],
  leaderboard: ['Liderlik tablosu', 'Leaderboard'],
  leaderboardNav: ['Liderlik', 'Leaderboard'],
  leaderboardLink: ['Liderlik tablosu →', 'Leaderboard →'],
  logout: ['Çıkış', 'Log out'],
  onlineOne: ['1 oyuncu online', '1 player online'],
  onlineN: ['{n} oyuncu online', '{n} players online'],
  onlineTitle: ['Şu an çevrimiçi oyuncular (son 2 dakika)', 'Players online now (last 2 minutes)'],
  back: ['← Geri', '← Back'],
  genericError: ['Bir hata oluştu, tekrar deneyin.', 'Something went wrong, please try again.'],
  privacy: ['Gizlilik politikası', 'Privacy policy'],
  account: ['Hesap', 'Account'],
  language: ['Dil', 'Language'],
  langTr: ['Türkçe', 'Türkçe'],
  langEn: ['English', 'English'],
  // A language as a word in the current interface language (leaderboards, rooms).
  wordLangTr: ['Türkçe', 'Turkish'],
  wordLangEn: ['İngilizce', 'English'],
  wordLangDe: ['Almanca', 'German'],
  wordLangFr: ['Fransızca', 'French'],
  wordLangEs: ['İspanyolca', 'Spanish'],
  wordLangIt: ['İtalyanca', 'Italian'],
  noClue: ['Bu kelimenin anlamı şu anda yüklenemedi.', "The definition couldn't be loaded right now."],
  languageNote: ['Kelimeler ve arayüz bu dilde olur.', 'Words and interface use this language.'],
  send: ['Gönder', 'Send'],
  join: ['Katıl', 'Join'],
  hostTag: [' (kurucu)', ' (host)'],
  youTag: [' (sen)', ' (you)'],

  // ── home / auth ──
  heroTitle: ['GuessLetters', 'GuessLetters'],
  heroText: [
    'Gizli kelimeyi 5 denemede bul (7 ve 8 harfli kelimelerde 6). Yeşil: harf doğru yerde. Sarı: harf kelimede var ama yeri yanlış. Gri: harf kelimede yok.',
    'Find the secret word in 5 tries (6 for 7 and 8-letter words). Green: right letter, right place. Yellow: the letter is in the word but somewhere else. Gray: the letter is not in the word.',
  ],
  heroLogin: ['Oynamak için kayıt olun veya giriş yapın.', 'Sign up or log in to play.'],
  register: ['Kayıt ol', 'Sign up'],
  login: ['Giriş yap', 'Log in'],
  email: ['E-posta', 'Email'],
  username: ['Kullanıcı adı', 'Username'],
  usernameHint: ['(liderlik tablosunda görünür)', '(shown on leaderboards)'],
  password: ['Şifre', 'Password'],
  passwordHint: ['(en az 8 karakter)', '(at least 8 characters)'],
  pleaseWait: ['Bekleyin…', 'Please wait…'],
  registerAndPlay: ['Kayıt ol ve başla', 'Sign up and play'],
  agreeBefore: ['Kayıt olarak ', 'By signing up you accept the '],
  agreeLink: ['gizlilik politikasını', 'privacy policy'],
  agreeAfter: [' kabul etmiş olursunuz.', '.'],

  // ── menu ──
  hello: ['Merhaba {name}', 'Hello {name}'],
  stepMode: ['Mod', 'Mode'],
  stepLengthOrMode: ['Uzunluk / Anlam', 'Length / Mode'],
  stepLength: ['Uzunluk', 'Length'],
  stepType: ['Tür', 'Type'],
  solo: ['Tek oyunculu', 'Single player'],
  soloText: ['Kendi başına oyna, puanın liderlik tablosuna eklensin.', 'Play on your own; your points go to the leaderboard.'],
  multi: ['Arkadaşlarınla oyna', 'Play with friends'],
  multiText: [
    'Çok oyunculu: davet bağlantısı oluştur ve arkadaşlarına gönder. Oyuncu sınırı yok.',
    'Multiplayer: create an invite link and send it to your friends. No player limit.',
  ],
  match: ['Oyuncu bul', 'Find players'],
  waitingN: ['{n} oyuncu bekliyor', '{n} waiting'],
  waitingNone: ['Şu an bekleyen yok', 'Nobody waiting yet'],
  matchText: [
    'Çok oyunculu: lobide aynı oyunu seçen çevrimiçi oyuncularla eşleş. En az 2 (Yalancıyı bul: 3), en fazla {max} oyuncu.',
    'Multiplayer: get matched in the lobby with online players who picked the same game. 2 to {max} players (Find the liar: 3+).',
  ],
  nLetters: ['{n} harf', '{n} letters'],
  mixTitle: ['Karışık', 'Mixed'],
  mixText: ['Her kelime 4-8 harf arası rastgele; puan ve tahmin hakkı harf sayısına göre.', 'Each word has a random 4-8 letters; points and tries follow its length.'],
  mixSingleText: ['4-8 harfli rastgele bir kelime; harf sayısına göre 5 veya 6 tahmin hakkı.', 'One random word of 4-8 letters; 5 or 6 tries depending on its length.'],
  mixSerialText: ['4-8 harfli 5 kelime arka arkaya; her kelime kendi uzunluğunun kurallarıyla.', '5 words of 4-8 letters in a row; each word follows the rules of its length.'],
  mixOption: ['Karışık (4-8 harf)', 'Mixed (4-8 letters)'],
  rulesMix: ['Her kelime 4-8 harf arasında rastgele bir uzunluktadır. Tahmin hakkı ve puan o kelimenin uzunluğuna göre verilir; puanlar klasik liderlik tablosuna yazılır.', 'Every word has a random length of 4-8 letters. Tries and points follow that word\'s length; points go to the classic leaderboard.'],
  maxPoints: ['Kelime başına en fazla {p} puan', 'Up to {p} points per word'],
  meaningTitle: ['Kelime anlamı modu', 'Word meaning mode'],
  meaningText: [
    'TDK sözlüğündeki anlamdan kelimeyi bul. 4-8 harfli kelimeler, {n} tahmin hakkı. Ayrı liderlik tablosu.',
    'Find the word from its dictionary definition. 4–8 letter words, {n} tries. Separate leaderboard.',
  ],
  opponentTitle: ['Rakibine sor modu', 'Ask your opponent mode'],
  opponentText: [
    'Herkes bir kelime yazar, sonra rakiplerinin kelimelerini tahmin eder. Rakiplerin bulamadığı kelimen için de puan kazanırsın. Ayrı liderlik tablosu.',
    "Everyone writes a word, then guesses the opponents' words. You also score when opponents can't find yours. Separate leaderboard.",
  ],
  liarTitle: ['Yalancıyı bul modu', 'Find the liar mode'],
  liarText: [
    'Herkes gizli kelimeyi görür, yalancı hariç (6 kişiden fazlaysa 2 yalancı). {m} dakikalık turlarda sohbet edin, sonra oylayın. En az {p} oyuncu. Ayrı liderlik tablosu.',
    'Everyone sees the secret word except the liar (2 liars above 6 players). Chat in {m}-minute rounds, then vote. At least {p} players. Separate leaderboard.',
  ],
  lettersTitle: ['Kelime türet', 'Word builder'],
  lettersText: [
    '10 harften {m} dakikada 3-10 harfli kelimeler türet; uzun kelimeler daha çok puan. Tek başına veya çok oyunculu. Ayrı liderlik tablosu.',
    'Make 3-10 letter words from 10 letters in {m} minutes; longer words score more. Solo or multiplayer. Separate leaderboard.',
  ],
  multiOnly: ['Sadece çok oyunculu', 'Multiplayer only'],
  multiOnlyHint: ['Sadece çok oyunculu. Geri dönüp çok oyunculu bir seçenek seç.', 'Multiplayer only. Go back and choose a multiplayer option.'],
  findPlayers: ['Oyuncu bul', 'Find players'],
  rulesMatch: [
    "Oyuncu bul: sadece mod seçilir; aynı dildeki oyuncularla eşleşirsin. Önce seçtiğin moddakilerle, orada bekleyen yoksa aynı dildeki diğer modlarda bekleyenlerle; oyun katıldığın lobinin ayarıyla oynanır. Harf sayısı ve tek/seri oyun başlarken rastgele seçilir. Her zaman sadece aynı dildeki oyuncularla eşleşirsin. En az sayıya (2; Yalancıyı bul: 3) ulaşınca {s} saniyelik geri sayım başlar; 10 oyuncu olunca oyun hemen başlar. Arkadaşlarınla oyna: modu ve tek/seriyi sen seçersin; harf sayısı rastgele seçilir. Oyuncu sınırı yok.",
    "Find players: you only choose the mode; you are matched with players of your language. Players of your mode come first; if nobody is waiting there, players waiting in the other modes of your language; the game uses the settings of the lobby you join. Word length and single/series are picked at random when the game starts. You are only ever matched with players of your language. Once the minimum is reached (2; Find the liar: 3) a {s}-second countdown starts; with 10 players the game starts at once. Play with friends: you choose the mode and single/series; the length is picked at random. No player limit.",
  ],
  opponentLength: ['Herkes {n} harfli bir kelime yazar.', 'Everyone writes a {n}-letter word.'],
  typeSingle: ['Tek kelime', 'Single word'],
  typeSingleText: ['Rastgele bir kelime, {n} tahmin hakkı.', 'One random word, {n} tries.'],
  typeSerial: ['Seri', 'Series'],
  typeSerialText: ['5 kelime arka arkaya. Doğru sayısı ve süre puanı belirler.', '5 words in a row. Correct answers and time decide your score.'],
  meaningSingle: ['Tek anlam', 'Single definition'],
  idiomTitle: ['Deyim modu', 'Idiom mode'],
  idiomText: [
    'Anlamına bakarak deyimdeki gizli kelimeyi bul: "___ atmak". {n} tahmin hakkı, harf alabilirsin. Ayrı liderlik tablosu.',
    'Find the hidden word of an idiom from its meaning: "Kick the ___". {n} tries, you can buy letters. Separate leaderboard.',
  ],
  proverbTitle: ['Atasözü modu', 'Proverb mode'],
  proverbText: [
    'Anlamına bakarak atasözündeki gizli kelimeyi bul: "Damlaya damlaya ___ olur". {n} tahmin hakkı, harf alabilirsin. Ayrı liderlik tablosu.',
    'Find the hidden word of a proverb from its meaning: "Every cloud has a silver ___". {n} tries, you can buy letters. Separate leaderboard.',
  ],
  idiomSingle: ['Tek deyim', 'Single idiom'],
  idiomSingleText: ['Bir deyim, {n} tahmin hakkı.', 'One idiom, {n} tries.'],
  idiomSerialText: ['5 deyim arka arkaya. Doğru sayısı ve süre puanı belirler.', '5 idioms in a row. Correct answers and time decide your score.'],
  proverbSingle: ['Tek atasözü', 'Single proverb'],
  proverbSingleText: ['Bir atasözü, {n} tahmin hakkı.', 'One proverb, {n} tries.'],
  proverbSerialText: ['5 atasözü arka arkaya. Doğru sayısı ve süre puanı belirler.', '5 proverbs in a row. Correct answers and time decide your score.'],
  labelIdiomSingle: ['Deyim · Tek deyim', 'Idiom · Single'],
  labelIdiomSerial: ['Deyim · Seri (5 deyim)', 'Idiom · Series (5 idioms)'],
  labelProverbSingle: ['Atasözü · Tek atasözü', 'Proverb · Single'],
  labelProverbSerial: ['Atasözü · Seri (5 atasözü)', 'Proverb · Series (5 proverbs)'],
  boardIdiom: ['Deyim', 'Idioms'],
  boardProverb: ['Atasözü', 'Proverbs'],
  idiomClue: ['Deyim · gizli kelime {n} harf', 'Idiom · hidden word, {n} letters'],
  proverbClue: ['Atasözü · gizli kelime {n} harf', 'Proverb · hidden word, {n} letters'],
  hintAll: ['Bütün harfler açık (0 puan)', 'All letters shown (0 points)'],
  hintNote: ['Her harf kelimenin puanını azaltır, kısa kelimelerde daha çok; son harfi alırsan kelime 0 puanla biter.', 'Each letter lowers the word\'s points, more for short words; taking the last one ends the word with 0 points.'],
  rulesHints: [
    'Kelime anlamı, Deyim ve Atasözü modlarında istediğin kelimeyi yazabilirsin; yalnızca doğru kelime kabul edilir. "Harf al" kelimeden rastgele bir harfi yerinde gösterir; her harf kelimenin puanını yaklaşık yarıya indirir (yanlış bir tahminden daha pahalı). Kısa kelimede bir harf daha çok şey ele verdiği için ceza daha yüksektir: 4 harfte %55, 6 harfte %50, 8 harfte %48. Bütün harfleri alırsan kelime 0 puanla hemen biter.',
    'In Word meaning, Idiom and Proverb modes you can type any word; only the right one counts. "Get a letter" shows a random letter of the word in its place; each letter takes about half of the word\'s points (more than a wrong guess costs). A letter gives away more of a short word, so it costs more there: 55% for 4 letters, 50% for 6, 48% for 8. Taking every letter ends the word at once with 0 points.',
  ],
  rulesPhrases: [
    'Bir deyimin veya atasözünün bir kelimesi gizlenir; ifadeye ve anlamına bakarak gizli kelimeyi bul (Türkçe: TDK sözlüğü). Puanlar Kelime anlamı modu ile aynıdır ve ayrı liderlik tablolarına yazılır.',
    'One word of an idiom or proverb is hidden; find it from the phrase and its meaning. Points are the same as in Word meaning mode and go to separate leaderboards.',
  ],
  meaningSingleText: ['Bir anlam, {n} tahmin hakkı.', 'One definition, {n} tries.'],
  meaningSerialText: ['5 anlam arka arkaya. Doğru sayısı ve süre puanı belirler.', '5 definitions in a row. Correct answers and time decide your score.'],
  duration: ['Süre: {m} dakika', 'Time: {m} minutes'],
  rulesTitle: ['Kurallar ve puanlama', 'Rules and scoring'],
  rules1: [
    'Her kelime için 5 tahmin hakkın var (4, 5 ve 6 harf), 7 ve 8 harfli kelimelerde 6. Tahminler TDK sözlüğünde olmalı.',
    'You have 5 tries per word (4, 5 and 6 letters), 6 for 7 and 8-letter words. Guesses must be real English words.',
  ],
  rulesRight: [' doğru yerde, ', ' right place, '],
  rulesElsewhere: [' kelimede var ama başka yerde, ', ' in the word but elsewhere, '],
  rulesAbsent: [' kelimede yok.', ' not in the word.'],
  rules3: [
    'Doğru kelime: 4 harf {e}, 5 harf {a}, 6 harf {b}, 7 harf {c}, 8 harf {d} puan; her ek tahmin %20 azaltır (7 ve 8 harfte 6. tahmin ek ceza getirmez, 5. tahminle aynı puanı verir).',
    'Correct word: 4 letters {e}, 5 letters {a}, 6 letters {b}, 7 letters {c}, 8 letters {d} points; each extra try takes off 20% (a 6th try on 7 or 8 letters costs nothing more: same points as the 5th).',
  ],
  rules4: ["Seri modda hızlı bitirmek küçük bir süre bonusu getirir: 5 kelime için süre 4 harfte 5, 5 harfte 6, 6 harfte 7, 7 harfte 8, 8 harfte 9 dakika. Ne kadar erken bitirirsen bonus o kadar büyür, ama en fazla tek bir kelimenin tam puanı kadar olur; doğru bilmek her zaman daha önemli. Kelime anlamı, Deyim ve Atasözü serilerinde süre 7 dakika.", "In series mode, finishing fast earns a small time bonus: the time for the 5 words is 5 minutes for 4 letters, 6 for 5, 7 for 6, 8 for 7 and 9 for 8 letters. The earlier you finish, the bigger it gets, but never more than one word’s full points; guessing right always matters more. In Word meaning, Idiom and Proverb series the time is 7 minutes."],
  rulesMeaning: [
    'TDK sözlüğündeki anlamı oku, kelimeyi yaz. Harf sayısı gösterilir, {n} tahmin hakkın var ve her kelimeyi yazabilirsin. Doğru cevap: 4 harf {a} … 8 harf {b} puan (2. tahminde %60, 3. tahminde %30). Puanlar ayrı bir liderlik tablosuna yazılır.',
    'Read the dictionary definition and type the word. The letter count is shown, you have {n} tries and any word is accepted. Correct answer: 4 letters {a} … 8 letters {b} points (60% on the 2nd try, 30% on the 3rd). Points go to a separate leaderboard.',
  ],
  rulesOpponent: [
    '(sadece çok oyunculu): herkes seçilen uzunlukta bir kelime yazar (TDK sözlüğünde olmalı). Sonra herkes rakiplerinin kelimelerini klasik kurallarla tahmin eder; oyuncu sayısı arttıkça tahmin edilecek kelime sayısı da artar. Rakiplerinden biri kelimeni bulamazsa sen puan kazanırsın (4 harf {e}, 5 harf {a}, 6 harf {b}, 7 harf {c}, 8 harf {d}). Tahmin süresi {m} dakika. Puanlar ayrı bir liderlik tablosuna yazılır.',
    "(multiplayer only): everyone writes a word of the chosen length (it must be a real word). Then everyone guesses their opponents' words with the classic rules; more players means more words. If an opponent can't find your word, you score ({e}/{a}/{b}/{c}/{d} for 4/5/6/7/8 letters). Guessing lasts {m} minutes. Points go to a separate leaderboard.",
  ],
  rulesLiar: [
    '(sadece çok oyunculu, en az {p} oyuncu): herkes gizli kelimeyi görür, rastgele seçilen yalancı hariç. Her tur {r} dakika sohbet, ardından {v} saniye oylama. En çok oyu alan oyundan çıkar (eşitlikte kimse çıkmaz). 6 kişiden fazla oyuncuda 2 yalancı olur ve birbirlerini bilirler. Bütün yalancılar çıkarsa ekip kazanır ve herkes 100 puan alır; yalancı sayısı kalan diğer oyunculara eşitlenirse (1’e 1 veya 2’ye 2) yalancılar kazanır ve oyuncu sayısı × 100 puanı paylaşır. Puanlar ayrı bir liderlik tablosuna yazılır.',
    '(multiplayer only, at least {p} players): everyone sees the secret word except the randomly chosen liar. Each round is {r} minutes of chat, then a {v}-second vote. The player with the most votes is out (nobody on a tie). With more than 6 players there are 2 liars, who know each other. If every liar is out, the crew wins and everyone gets 100 points; if as many liars as other players remain (1 vs 1 or 2 vs 2), the liars win and share 100 × the number of players. Points go to a separate leaderboard.',
  ],
  rulesLetters: [
    '{m} dakikada 10 harften 3-10 harfli kelimeler türet; her harf bir kelimede bir kez kullanılır ve her kelime sözlükte aranır. Puanlar: 3 harf 10, 4 → 20, 5 → 40, 6 → 70, 7 → 110, 8 → 160, 9 → 220, 10 → 290. Çok oyunculuda herkes aynı harflerle oynar ve kendi bulduğu kelimelerden puan alır.',
    'Make 3-10 letter words from 10 letters in {m} minutes; each letter once per word, and every word is checked in the dictionary. Points: 3 letters 10, 4 → 20, 5 → 40, 6 → 70, 7 → 110, 8 → 160, 9 → 220, 10 → 290. In multiplayer everyone gets the same letters and scores their own words.',
  ],
  rulesReset: ['Günlük ve haftalık liderlik tabloları İstanbul saatine göre sıfırlanır.', 'Daily and weekly leaderboards reset at midnight Istanbul time.'],

  // ── game labels ──
  labelClassic: ['{n} harf · {type}', '{n} letters · {type}'],
  labelClassicMix: ['Karışık · {type}', 'Mixed · {type}'],
  labelTypeSingle: ['Tek kelime', 'Single word'],
  labelTypeSerial: ['Seri (5 kelime)', 'Series (5 words)'],
  labelMeaningSingle: ['Kelime anlamı · Tek anlam', 'Word meaning · Single'],
  labelMeaningSerial: ['Kelime anlamı · Seri (5 anlam)', 'Word meaning · Series (5 definitions)'],
  labelOpponent: ['Rakibine sor · {n} harf', 'Ask your opponent · {n} letters'],
  labelLiar: ['Yalancıyı bul', 'Find the liar'],
  labelLetters: ['Kelime türet · 10 harf', 'Word builder · 10 letters'],

  // ── game ──
  wordN: ['Kelime {i}/{n}', 'Word {i}/{n}'],
  timeLeftShort: ['Kalan {t}', 'Left {t}'],
  pointsN: ['{n} puan', '{n} pts'],
  authorWord: ['{name} adlı rakibinin kelimesi', "{name}'s word"],
  clueLabel: ['Anlam · {n} harf', 'Definition · {n} letters'],
  youGotIt: ['Bildin!', 'You got it!'],
  plusPoints: ['+{n} puan', '+{n} points'],
  answerWas: ['Doğru kelime:', 'The word was:'],
  allLettersTaken: ['Bütün harfleri aldın. Doğru kelime:', 'You took every letter. The word was:'],
  allLettersRow: ['bütün harfler alındı · 0', 'every letter taken · 0'],
  nextWord: ['Sonraki kelime →', 'Next word →'],
  triesHint: ['{n} tahmin hakkın var · her kelimeyi yazabilirsin', '{n} tries left · any word is accepted'],
  notEnoughLetters: ['Yeterli harf yok', 'Not enough letters'],
  correctPlus: ['Doğru! +{n} puan', 'Correct! +{n} points'],
  correct: ['Doğru!', 'Correct!'],
  wrongTries: ['Yanlış! {n} tahmin hakkın kaldı.', 'Wrong! {n} tries left.'],
  congrats: ['Tebrikler!', 'Well done!'],
  gameOver: ['Oyun bitti', 'Game over'],
  lettersShuffle: ['Karıştır', 'Shuffle'],
  lettersClear: ['Temizle', 'Clear'],
  lettersSubmit: ['Gönder', 'Enter'],
  lettersFinish: ['Bitir', 'Finish'],
  lettersFinishConfirm: ['Turu şimdi bitirmek istiyor musun?', 'End the round now?'],
  lettersHint: ['En az {n} harf · her harf bir kez · Enter: gönder · Boşluk: karıştır', 'At least {n} letters · each letter once · Enter: send · Space: shuffle'],
  lettersBoard: ['Harfler', 'Letters'],
  lettersLongest: ['En uzun', 'Longest'],
  lettersCurrent: ['Yazdığın kelime', 'Your word'],
  lettersFound: ['{n} kelime · {p} puan', '{n} words · {p} points'],
  lettersFoundOne: ['{n} kelime · {p} puan', '{n} word · {p} points'],
  lettersNone: ['Henüz kelime yok. Harflere dokun ya da klavyeden yaz.', 'No words yet. Tap the letters or type.'],
  lettersPlus: ['+{p} · {w}', '+{p} · {w}'],
  lettersOver: ['Tur bitti!', 'Round over!'],
  lettersFoundN: ['{n} kelime buldun.', 'You found {n} words.'],
  lettersYourWords: ['Bulduğun kelimeler', 'Your words'],
  statPoints: ['puan', 'points'],
  statCorrect: ['doğru', 'correct'],
  statTime: ['süre', 'time'],
  timeBonus: ['Süre bonusu: +{n}', 'Time bonus: +{n}'],
  solvedOnTry: ['{n}. tahminde · +{p}', 'try {n} · +{p}'],
  notFound: ['bulunamadı', 'not found'],
  keyboard: ['Klavye', 'Keyboard'],
  enter: ['GİR', 'ENTER'],

  // ── room ──
  challenge: ['Meydan okuma {code}', 'Challenge {code}'],
  createdBy: ['oluşturan {name}', 'created by {name}'],
  roomLanguage: ['Dil: {l}', 'Language: {l}'],
  matchTitle: ['Lobi eşleşmesi {code}', 'Lobby match {code}'],
  matchSearching: ['Oyuncu aranıyor…', 'Looking for players…'],
  matchStartsIn: ['Oyun {t} sonra başlıyor', 'Game starts in {t}'],
  matchStarting: ['Oyun başlıyor…', 'Starting…'],
  matchCount: ['{n}/{max} oyuncu', '{n}/{max} players'],
  matchNeed: ['Başlamak için {n} oyuncu daha gerekli.', '{n} more player(s) needed to start.'],
  matchMore: ['Geri sayım bitene kadar başka oyuncular da katılabilir.', 'More players can join until the countdown ends.'],
  matchHint: [
    "Aynı dildeki oyuncularla eşleşirsin: önce seçtiğin moddakilerle, yoksa diğer modlarda bekleyenlerle. Harf sayısı ve tek/seri oyun başlarken rastgele belirlenir. Sayfayı açık tut; kapatırsan lobiden çıkarsın.",
    "You are matched with players of your language: your mode first, otherwise players waiting in the other modes. Word length and single/series are picked at random when the game starts. Keep this page open; if you close it you leave the lobby.",
  ],
  matchLeave: ['Lobiden ayrıl', 'Leave the lobby'],
  matchRejoin: ['Lobiye tekrar katıl', 'Rejoin the lobby'],
  matchDropped: ['Lobiden çıkarıldın (sayfa bir süre kapalı kaldı).', 'You were removed from the lobby (the page was closed for a while).'],
  matchExpired: ['Bu lobi kapandı.', 'This lobby has closed.'],
  matchAgain: ['Yeniden oyuncu ara', 'Search again'],
  wordEntryEnds: ['Kelime yazma süresi: {t}', 'Time to write your word: {t}'],
  inviteLink: ['Davet bağlantısı', 'Invite link'],
  copyLink: ['Bağlantıyı kopyala', 'Copy link'],
  copied: ['Kopyalandı ✓', 'Copied ✓'],
  share: ['Paylaş', 'Share'],
  copyPrompt: ['Bağlantıyı kopyalayın:', 'Copy the link:'],
  shareText: ['GuessLetters meydan okumama katıl!', 'Join my GuessLetters challenge!'],
  timeLeft: ['Kalan süre {t}', 'Time left {t}'],
  finished: ['Bitti', 'Finished'],
  roomIntroN: ['Herkes aynı {n} kelimeyi tahmin ediyor{extra}.', 'Everyone guesses the same {n} words{extra}.'],
  roomIntro1: ['Herkes aynı kelimeyi tahmin ediyor{extra}.', 'Everyone guesses the same word{extra}.'],
  roomIntroLetters: [
    'Herkes aynı 10 harfle {m} dakika boyunca kelime türetir ve kendi bulduğu kelimelerden puan alır.',
    'Everyone makes words from the same 10 letters for {m} minutes and scores their own words.',
  ],
  fromMeaning: [' (anlamından)', ' (from its definition)'],
  roomTimer: [' Süren katıldığında başlar; meydan okuma {t} sonra kapanır.', ' Your timer starts when you join; the challenge closes in {t}.'],
  joinAndStart: ['Katıl ve başla', 'Join and start'],
  starting: ['Başlıyor…', 'Starting…'],
  roomOver: ['Bu meydan okuma sona erdi.', 'This challenge has ended.'],
  standings: ['Sıralama', 'Standings'],
  colPlayer: ['Oyuncu', 'Player'],
  colCorrect: ['Doğru', 'Correct'],
  colWords: ['Kelime', 'Words'],
  colTime: ['Süre', 'Time'],
  colPoints: ['Puan', 'Points'],
  colGames: ['Oyun', 'Games'],
  colWins: ['Galibiyet', 'Wins'],
  playingProgress: [' · oynuyor {i}/{n}', ' · playing {i}/{n}'],
  playingNow: [' · oynuyor', ' · playing'],
  noOneYet: ['Henüz kimse katılmadı. Bağlantıyı arkadaşlarına gönder.', 'Nobody has joined yet. Send the link to your friends.'],
  standingsLater: ['Tahmin aşaması başlayınca sıralama burada görünür.', 'Standings appear here when guessing starts.'],

  // ── Rakibine sor lobby ──
  oppIntro: ['Herkes bir kelime yazacak, sonra rakiplerinin kelimelerini tahmin edecek.', "Everyone writes a word, then guesses the opponents' words."],
  oppStartedNoJoin: [
    'Oyun başladı; artık katılamazsın. Sıralamayı yandan takip edebilirsin.',
    "The game has started; you can't join now. You can follow the standings on the side.",
  ],
  waitingPlayers: ['Oyuncular bekleniyor', 'Waiting for players'],
  oppNeed2: ['Davet bağlantısını arkadaşlarına gönder. En az 2 oyuncu gerekli.', 'Send the invite link to your friends. At least 2 players are needed.'],
  startWordEntry: ['Kelime yazma aşamasını başlat', 'Start word entry'],
  waitingHost: ['Oyunu kuran kişinin başlatması bekleniyor…', 'Waiting for the host to start…'],
  writeYourWord: ['Kelimeni yaz', 'Write your word'],
  writeWordHint: [
    'Rakiplerinin tahmin edeceği {n} harfli bir kelime seç. TDK sözlüğünde olmalı. Herkes yazınca tahmin aşaması kendiliğinden başlar.',
    'Pick a {n}-letter word for your opponents to guess. It must be a real English word. Guessing starts automatically when everyone has written one.',
  ],
  yourWord: ['Senin kelimen:', 'Your word:'],
  canChange: ['Tahmin başlayana kadar değiştirebilirsin.', 'You can change it until guessing starts.'],
  change: ['Değiştir', 'Change'],
  wordSaved: ['Kelimen kaydedildi.', 'Your word is saved.'],
  submittedCount: ['{a}/{b} oyuncu kelimesini yazdı', '{a}/{b} players have written their word'],
  forceGuess: ['Beklemeden tahmin aşamasını başlat (yazmayanlar bu turda oynamaz)', 'Start guessing now (players without a word sit this one out)'],
  guessStarted: ['Tahmin aşaması başladı', 'Guessing has started'],
  noWordSitOut: [
    'Kelime göndermediğin için bu turda oynayamıyorsun. Sıralamayı yandan takip edebilirsin.',
    "You didn't send a word, so you can't play this round. You can follow the standings on the side.",
  ],
  yourWordAria: ['Kelimen', 'Your word'],

  // ── Yalancıyı bul ──
  liarIntroA: ['Oyun başlayınca herkes gizli kelimeyi görür; ', 'When the game starts everyone sees the secret word, '],
  liarIntroB: ['biri hariç', 'except one player'],
  liarIntroC: [
    '. O kişi yalancıdır ve kelimeyi bilmez. Sohbette kelimeyi ele vermeden konuşun, turun sonunda yalancı olduğunu düşündüğünüz kişiye oy verin.',
    ". That player is the liar and doesn't know the word. Talk in the chat without giving the word away, and at the end of the round vote for who you think the liar is.",
  ],
  liarMinJoined: ['En az {m} oyuncu gerekli · {n} oyuncu katıldı', 'At least {m} players needed · {n} joined'],
  startGame: ['Oyunu başlat', 'Start the game'],
  watchOnly: ['Oyun başladı; izleyebilirsin ama katılamazsın.', 'The game has started; you can watch but not join.'],
  voteHintMine: ['Yalancı olduğunu düşündüğün oyuncuya tıkla · {a}/{b} oy verildi', 'Click the player you think is the liar · {a}/{b} voted'],
  voteHint: ['Oylama sürüyor · {a}/{b} oy verildi', 'Voting · {a}/{b} voted'],
  players: ['Oyuncular', 'Players'],
  outTag: [' · çıktı', ' · out'],
  outNoChat: ["Oyundan çıktın; oyun bitene kadar sohbete yazamazsın.", "You're out; you can't chat until the game is over."],
  chat: ['Sohbet', 'Chat'],
  phaseLobby: ['Oyuncular bekleniyor', 'Waiting for players'],
  phaseRound: ['Tur {n} · Tartışma', 'Round {n} · Discussion'],
  phaseVote: ['Tur {n} · Oylama', 'Round {n} · Vote'],
  phaseOver: ['Oyun bitti', 'Game over'],
  roleOut: ['Oyundan çıktın. Oy veremezsin ama izleyebilir ve sohbete yazabilirsin.', "You're out. You can't vote, but you can watch and chat."],
  wordIs: ['Kelime:', 'Word:'],
  roleLiarTitle: ['Yalancı sensin!', 'You are the liar!'],
  roleLiarText: [
    'Kelimeyi bilmiyorsun. Diğerlerinin konuşmasından kelimeyi tahmin etmeye çalış ve belli etme.',
    "You don't know the word. Work it out from what the others say, and don't give yourself away.",
  ],
  secretWord: ['Gizli kelime', 'Secret word'],
  dontSay: ['Kelimeyi doğrudan söyleme; yalancı aranızda!', "Don't say the word directly; the liar is among you!"],
  evNoVotes: ['Kimse oy vermedi; kimse çıkmadı.', 'Nobody voted; nobody is out.'],
  evTie: ['Oylar eşit; kimse çıkmadı.', 'Tied vote; nobody is out.'],
  evOutLiar: ['{name} oyundan çıktı. Yalancı oydu!', '{name} is out. They were the liar!'],
  evOutInnocent: ['{name} oyundan çıktı. Yalancı değildi!', "{name} is out. They weren't the liar!"],
  evRound: ['Tur {n} oylaması:', 'Round {n} vote:'],
  crewWon: ['Yalancı yakalandı! Ekip kazandı.', 'The liar was caught! The crew wins.'],
  liarWon: ['Yalancı kazandı!', 'The liar wins!'],
  liarWas: ['Yalancı:', 'Liar:'],
  liarsWere: ['Yalancılar:', 'Liars:'],
  liarsWon: ['Yalancılar kazandı!', 'The liars win!'],
  crewWonTwo: ['İki yalancı da yakalandı! Ekip kazandı.', 'Both liars were caught! The crew wins.'],
  evOutLiarOneLeft: ['{name} oyundan çıktı. Yalancılardan biriydi! Bir yalancı daha var.', '{name} is out. They were one of the liars! One liar is still in.'],
  rolePartner: [' Diğer yalancı: {name}. Birbirinizi ele vermeyin!', ' The other liar is {name}. Cover for each other!'],
  liarTwoRule: ['6 kişiden fazla oyuncu olursa 2 yalancı olur.', 'With more than 6 players there are 2 liars.'],
  liarTwoNow: ['Bu oyunda 2 yalancı var.', 'This game has 2 liars.'],
  secretWordWas: ['Gizli kelime:', 'Secret word:'],
  yourPoints: ['Kazandığın puan:', 'Your points:'],
  noMessages: ['Henüz mesaj yok.', 'No messages yet.'],
  writeMessage: ['Mesaj yaz…', 'Write a message…'],
  messageAria: ['Mesaj', 'Message'],
  joinToChat: ['Sohbete yazmak için oyuna katıl.', 'Join the game to chat.'],

  // ── leaderboard ──
  boardClassic: ['Klasik', 'Classic'],
  boardMeaning: ['Kelime anlamı', 'Word meaning'],
  boardOpponent: ['Rakibine sor', 'Ask your opponent'],
  boardLiar: ['Yalancıyı bul', 'Find the liar'],
  boardLetters: ['Kelime türet', 'Word builder'],
  daily: ['Günlük', 'Daily'],
  weekly: ['Haftalık', 'Weekly'],
  alltime: ['Tüm zamanlar', 'All time'],
  allLengths: ['Tüm uzunluklar', 'All lengths'],
  allTypes: ['Tüm türler', 'All types'],
  lbDescDaily: ['Bugün bitirilen oyunların toplam puanı.', 'Total points from games finished today.'],
  lbDescWeekly: ['Bu hafta (Pazartesi’den beri) bitirilen oyunların toplam puanı.', 'Total points from games finished this week (since Monday).'],
  lbDescAll: ['Şimdiye kadar bitirilen tüm oyunların toplam puanı.', 'Total points from every game finished so far.'],
  lbClassicNote: ['Uzun kelimeler daha çok puan getirir.', 'Longer words earn more points.'],
  lbModeNote: ['Bu moddaki puanlar yalnızca bu tabloda sayılır.', 'Points in this mode only count on this board.'],
  lbLangNote: ['{l} oyunları', '{l} games'],
  lbEmpty: ['Henüz puan yok. İlk sen ol!', 'No points yet. Be the first!'],
  backToGame: ['← Oyuna dön', '← Back to the game'],
  ariaLength: ['Kelime uzunluğu', 'Word length'],
  ariaType: ['Oyun türü', 'Game type'],

  // ── account ──
  deleteNeedLogin: [
    'Hesabınızı ve tüm verilerinizi silmek için önce giriş yapın. Ardından bu sayfadan hesabınızı kalıcı olarak silebilirsiniz.',
    'To delete your account and all your data, log in first. Then you can delete your account permanently on this page.',
  ],
  usernameLabel: ['Kullanıcı adı:', 'Username:'],
  emailLabel: ['E-posta:', 'Email:'],
  deleteTitle: ['Hesabı sil', 'Delete account'],
  deleteText: [
    'E-posta adresiniz, kullanıcı adınız, şifreniz, tüm oyunlarınız, tahminleriniz ve puanlarınız kalıcı olarak silinir. Liderlik tablolarından da kaldırılırsınız. Bu işlem geri alınamaz.',
    'Your email address, username, password, all your games, guesses and points are permanently deleted. You are also removed from the leaderboards. This cannot be undone.',
  ],
  yourPassword: ['Şifreniz', 'Your password'],
  deleteConfirm: ['Hesabımın ve verilerimin kalıcı olarak silineceğini anlıyorum.', 'I understand my account and data will be permanently deleted.'],
  deleting: ['Siliniyor…', 'Deleting…'],
  deleteButton: ['Hesabımı kalıcı olarak sil', 'Delete my account permanently'],
  deleted: ['Hesabınız ve tüm oyun verileriniz silindi.', 'Your account and all your game data have been deleted.'],

  // ── report & block (Google Play: user-generated content) ──
  reportPlayerTitle: ['Bildir veya engelle', 'Report or block'],
  reportMessage: ['Bildirilen mesaj', 'Reported message'],
  reportReason: ['Neden bildiriyorsun?', 'Why are you reporting?'],
  reason_offensive: ['Küfür veya hakaret', 'Offensive language'],
  reason_harassment: ['Taciz veya zorbalık', 'Harassment or bullying'],
  reason_spam: ['Spam veya reklam', 'Spam or advertising'],
  reason_username: ['Uygunsuz kullanıcı adı', 'Inappropriate username'],
  reason_cheating: ['Hile veya oyunu bozma', 'Cheating or ruining the game'],
  reason_other: ['Diğer', 'Other'],
  reportNote: ['Açıklama (isteğe bağlı)', 'Details (optional)'],
  reportSend: ['Bildir', 'Report'],
  reportSent: ['Teşekkürler, bildirimin alındı. En kısa sürede inceleyeceğiz.', 'Thanks, your report was received. We will review it as soon as possible.'],
  blockPlayer: ['{name} adlı oyuncuyu engelle', 'Block {name}'],
  blockDone: [
    '{name} engellendi: mesajlarını görmeyeceksin ve lobide onunla eşleşmeyeceksin. Engeli Hesap sayfasından kaldırabilirsin.',
    "{name} is blocked: you won't see their messages or be matched with them in lobbies. You can unblock them on the Account page.",
  ],
  close: ['Kapat', 'Close'],
  chatRules: [
    'Saygılı ol. Rahatsız edici bir mesajı bildirmek veya birini engellemek için adına dokun.',
    "Be respectful. Tap a player's name to report a message or block them.",
  ],
  blockedTitle: ['Engellenen oyuncular', 'Blocked players'],
  blockedNone: ['Kimseyi engellemedin.', "You haven't blocked anyone."],
  unblock: ['Engeli kaldır', 'Unblock'],
  rulesLink: ['Topluluk kuralları', 'Community rules'],
  registerAgree: ['Kayıt olarak topluluk kurallarını ve gizlilik politikasını kabul etmiş olursun.', 'By signing up you accept the community rules and the privacy policy.'],

  // ── "How to play" tutorials (lib/tutorials.js) ──
  howToPlay: ['Nasıl oynanır?', 'How to play'],
  tutNext: ['İleri', 'Next'],
  tutPrev: ['Geri', 'Back'],
  tutDone: ['Anladım, başla!', 'Got it, let’s play!'],
  tutAllModes: ['Tüm modlar', 'All modes'],
  labelClassicMixShort: ['Karışık', 'Mixed'],
  tutDemoGuess: ['KİTAP', 'PLANT'],
  tutDemoWord: ['KALEM', 'RIVER'],
  tutDemoLetters: ['KALEMLERİM', 'TRAMPOLINE'],
  tutClassic1T: ['Gizli kelimeyi bul', 'Find the secret word'],
  tutClassic1: [
    '4–8 harfli bir kelime seç. Kelimeyi 5 denemede bul (7 ve 8 harfte 6). Her tahmin sözlükte olan gerçek bir kelime olmalı.',
    'Pick a length of 4–8 letters and find the word in 5 tries (6 for 7 and 8 letters). Every guess must be a real word.',
  ],
  tutClassic2T: ['Kartların rengi', 'The colour of the cards'],
  tutClassic2: [
    'Her tahminden sonra kartlar döner: yeşil harf doğru yerde, sarı harf kelimede var ama başka yerde, gri harf kelimede yok.',
    'After every guess the cards turn over: teal is the right letter in the right place, ochre is in the word but elsewhere, grey is not in the word.',
  ],
  tutClassic3T: ['Puanlar', 'Points'],
  tutClassic3: [
    'Ne kadar az denemede ve ne kadar uzun kelimede bulursan o kadar çok puan. Seride 5 kelime arka arkaya gelir ve hızlı bitirmek süre bonusu kazandırır.',
    'The fewer tries and the longer the word, the more points. A series is 5 words in a row, and finishing fast earns a time bonus.',
  ],
  tutMix1T: ['Her kelime farklı uzunlukta', 'Every word a different length'],
  tutMix1: [
    'Karışık modda her kelimenin uzunluğu 4 ile 8 harf arasında rastgele seçilir. Deneme sayısı ve puan o kelimenin uzunluğuna göredir.',
    'In Mixed mode every word gets a random length of 4 to 8 letters. Tries and points follow that word’s length.',
  ],
  tutMeaning1T: ['Anlamdan kelimeyi bul', 'Find the word from its meaning'],
  tutMeaning1: [
    'Sözlükteki anlamı oku ve kelimeyi yaz. Harf sayısı gösterilir; 3 tahmin hakkın var ve istediğin kelimeyi yazabilirsin.',
    'Read the dictionary meaning and type the word. You see how many letters it has; you get 3 tries and can type any word.',
  ],
  tutMeaningLabel: ['Anlam · 5 harf', 'Meaning · 5 letters'],
  tutMeaningClue: ['Yazı yazmaya veya çizim yapmaya yarayan araç', 'A long flowing body of water'],
  tutMeaningAnswer: ['KALEM', 'RIVER'],
  tutMeaning2T: ['Takıldın mı? Harf al', 'Stuck? Take a letter'],
  tutMeaning2: [
    '“Harf al” kelimeden rastgele bir harfi yerinde gösterir ama puanın yaklaşık yarıya iner. Bütün harfleri alırsan kelime 0 puanla biter.',
    '“Get a letter” shows one letter in its place, but roughly halves your points. Taking every letter ends the word with 0 points.',
  ],
  tutMeaning3T: ['İlk tahmin en değerlisi', 'The first try is worth the most'],
  tutMeaning3: [
    'İlk tahminde tam puan, ikincide %60, üçüncüde %30 alırsın. Harf almadan tahmin etmek her zaman daha çok kazandırır.',
    'Full points on the first try, 60% on the second, 30% on the third. Guessing without letters always pays more.',
  ],
  tutIdiom1T: ['Deyimin eksik kelimesi', 'The missing word of an idiom'],
  tutIdiom1: [
    'Bir deyimin bir kelimesi gizlenir. Deyime ve anlamına bakarak eksik kelimeyi bul.',
    'One word of an idiom is hidden. Use the idiom and its meaning to find the missing word.',
  ],
  tutIdiomPhrase: ['___ vermek', 'Spill the ___'],
  tutIdiomMeaning: ['Dikkatle dinlemek', 'Reveal a secret'],
  tutIdiomAnswer: ['KULAK', 'BEANS'],
  tutProverb1T: ['Atasözünü tamamla', 'Complete the proverb'],
  tutProverb1: [
    'Bir atasözünün bir kelimesi gizlenir. Atasözüne ve açıklamasına bakarak gizli kelimeyi bul.',
    'One word of a proverb is hidden. Use the proverb and its explanation to find the hidden word.',
  ],
  tutProverbPhrase: ['Damlaya damlaya ___ olur', 'Every cloud has a silver ___'],
  tutProverbMeaning: ['Azar azar birikenler zamanla büyük bir miktar olur', 'There is something good in every bad situation'],
  tutProverbAnswer: ['GÖL', 'LINING'],
  tutOpponent1T: ['Rakiplerine bir kelime yaz', 'Write a word for your opponents'],
  tutOpponent1: [
    'Herkes seçilen uzunlukta gerçek bir kelime yazar. Herkes yazınca tahmin aşaması başlar.',
    'Everyone writes a real word of the chosen length. Guessing starts once everyone has written one.',
  ],
  tutOpponent2T: ['Onların kelimelerini bul', 'Guess their words'],
  tutOpponent2: [
    'Rakiplerinin kelimelerini klasik kurallarla tahmin edersin: renkler, deneme sayısı ve puanlar aynıdır.',
    'You guess your opponents’ words with the classic rules: same colours, tries and points.',
  ],
  tutOpponent3T: ['Zor kelime seç', 'Pick a hard word'],
  tutOpponent3: [
    'Rakiplerinden biri senin kelimeni bulamazsa sen puan kazanırsın. Kısa kelimeler daha zor bulunur ve daha çok kazandırır.',
    'Whenever an opponent fails to find your word, you score. Short words are harder to find and earn more.',
  ],
  tutLiar1T: ['Biri kelimeyi bilmiyor', 'Someone doesn’t know the word'],
  tutLiar1: [
    'Herkes gizli kelimeyi görür, yalancı hariç. 6 kişiden fazla oyuncu varsa 2 yalancı olur ve birbirlerini bilirler.',
    'Everyone sees the secret word except the liar. With more than 6 players there are 2 liars, who know each other.',
  ],
  tutLiar2T: ['Konuş ve oyla', 'Talk, then vote'],
  tutLiar2: [
    'Her tur sohbette kelimeyi ele vermeden ipuçları verin, sonra yalancı olduğunu düşündüğünüz kişiye oy verin. En çok oyu alan oyundan çıkar.',
    'Each round, give hints in the chat without saying the word, then vote for who you think the liar is. The player with the most votes is out.',
  ],
  tutLiar3T: ['Kim kazanır?', 'Who wins?'],
  tutLiar3: [
    'Bütün yalancılar çıkarsa ekip kazanır. Yalancıların sayısı kalan diğer oyunculara eşitlenirse (1’e 1 veya 2’ye 2) yalancılar kazanır.',
    'If every liar is voted out, the crew wins. If as many liars as other players remain (1 vs 1 or 2 vs 2), the liars win.',
  ],
  tutChatA: ['Evde mutlaka bir tane var.', 'Everyone has one at home.'],
  tutChatB: ['Ben de dün kullandım…', 'I used one yesterday…'],
  tutLetters1T: ['10 harften kelime türet', 'Make words from 10 letters'],
  tutLetters1: [
    '3 dakikada 10 harfle 3–10 harfli kelimeler yaz. Her harfi bir kelimede bir kez kullanabilirsin; mutlaka 10 harfli bir kelime vardır.',
    'In 3 minutes, make words of 3–10 letters from the 10 letters. Each letter once per word; there is always a 10-letter word.',
  ],
  tutLetters2T: ['Uzun kelime, çok puan', 'Longer words, more points'],
  tutLetters2: [
    '3 harf 10 puan, 5 harf 40, 8 harf 160, 10 harf 290 puan. Harflere dokun veya klavyeyle yaz; karıştır düğmesi harflerin yerini değiştirir.',
    '3 letters 10 points, 5 letters 40, 8 letters 160, 10 letters 290. Tap the letters or type; Shuffle moves them around.',
  ],

  // ── Daily reminder (Android app, made on the phone itself) ──
  pushDailyTitle: ['Bugünün kelimeleri seni bekliyor', 'Today’s words are waiting'],
  pushDailyBody: [
    "Bir tur oynayıp günlük tabloda yerini al!",
    "Play a round and get your name on the daily board!",
  ],
  notifTitle: ['Günlük hatırlatma', 'Daily reminder'],
  notifText: [
    "Telefonun her gün 12:00 ve 18:00’de (kendi saat diliminde) sana hatırlatsın; o saatten hemen önce oynadıysan hatırlatma atlanır. Hatırlatmalar tamamen telefonunda oluşturulur: hiçbir sunucuya veya servise bir şey gönderilmez.",
    "Your phone reminds you every day at 12:00 and 18:00 (in its own time zone); a reminder is skipped if you've just played. The reminders are made entirely on your phone: nothing is sent to any server or service.",
  ],
  notifEnable: ['Hatırlatmayı aç', 'Turn on the reminder'],
  notifLater: ['Şimdi değil', 'Not now'],
  lbWho: [
    "Kimler",
    "Who",
  ],
  lbEveryone: [
    "Herkes",
    "Everyone",
  ],
  lbFriends: [
    "Arkadaşlar",
    "Friends",
  ],
  lbFriendsEmpty: [
    "Bu tabloda henüz sen ya da arkadaşların yok.",
    "Neither you nor your friends are on this board yet.",
  ],
  achievements: ["Başarımlar", "Achievements"],
  achUnlocked: ["Başarım açıldı!", "Achievement unlocked!"],
  achMany: ["{n} yeni başarım!", "{n} new achievements!"],
  achIntro: ["Oynadıkça başarım kazanırsın: bildiğin kelimeler, kusursuz seriler, online maçlarda birincilikler, tek oyunluk rekorlar, üst üste oynadığın günler… Her yolda Usta olabilirsin: Acemi → Çırak → Kalfa → Usta; en uzun yollarda Üstat → Bilge → Efsane → Ölümsüz.", "Earn achievements as you play: words guessed, flawless series, online wins, single-game records, days in a row… Every path leads to Master: Novice → Apprentice → Journeyman → Master; the longest go on to Grandmaster → Sage → Legend → Immortal."],
  achNext: ["Sıradaki: {name}", "Next: {name}"],
  achAllDone: ["Hepsi tamam!", "All done!"],
  achGeneral: ["Genel", "General"],
  achNeedLogin: ["Başarımlarını görmek için giriş yap.", "Log in to see your achievements."],
  achCount: ["{done} / {total} başarım", "{done} / {total} achievements"],
  achWinsNote: ["Online maçta birincilik, maçtaki herkes bitirdiğinde sayılır (bu güncellemeden itibaren). Eşitlikte birinci yok sayılır.", "An online win counts once everyone in the match has finished (from this update on). A tie for first counts for nobody."],
  themeTitle: [
    "Görünüm",
    "Appearance",
  ],
  themeAuto: [
    "Otomatik",
    "Automatic",
  ],
  themeLight: [
    "Açık",
    "Light",
  ],
  themeDark: [
    "Koyu",
    "Dark",
  ],
  themeNote: [
    "Otomatik: telefonunun ya da bilgisayarının ayarını izler.",
    "Automatic follows your phone's or computer's setting.",
  ],
  friendSearch: [
    "Arkadaş ara",
    "Search friends",
  ],
  friendSearchNone: [
    "Bu adla bir arkadaşın yok.",
    "No friend with that name.",
  ],
  adPrivacy: [
    "Reklam gizlilik ayarları",
    "Ad privacy settings",
  ],
  looksTitle: ["Kozmetikler", "Cosmetics"],
  looksIntro: ["Oyunun görünümünü ve sesini kendine göre ayarla. Seçimlerin bu cihazda saklanır.", "Make the game look and sound your way. Your choices are saved on this device."],
  look_tiles: ["Kart teması", "Card theme"],
  look_palette: ["Renkler", "Colours"],
  look_anim: ["Kart dönüşü", "Card reveal"],
  look_fx: ["Kutlama", "Celebration"],
  look_sound: ["Klavye sesi", "Keyboard sound"],
  look_tilesNote: ["Tahtadaki harf kartları ve klavye tuşları", "Letter cards on the board and the keyboard keys"],
  look_paletteNote: ["Doğru yer, başka yer ve yok renkleri", "Colours for right place, wrong place and not in the word"],
  look_animNote: ["Tahmin edince kartların açılma şekli", "How the cards turn over after a guess"],
  look_fxNote: ["Kelimeyi bulduğunda ekranda", "On screen when you find the word"],
  look_soundNote: ["Ekran klavyesine dokununca", "When you tap the on-screen keyboard"],
  lookUnlocked: ["Tüm kozmetikler açık. Desteğin için teşekkürler!", "All cosmetics are unlocked. Thank you for your support!"],
  lookLockedTitle: ["{n} kozmetiğin hepsini aç", "Unlock all {n} cosmetics"],
  lookLockedText: ["Reklamları kaldır'ı bir kez satın al: tam ekran reklamlar kalkar ve 🔒 işaretli her şey açılır. Kilitli olanlara dokunup önce deneyebilirsin.", "Buy Remove ads once: full-screen ads disappear and everything marked 🔒 unlocks. Tap a locked one to try it first."],
  lookWebFree: ["Web sitesinde tüm kozmetikler ücretsiz. İstediğini seç!", "On the website all cosmetics are free. Pick any you like!"],
  lookTrying: ["Deniyorsun: {name}. Satın alınca kalıcı olur.", "Trying: {name}. Buy to keep it."],
  lookUndo: ["Geri al", "Undo"],
  lookPreview: ["Önizleme", "Preview"],
  lookAccountText: ["Kart temaları, renkler, kutlamalar ve klavye sesleri", "Card themes, colours, celebrations and keyboard sounds"],
  removeAdsDone: [
    "Reklamlar kaldırıldı, tüm kozmetikler açık ✓ Teşekkürler!",
    "Ads removed and all cosmetics unlocked ✓ Thank you!",
  ],
  removeAdsBuyPrice: [
    "Reklamları kaldır · {p}",
    "Remove ads · {p}",
  ],
  removeAdsBuy: [
    "Reklamları kaldır",
    "Remove ads",
  ],
  removeAdsText: [
    "Oyun aralarındaki tam ekran reklamlar bir daha gösterilmez ve {n} kozmetiğin (kart temaları, renkler, kutlamalar, klavye sesleri) hepsi açılır. Tek seferlik ödeme; Google Play hesabına bağlıdır. Tek oyunculu oyunlarda harf al, baş harf ve ek tahmin reklamsız gelir (kelimenin puanı yine azalır).",
    "Full-screen ads between games are never shown again, and all {n} cosmetics (card themes, colours, celebrations, keyboard sounds) unlock. One-time payment, linked to your Google Play account. In games alone, letters, the first letter and extra guesses come without ads (they still cost the word some points).",
  ],
  removeAdsTitle: [
    "Reklamları kaldır",
    "Remove ads",
  ],
  adNoReward: [
    "Ödül verilemedi. Reklamı sonuna kadar izlediysen biraz sonra tekrar dene.",
    "The reward couldn’t be given. If you watched the whole ad, try again in a moment.",
  ],
  adGuessGiven: [
    "+1 tahmin hakkı kazandın!",
    "You got +1 guess!",
  ],
  adHintGiven: [
    "Harf açıldı!",
    "Letter revealed!",
  ],
  adChecking: [
    "Ödülün hazırlanıyor…",
    "Getting your reward…",
  ],
  adUnavailable: [
    "Şu anda reklam yok, biraz sonra tekrar dene.",
    "No ad available right now, try again in a moment.",
  ],
  adWatch: ["Reklam", "Ad"],
  adFirstShort: ["Baş harf", "1st letter"],
  adGuessShort: ["+1 tahmin", "+1 guess"],
  adFirst: ["Reklam izle → baş harf", "Watch an ad → first letter"],
  adFirstGiven: ["Baş harf açıldı!", "First letter revealed!"],
  adFirstTitle: ["Kısa bir reklam izle, kelimenin ilk harfi açılsın (kelimenin puanı azalır).", "Watch a short ad to reveal the first letter (the word is worth fewer points)."],
  adHintOnly: ["Reklam izle → harf al", "Watch an ad → letter"],
  adGuess: [
    "Reklam izle → +1 tahmin",
    "Watch an ad → +1 guess",
  ],
  adHintTitle: ["Kısa bir reklam izle, bir harf al (kelimenin puanı azalır).", "Watch a short ad to get a letter (the word is worth fewer points)."],
  adHintShort: [
    "Ücretsiz harf",
    "Free letter",
  ],
  feedbackReport: [
    "Bildir",
    "Report",
  ],
  inviteMore: [
    "+{n} bildirim daha",
    "+{n} more",
  ],
  inviteLater: [
    "Şimdi değil",
    "Not now",
  ],
  friendRequestTitle: [
    "Arkadaşlık isteği",
    "Friend request",
  ],
  rematchTitle: [
    "Rövanş!",
    "Rematch!",
  ],
  inviteTitle: [
    "Oyun daveti",
    "Game invite",
  ],
  seoModesTitle: [
    "Oyun modları",
    "Game modes",
  ],
  seoOtherLangs: [
    "Başka dillerde",
    "In other languages",
  ],
  seoOtherModes: [
    "Diğer oyun modları",
    "Other game modes",
  ],
  seoPoint4: [
    "Her mod ve dil için ayrı liderlik tabloları.",
    "Separate leaderboards for every mode and language.",
  ],
  seoPoint3: [
    "Tek başına, arkadaşlarınla ya da \"Oyuncu bul\" ile başka oyuncularla.",
    "Alone, with friends, or against other players with “Find players”.",
  ],
  seoPoint2: [
    "6 dil: Türkçe, İngilizce, Almanca, Fransızca, İspanyolca, İtalyanca.",
    "6 languages: Turkish, English, German, French, Spanish, Italian.",
  ],
  seoPoint1: [
    "Ücretsiz: tarayıcıda ya da Android uygulamasında oyna.",
    "Free: play in your browser or in the Android app.",
  ],
  seoWhy: [
    "GuessLetters",
    "About GuessLetters",
  ],
  seoHowTo: [
    "Nasıl oynanır?",
    "How to play",
  ],
  seoPlayNow: [
    "Hemen oyna",
    "Play now",
  ],
  seoClassic: [
    "Kelime tahmin",
    "Word guessing",
  ],
  seoH1: [
    "{mode} oyunu: ücretsiz ve online",
    "{mode} – free online word game",
  ],
  fb_other: [
    "Diğer",
    "Other",
  ],
  fb_word: [
    "Bir kelime ya da anlam",
    "A word or a meaning",
  ],
  fb_idea: [
    "Öneri",
    "Idea",
  ],
  fb_bug: [
    "Hata / bir şey çalışmıyor",
    "Bug / something doesn’t work",
  ],
  fb_offensive: [
    "Uygunsuz / kırıcı",
    "Inappropriate / offensive",
  ],
  fb_wrong_meaning: [
    "Anlam yanlış ya da anlaşılmıyor",
    "The meaning is wrong or unclear",
  ],
  fb_wrong_word: [
    "Gerçek bir kelime değil / yanlış",
    "Not a real word / wrong",
  ],
  feedbackWordIntro: [
    "Ne yanlış? Kelimeyi ve anlamını düzeltmek için kontrol edeceğiz.",
    "What’s wrong? We’ll check the word and its meaning.",
  ],
  feedbackWordTitle: [
    "Bu kelimede sorun mu var?",
    "Something wrong with this word?",
  ],
  feedbackThanks: [
    "Teşekkürler! Geri bildirimin bize ulaştı.",
    "Thanks! We got your feedback.",
  ],
  feedbackSend: [
    "Gönder",
    "Send",
  ],
  feedbackNote: [
    "Not (isteğe bağlı)",
    "Note (optional)",
  ],
  feedbackMessage: [
    "Mesajın",
    "Your message",
  ],
  feedbackKind: [
    "Konu",
    "Topic",
  ],
  feedbackLogin: [
    "Geri bildirim göndermek için giriş yap.",
    "Log in to send feedback.",
  ],
  feedbackIntro: [
    "Bir hata mı buldun, bir önerin mi var? Yaz, okuyup değerlendiriyoruz. Bir kelime ya da anlam hatalıysa, oyun sonundaki listede kelimenin yanındaki ⚑ işaretine de dokunabilirsin.",
    "Found a bug or have an idea? Tell us, we read everything. If a word or a meaning is wrong, you can also tap ⚑ next to it in the list at the end of a game.",
  ],
  feedbackTitle: [
    "Geri bildirim",
    "Feedback",
  ],
  feedbackLink: [
    "Geri bildirim",
    "Feedback",
  ],
  wcRounds: [
    "tur",
    "rounds",
  ],
  shareSaved: [
    "Resim indirildi.",
    "Image downloaded.",
  ],
  shareResultText: [
    "GuessLetters · {mode}: {n} puan! Sen de dene: {url}",
    "GuessLetters · {mode}: {n} points! Try it: {url}",
  ],
  shareResult: [
    "Sonucu paylaş",
    "Share result",
  ],
  rematchJoin: [
    "Rövanşa katıl",
    "Join the rematch",
  ],
  rematchReady: [
    "Rövanş odası açıldı!",
    "A rematch room is open!",
  ],
  rematchText: [
    "Aynı modda bir tur daha? Rövanşı başlat, diğer oyunculara davet gider.",
    "Another round in the same mode? Start a rematch and the other players get an invite.",
  ],
  rematch: [
    "Rövanş",
    "Rematch",
  ],
  inviteNoFriends: [
    "Henüz arkadaşın yok.",
    "You have no friends yet.",
  ],
  inviteSentShort: [
    "Davet edildi ✓",
    "Invited ✓",
  ],
  inviteSent: [
    "{name} davet edildi.",
    "{name} has been invited.",
  ],
  inviteFriends: [
    "Arkadaşlarını davet et",
    "Invite friends",
  ],
  inviteChooseGame: [
    "{name} için bir oyun seç: oda açılınca davet gönderilecek.",
    "Pick a game for {name}: they’ll be invited when the room opens.",
  ],
  inviteJoin: [
    "Katıl",
    "Join",
  ],
  rematchToast: [
    "{name} rövanş istiyor ({mode}).",
    "{name} wants a rematch ({mode}).",
  ],
  inviteToast: [
    "{name} seni bir {mode} oyununa davet ediyor.",
    "{name} invites you to a {mode} game.",
  ],
  friendRequestSee: [
    "İsteği gör",
    "View request",
  ],
  friendRequestToast: [
    "{name} sana arkadaşlık isteği gönderdi.",
    "{name} sent you a friend request.",
  ],
  friendAddButton: [
    "Arkadaş ekle",
    "Add friend",
  ],
  friendCancel: [
    "Geri al",
    "Cancel",
  ],
  friendSent: [
    "Gönderdiğin istekler",
    "Requests you sent",
  ],
  friendRemoveSure: [
    "Emin misin? Çıkar",
    "Sure? Remove",
  ],
  friendRemove: [
    "Çıkar",
    "Remove",
  ],
  friendInvite: [
    "Davet et",
    "Invite",
  ],
  friendOffline: [
    "çevrimdışı",
    "offline",
  ],
  friendOnline: [
    "çevrimiçi",
    "online",
  ],
  friendsEmpty: [
    "Henüz arkadaşın yok. Yukarıdan ekleyebilirsin.",
    "No friends yet. Add someone above.",
  ],
  friendsMine: [
    "Arkadaşların",
    "Your friends",
  ],
  friendDecline: [
    "Reddet",
    "Decline",
  ],
  friendAccept: [
    "Kabul et",
    "Accept",
  ],
  friendRequests: [
    "Arkadaşlık istekleri",
    "Friend requests",
  ],
  friendAccepted: [
    "{name} ile artık arkadaşsınız.",
    "You and {name} are now friends.",
  ],
  friendRequestSent: [
    "{name} oyuncusuna arkadaşlık isteği gönderildi.",
    "Friend request sent to {name}.",
  ],
  friendAddHint: [
    "Kullanıcı adını yaz ya da oyunda bir oyuncunun adına dokun. Kabul ettiğinde arkadaş olursunuz.",
    "Type their username, or tap a player’s name in a game. You become friends once they accept.",
  ],
  friendAdd: [
    "İstek gönder",
    "Send request",
  ],
  friendAddLabel: [
    "Arkadaş ekle",
    "Add a friend",
  ],
  friendsLogin: [
    "Arkadaşlarını görmek için giriş yap.",
    "Log in to see your friends.",
  ],
  friendsLink: [
    "Arkadaşlar →",
    "Friends →",
  ],
  friends: [
    "Arkadaşlar",
    "Friends",
  ],
  matchFoundText: [
    "Oyun başladı, hemen katıl.",
    "The game has started, join now.",
  ],
  matchFoundTitle: [
    "Eşleşme bulundu!",
    "Match found!",
  ],
  matchStopText: [
    "Aramaya devam etmek için uygulamaya dön.",
    "Come back to the app to keep searching.",
  ],
  matchStopTitle: [
    "Eşleşme araması durdu",
    "Match search stopped",
  ],
  matchWaitText: [
    "Lobideki yerin yaklaşık 3 dakika korunuyor. Oyun başlayınca haber vereceğiz.",
    "Your place in the lobby is kept for about 3 minutes. We’ll let you know when the game starts.",
  ],
  matchWaitTitle: [
    "Oyuncu aranıyor…",
    "Searching for players…",
  ],
  opponentSerialText: [
    "Herkes bir kelime yazar; her oyuncu tüm rakiplerinin kelimelerini arka arkaya tahmin eder.",
    "Everyone writes a word; each player guesses all opponents’ words in a row.",
  ],
  opponentSingleText: [
    "Herkes bir kelime yazar; her oyuncu bir rakibinin kelimesini tahmin eder.",
    "Everyone writes a word; each player guesses one opponent’s word.",
  ],
  classicText: [
    "4-8 harfli gizli kelimeyi bul. Harf sayısı rastgele seçilir; tek kelime ya da seri sen seçersin.",
    "Find the hidden 4-8 letter word. The length is picked at random; you choose single word or series.",
  ],
  triesShort: [
    "{n} tahmin hakkı",
    "{n} tries left",
  ],
  hintCost: [
    "−%{p}",
    "−{p}%",
  ],
  hintLabel: [
    "Harf al",
    "Get a letter",
  ],
  matchPatience: [
    "Eşleşme genellikle 1 dakikadan uzun sürer, sabrınız için teşekkür ederiz.",
    "Matching usually takes more than a minute. Thank you for your patience.",
  ],
  tOtDraw: [
    "Uzatma berabere bitti.",
    "Overtime ended in a draw.",
  ],
  tOtLost: [
    "Uzatmada elendin.",
    "You were knocked out in overtime.",
  ],
  tOtWon: [
    "Uzatmayı kazandın! +{p} puan",
    "You won the overtime! +{p} points",
  ],
  tOtPassedShort: [
    "Turu geçtin",
    "Round passed",
  ],
  tOtPassed: [
    "Turu geçtin: {w}",
    "Round passed: {w}",
  ],
  tOtPlayers: [
    "Uzatmada {n} oyuncu",
    "{n} players in overtime",
  ],
  tWaiting: [
    "Sonuçlar bekleniyor…",
    "Waiting for the results…",
  ],
  tOvertimeText: [
    "Puanlar eşit! {s} saniyelik turlarda kurala uyan bir kelime bul. Bulamayan elenir; {n} turda eşitlik bozulmazsa en çok puanı olan kazanır.",
    "Points are tied! In {s}-second rounds, find a word that follows the rule. Miss and you are out; if it’s still tied after {n} rounds, the most points wins.",
  ],
  tOvertimeTitle: [
    "Uzatma!",
    "Overtime!",
  ],
  tOvertime: [
    "Uzatma {i}",
    "Overtime {i}",
  ],
  tRulePair: [
    "Yan yana iki aynı harf (LL, SS…)",
    "A double letter (LL, SS…)",
  ],
  tRuleMax: [
    "En fazla {n} harf",
    "At most {n} letters",
  ],
  tRuleMin: [
    "En az {n} harf",
    "At least {n} letters",
  ],
  tutDemoWordcalc: [
    "KİTAPLIK",
    "PAINTERS",
  ],
  tutWordcalc3: [
    "Hedefi tam tutturmak 10 puan; uzaklaştıkça puan azalır. Odada da herkes kendi kelimesinin uzunluğu ve hedefe yakınlığı kadar puan alır.",
    "Hitting the target exactly is 10 points; fewer the further off. In a room too, everyone scores for their own word's length and how close they got.",
  ],
  tutWordcalc3T: [
    "Puanlar",
    "Points",
  ],
  tutWordcalc2: [
    "6 sayı ve bir hedef gelir. Bir sayıya, bir işleme, sonra başka bir sayıya dokun: sonuç yeni bir sayı olur ve hemen seçili gelir; devam etmek için sadece işlemi ve sıradaki sayıyı seç. Kullanılan sayılar grileşir. Hazır olunca \"İşlemi bitir\".",
    "You get 6 numbers and a target. Tap a number, an operation, then another number: the result becomes a new number and is picked right away, so to go on just choose the operation and the next number. Used numbers grey out. When ready, press \"Finish\".",
  ],
  tutWordcalc2T: [
    "Bir işlem",
    "One sum",
  ],
  tutWordcalc1: [
    "8 harf ve bir joker gelir; jokerin harfini sen seçersin. 60 saniyede en uzun kelimeyi bul: harf sayısı kadar puan.",
    "You get 8 letters and a joker whose letter you choose. In 60 seconds make the longest word: it scores its number of letters.",
  ],
  tutWordcalc1T: [
    "Bir kelime",
    "One word",
  ],
  tutTornado2: [
    "Bir turda kelimeyi tersten yazman istenir (KEDİ → İDEK). Zor kurallar daha çok puan getirir. Bir kelime oyunda yalnızca bir kez sayılır.",
    "One round asks you to type words backwards (CAT → TAC). Harder rules score more. A word counts only once per game.",
  ],
  tutTornado2T: [
    "Tersten yaz!",
    "Type it backwards!",
  ],
  tutTornado1: [
    "Her turda bir kural var: her zaman bir harf sayısı (4-10) ve yanında bir ya da iki şart: \"5 harfli · Ş olsun\", \"6 harfli · K ile başlasın · A olmasın\"… Kurala uyan kelimeleri hızlıca yaz.",
    "Each round has a rule: always a word length (4-10) plus one or two conditions: \"5 letters · contains S\", \"6 letters · starts with K · no A\"… Type words that follow it, fast.",
  ],
  tutTornado1T: [
    "Kural her 20 saniyede değişir",
    "The rule changes every 20 seconds",
  ],
  tutGridDemo: [
    "KALEM",
    "APPLE",
  ],
  tutGrid2: [
    "3-10 harfli, sözlükte olan her kelime sayılır; uzun kelimeler çok daha fazla puan getirir. Süre bitince gizli kelimelerin hepsi gösterilir.",
    "Any dictionary word of 3-10 letters counts; long words score much more. When time is up, all the hidden words are shown.",
  ],
  tutGrid2T: [
    "3 dakika",
    "3 minutes",
  ],
  tutGrid1: [
    "Kelimeler tabloya yatay, dikey ya da çapraz gizlenmiştir. Gördüğün kelimeyi yaz (ya da harflerine dokun) ve Gir'e bas. Tersten okunan kelimeler de sayılır.",
    "Words are hidden across, down or diagonally. Type a word you see (or tap its letters) and press Enter. Words read backwards count too.",
  ],
  tutGrid1T: [
    "Tabloda kelime avla",
    "Hunt words in the grid",
  ],
  rulesWordcalc: [
    "Tek: 1 tur, seri: 3 tur. Kelime ({s} sn): 8 harf + seçtiğin joker ile en uzun kelime, harf sayısı kadar puan. İşlem ({s} sn): 6 sayıyı + − × ÷ ile birleştirerek hedefe ulaş; her sayı bir kez, her adımın sonucu 0'dan büyük tam sayı. Tam isabet 10 puan, uzaklaştıkça azalır. Odada da her oyuncu kendi kelimesinin uzunluğu ve hedefe yakınlığı kadar puan alır.",
    "Single: 1 round, series: 3. Word ({s} s): the longest word from 8 letters + your joker scores its letters. Numbers ({s} s): combine the 6 numbers with + − × ÷ to reach the target; each number once, every step a whole number above 0. Spot on 10 points, fewer the further off. In a room too, every player scores for their own word's length and how close they got.",
  ],
  rulesTornado: [
    "{n} tur × {s} saniye; her turun kuralına uyan sözlükteki kelimeleri yaz (her kelime oyunda bir kez). Her kuralda bir harf sayısı (4-10) ve en fazla iki şart daha vardır; kurallar her oyunda rastgele seçilir. Puan: harf sayısına göre, iki şartlı turlarda ×2, tersten yazmada ×2. Oyuncu bul maçlarında en yüksek puan eşitse eşit olanlar 20 saniyelik uzatma turları oynar: kurala uyan kelimeyi bulamayan elenir; 8 turda eşitlik bozulmazsa en çok puanı olan kazanır. Uzatmayı kazanan +10 puan alır.",
    "{n} rounds × {s} seconds; type dictionary words that follow each round’s rule (each word once per game). Every rule has a word length (4-10) and up to two more conditions; rules are picked at random every game. Points by length, ×2 with two conditions, ×2 typed backwards. In Find players matches, players tied on top play 20-second overtime rounds: miss the rule and you are out; if it’s still tied after 8 rounds, the most points wins. The overtime winner gets +10 points.",
  ],
  rulesGrid: [
    "Tablodaki yatay, dikey ya da çapraz (tersten de) okunabilen sözlükteki kelimeleri yaz; 3-10 harf, her kelime bir kez. {m} dakika; puanlar Kelime türet ile aynı.",
    "Type dictionary words you can read in a straight line in the grid (across, down, diagonal, also backwards); 3-10 letters, each word once. {m} minutes; points as in Word builder.",
  ],
  wcDistance: [
    "fark {d}",
    "off by {d}",
  ],
  wcRoomScoring: [
    "Odada da herkes kendi kelimesinin uzunluğu ve hedefe yakınlığı kadar puan alır.",
    "In a room too, everyone scores for their own word's length and how close they got.",
  ],
  wcExactCount: [
    "Tam isabet",
    "Spot on",
  ],
  wcOver: [
    "Oyun bitti!",
    "Game over!",
  ],
  wcClose: [
    "{r} (fark {d}): +{p} puan",
    "{r} (off by {d}): +{p} points",
  ],
  wcExact: [
    "Tam isabet! +{p} puan",
    "Spot on! +{p} points",
  ],
  wcNeedStep: [
    "Önce en az bir işlem yap.",
    "Do at least one step first.",
  ],
  wcBadStep: [
    "Sonuç 0'dan büyük bir tam sayı olmalı.",
    "The result must be a whole number above 0.",
  ],
  wcFinish: [
    "İşlemi bitir",
    "Finish",
  ],
  wcUndo: [
    "Geri al",
    "Undo",
  ],
  wcNow: [
    "Sonuç {r} · fark {d}",
    "Result {r} · off by {d}",
  ],
  wcCalcGoal: [
    "Bir sayı, bir işlem, bir sayı seç",
    "Pick a number, an operation, a number",
  ],
  wcTarget: [
    "Hedef",
    "Target",
  ],
  wcPass: [
    "Bu aşamayı geç",
    "Skip this stage",
  ],
  wcWordOk: [
    "{w}: +{p} puan",
    "{w}: +{p} points",
  ],
  wcJokerPick: [
    "Joker için bir harf seç",
    "Choose a letter for the joker",
  ],
  wcJokerChange: [
    "Joker harfini değiştir",
    "Change the joker letter",
  ],
  wcJoker: [
    "Joker",
    "Joker",
  ],
  wcWordHint: [
    "Harflere dokun ya da yaz",
    "Tap the letters or type",
  ],
  wcWordGoal: [
    "Harflerle (her biri bir kez) en uzun kelimeyi bul; joker harfi sen seçersin. En fazla {n} harf.",
    "Make the longest word with the letters (each once); you choose the joker letter. Up to {n} letters.",
  ],
  wcCalcStage: [
    "İşlem",
    "Numbers",
  ],
  wcWordStage: [
    "Kelime",
    "Word",
  ],
  tNone: [
    "kelime yok",
    "no words",
  ],
  tOver: [
    "Kasırga bitti!",
    "The tornado is over!",
  ],
  tTypeBackwards: [
    "Kelimeyi tersten yaz",
    "Type the word backwards",
  ],
  tTypeWord: [
    "Kurala uyan bir kelime yaz",
    "Type a word that follows the rule",
  ],
  tThisRound: [
    "bu turda {n}",
    "{n} this round",
  ],
  tRound: [
    "Tur {i}/{n}",
    "Round {i}/{n}",
  ],
  tRuleRevHint: [
    "KEDİ için İDEK yaz",
    "For CAT type TAC",
  ],
  tRuleRev: [
    "Bir kelimeyi tersten yaz",
    "Type a word backwards",
  ],
  tRuleTwo: [
    "En az iki \"{l}\"",
    "At least two \"{l}\"",
  ],
  tRuleEnd: [
    "\"{l}\" ile bitsin",
    "Ends with \"{l}\"",
  ],
  tRuleStart: [
    "\"{l}\" ile başlasın",
    "Starts with \"{l}\"",
  ],
  tRuleLen: [
    "{n} harfli",
    "{n} letters",
  ],
  tRuleNot: [
    "\"{l}\" harfi olmasın",
    "No \"{l}\"",
  ],
  tRuleHas: [
    "\"{l}\" harfi olsun",
    "Contains \"{l}\"",
  ],
  gridHidden: [
    "Tabloya gizlenen kelimeler",
    "Words hidden in the grid",
  ],
  gridOver: [
    "Süre doldu!",
    "Time’s up!",
  ],
  gridHint: [
    "Tabloda gördüğün kelimeyi yaz (en az {n} harf)",
    "Type a word you see in the grid (at least {n} letters)",
  ],
  roomIntroWordcalc: [
    "Herkes aynı harf ve sayılarla oynar ({n} tur). En uzun kelime ve hedefe en yakın sonuç puanı alır. ",
    "Everyone gets the same letters and numbers ({n} rounds). The longest word and the closest result score. ",
  ],
  roomIntroTornado: [
    "Herkes aynı kurallarla oynar; kural her 20 saniyede değişir. ",
    "Everyone plays the same rules; the rule changes every 20 seconds. ",
  ],
  roomIntroGrid: [
    "Herkes aynı harf tablosunda kelime arar; süre 3 dakika. ",
    "Everyone hunts words in the same letter grid; 3 minutes. ",
  ],
  labelWordcalcSerial: [
    "Bir kelime bir işlem · Seri",
    "One word, one sum · Series",
  ],
  labelWordcalcSingle: [
    "Bir kelime bir işlem · Tek",
    "One word, one sum · Single",
  ],
  wordcalcSerialText: [
    "3 kelime + 3 işlem, toplam puan.",
    "3 words + 3 sums, points added up.",
  ],
  wordcalcSingleText: [
    "1 kelime + 1 işlem.",
    "1 word + 1 sum.",
  ],
  wordcalcText: [
    "8 harf ve bir joker ile en uzun kelimeyi bul, sonra 6 sayıyla hedef sayıya ulaş. Her aşama {s} saniye. Ayrı liderlik tablosu.",
    "Make the longest word from 8 letters and a joker, then reach the target number with 6 numbers. {s} seconds per stage. Separate leaderboard.",
  ],
  wordcalcTitle: [
    "Bir kelime bir işlem",
    "One word, one sum",
  ],
  tornadoText: [
    "Her {s} saniyede kural değişir: 5 harfli ve A olsun, 6 harfli ve K ile başlasın, tersten yaz… {n} tur, hemen uyum sağla! Ayrı liderlik tablosu.",
    "The rule changes every {s} seconds: 5 letters with an A, 6 letters starting with K, type it backwards… {n} rounds, adapt instantly! Separate leaderboard.",
  ],
  tornadoTitle: [
    "Kelime Kasırgası",
    "Word Tornado",
  ],
  gridText: [
    "10×10 harf tablosunda gizli kelimeleri bul: yatay, dikey ya da çapraz. {m} dakika; uzun kelimeler daha çok puan. Ayrı liderlik tablosu.",
    "Find words hidden in a 10×10 letter grid: across, down or diagonal. {m} minutes; longer words score more. Separate leaderboard.",
  ],
  gridTitle: [
    "Kelime Avı",
    "Word Hunt",
  ],
  matchClassicText: [
    "4-8 harfli gizli kelimeyi bul. Harf sayısı ve tek/seri oyun başlarken rastgele seçilir.",
    "Find the hidden 4-8 letter word. The length and single/series are picked at random when the game starts.",
  ],
  classicTitle: [
    "Klasik",
    "Classic",
  ],
  stepGame: [
    "Oyun",
    "Game",
  ],
  notifTimes: [
    "Saatler: {times}",
    "Times: {times}",
  ],
  matchAnyMode: [
    "Seçtiğin modda bekleyen olmazsa aynı dildeki diğer modlarda (Klasik, Yalancıyı bul, Kelime anlamı, Deyim…) bekleyen oyuncularla da eşleşebilirsin.",
    "If nobody waits in your mode, you can also be matched with players waiting in any other mode of your language (Classic, Find the liar, Word meaning, Idioms…).",
  ],
  passwordChanged: [
    "Şifren değiştirildi.",
    "Your password has been changed.",
  ],
  passwordMismatch: [
    "Yeni şifreler aynı değil.",
    "The new passwords don’t match.",
  ],
  cancel: [
    "İptal",
    "Cancel",
  ],
  savePassword: [
    "Şifreyi kaydet",
    "Save password",
  ],
  newPasswordRepeat: [
    "Yeni şifre (tekrar)",
    "New password (again)",
  ],
  newPassword: [
    "Yeni şifre",
    "New password",
  ],
  currentPassword: [
    "Mevcut şifre",
    "Current password",
  ],
  changePassword: [
    "Şifreyi değiştir",
    "Change password",
  ],
  registerWelcome: [
    "Hoş geldin, {name}. Oyuna yönlendiriliyorsun…",
    "Welcome, {name}. Taking you to the game…",
  ],
  registerDone: [
    "Hesabın oluşturuldu!",
    "Your account has been created!",
  ],
  backButton: [
    "Geri",
    "Back",
  ],
  notifAskTitle: ['Bildirimlere izin verilsin mi?', 'Allow notifications?'],
  notifAskText: [
    "Her gün saat 12:00 ve 18:00’de (telefonunun saatiyle) kısa bir hatırlatma gönderelim.",
    "We’ll send you a short reminder every day at 12:00 and 18:00 (your phone’s time).",
  ],
  notifAskNote: [
    "Hatırlatmalar telefonunda oluşturulur, hiçbir sunucuya bir şey gönderilmez. İstediğin zaman Hesap sayfasından kapatabilirsin.",
    "The reminders are made on your phone and nothing is sent to any server. You can turn them off any time on the Account page.",
  ],
  notifAllow: ['İzin ver', 'Allow'],
  notifDenied: ['Bu uygulama için bildirimler telefonunun ayarlarında kapalı. Hatırlatma için oradan izin ver.', 'Notifications for the game are blocked in your phone’s settings. Allow them there for the reminder.'],
  notifOpenSettings: ['Telefon ayarlarını aç', 'Open phone settings'],
  notifDaily: ['Her gün hatırlat', 'Remind me every day'],
  notifOnlyApp: ['Günlük hatırlatma Android uygulamasında çalışır.', 'The daily reminder works in the Android app.'],
  passwordShow: ["Şifreyi göster", "Show password"],
  passwordHide: ["Şifreyi gizle", "Hide password"],
  orWord: ["veya", "or"],
  googleContinue: ["Google ile devam et", "Continue with Google"],
  googlePickName: ["Kullanıcı adını seç", "Choose your username"],
  googlePickNameText: ["Google hesabınla ilk kez giriyorsun. Sıralamalarda ve odalarda görünecek adını seç.", "You're signing in with Google for the first time. Choose the name shown in leaderboards and rooms."],
  setPassword: ["Şifre belirle", "Set a password"],
  setPasswordText: ["Hesabın Google ile açıldı. İstersen e-posta ve şifreyle de girebilmek için bir şifre belirle.", "Your account was made with Google. Set a password if you also want to log in with email and password."],
  rateTitle: ["Oyunu beğendin mi?", "Enjoying the game?"],
  rateText: ["Google Play’de birkaç yıldız ve kısa bir yorum, oyunun daha çok kişiye ulaşmasına çok yardımcı olur.", "A few stars and a short review on Google Play help the game reach more players."],
  rateNow: ["Puan ver", "Rate it"],
  rateNever: ["Bir daha sorma", "Don't ask again"],
  getAppTitle: ["Android uygulamasını indir", "Get the Android app"],
  getAppText: ["Daha büyük klavye, günlük hatırlatma ve tam ekran oyun için GuessLetters’ı Google Play’den ücretsiz indir.", "Get GuessLetters free on Google Play for a bigger keyboard, daily reminders and full-screen play."],
  getAppButton: ["Google Play’den indir", "Get it on Google Play"],
  inviteAppTitle: ["Bu odayı uygulamada aç", "Open this room in the app"],
  inviteAppText: ["Arkadaşının odası GuessLetters uygulamasında açılır. Uygulaman yoksa Google Play’den ücretsiz indirebilirsin.", "Your friend's room opens in the GuessLetters app. No app yet? Get it free on Google Play."],
  inviteAppButton: ["Uygulamada aç", "Open in the app"],
  getAppLater: ["Web’de devam et", "Keep playing on the web"],
};

export function t(lang, key, vars = {}) {
  const entry = STRINGS[key];
  if (!entry) return key;
  const text = lang === 'tr' ? entry[0] : MORE[lang]?.strings?.[key] ?? entry[1];
  return text.replace(/\{(\w+)\}/g, (m, name) => (vars[name] !== undefined ? String(vars[name]) : m));
}

/** Every key with its Turkish and English text (the translation files are checked against it). */
export function allStrings() {
  return STRINGS;
}

/** "the German words" etc.: the language of a game's words, named in the interface language. */
export function wordLangName(uiLang, wordLang) {
  const key = { tr: 'wordLangTr', en: 'wordLangEn', de: 'wordLangDe', fr: 'wordLangFr', es: 'wordLangEs', it: 'wordLangIt' }[wordLang];
  return t(uiLang, key ?? 'wordLangTr');
}

export function hasKey(key) {
  return key in STRINGS;
}

const MODE_NAME_KEYS = {
  classic: 'boardClassic',
  meaning: 'boardMeaning',
  idiom: 'boardIdiom',
  proverb: 'boardProverb',
  opponent: 'boardOpponent',
  liar: 'boardLiar',
  letters: 'boardLetters',
  grid: 'gridTitle',
  tornado: 'tornadoTitle',
  wordcalc: 'wordcalcTitle',
};

/** A mode's short name ("Kelime anlamı", "Word Tornado"…). */
export function modeNameFor(lang, mode) {
  return MODE_NAME_KEYS[mode] ? t(lang, MODE_NAME_KEYS[mode]) : String(mode ?? '');
}

/** Game/room label, e.g. "6 harf · Seri (5 kelime)" / "6 letters · Series (5 words)". */
export function gameLabelFor(lang, { mode, length, type }) {
  if (mode === 'meaning') return t(lang, type === 'serial' ? 'labelMeaningSerial' : 'labelMeaningSingle');
  if (mode === 'idiom') return t(lang, type === 'serial' ? 'labelIdiomSerial' : 'labelIdiomSingle');
  if (mode === 'proverb') return t(lang, type === 'serial' ? 'labelProverbSerial' : 'labelProverbSingle');
  if (mode === 'opponent') {
    const label = t(lang, 'labelOpponent', { n: length });
    return type === 'single' ? `${label} · ${t(lang, 'labelTypeSingle')}` : label;
  }
  if (mode === 'liar') return t(lang, 'labelLiar');
  if (mode === 'letters') return t(lang, 'labelLetters');
  if (mode === 'grid') return t(lang, 'gridTitle');
  if (mode === 'tornado') return t(lang, 'tornadoTitle');
  if (mode === 'wordcalc') return t(lang, type === 'serial' ? 'labelWordcalcSerial' : 'labelWordcalcSingle');
  return t(lang, length ? 'labelClassic' : 'labelClassicMix', {
    n: length,
    type: t(lang, type === 'serial' ? 'labelTypeSerial' : 'labelTypeSingle'),
  });
}

// ── Server messages ─────────────────────────────────────────────────
// Server code throws Turkish messages; for English players they are translated here.
const SERVER_EN = [
  [/^Reklam ödülü sadece tek oyunculu oyunlarda var\.$/, "Ad rewards are only for single-player games."],
  [/^Bu kelime için ek tahmin zaten alındı\.$/, "You already got an extra guess for this word."],
  [/^İlk harf zaten açık\.$/, "The first letter is already revealed."],
  [/^Kullanıcı adı yaz\.$/, "Enter a username."],
  [/^Bu kullanıcı adıyla bir oyuncu bulunamadı\.$/, "No player found with that username."],
  [/^Kendini arkadaş olarak ekleyemezsin\.$/, "You can't add yourself as a friend."],
  [/^Bu oyuncuyu arkadaş olarak ekleyemezsin\.$/, "You can't add this player as a friend."],
  [/^Zaten arkadaşsınız\.$/, "You're already friends."],
  [/^Arkadaşlık isteği zaten gönderildi\.$/, "Friend request already sent."],
  [/^En fazla (\d+) arkadaşın olabilir\.$/, "You can have at most $1 friends."],
  [/^Çok fazla bekleyen isteğin var; önce yanıtlanmalarını bekle\.$/, "You have too many pending requests; wait for them to be answered."],
  [/^Bu oyuncudan bekleyen bir istek yok\.$/, "There's no pending request from this player."],
  [/^Sadece arkadaşlarını davet edebilirsin\.$/, "You can only invite your friends."],
  [/^Çok fazla davet gönderdin; biraz bekle\.$/, "You've sent too many invites; wait a little."],
  [/^Rövanş sadece arkadaşlarınla oynanan odalarda var\.$/, "Rematches are only for games with friends."],
  [/^Rövanş oyun bitince başlar\.$/, "A rematch can start once the game is over."],
  [/^Lütfen kısaca ne olduğunu yaz\.$/, "Please describe briefly what happened."],
  [/^Çok fazla geri bildirim gönderdin; biraz sonra tekrar dene\.$/, "You've sent a lot of feedback; try again a little later."],
  [/^En az bir işlem yapın\.$/, "Do at least one step."],
  [/^Geçersiz işlem\.$/, "Invalid calculation."],
  [/^Bu kelimeyi zaten kullandınız\.$/, "You already used that word."],
  [/^Bu kelime bu turun kuralına uymuyor\.$/, "That word doesn't follow this round's rule."],
  [/^Bu kelime tabloda yok\.$/, "That word isn't in the grid."],
  [/^Yeni şifre eskisiyle aynı olamaz\.$/, "The new password must be different from the old one."],
  [/^Deyim ve atasözü listesi yüklenmemiş\..*$/, 'The idiom and proverb lists are not loaded. Run "npm run words:build" and "npm run db:setup".'],
  [/^Deyim bulunamadı\.$/, 'Idiom not found.'],
  [/^Bu modda harf alınamaz\.$/, 'Letters cannot be bought in this mode.'],
  [/^Bütün harfler açıldı\.$/, 'All letters are already shown.'],
  [/^Bu kelime bitti\.$/, 'This word is finished.'],
  [/^Boş mesaj gönderilemez\.$/, 'Empty messages cannot be sent.'],
  [/^Bu oda dolu \(en fazla (\d+) oyuncu\)\.$/, 'This room is full (at most $1 players).'],
  [/^Oyun başladı; artık ayrılamazsın\.$/, 'The game has started; you can no longer leave the lobby.'],
  [/^Lobi eşleşmeleri erkenden bitirilemez\.$/, "Lobby matches can't be ended early."],
  [/^Bu meydan okumada başlatma adımı yok\.$/, 'This challenge has no start step.'],
  [/^Bu meydan okumada kelime gönderilmez\.$/, 'Words are not submitted in this challenge.'],
  [/^Bu meydan okumada oylama yok\.$/, 'There is no voting in this challenge.'],
  [/^Bu meydan okumada sohbet yok\.$/, 'There is no chat in this challenge.'],
  [/^Bu mod sadece çok oyunculu oynanır\.$/, 'This mode is multiplayer only.'],
  [/^Bu oyuncuya oy veremezsin\.$/, "You can't vote for this player."],
  [/^Geçerli bir e-posta adresi girin\.$/, 'Enter a valid email address.'],
  [/^Geçersiz istek\.$/, 'Invalid request.'],
  [/^Geçersiz oyun türü\.$/, 'Invalid game type.'],
  [/^Kelime uzunluğu 4, 5, 6, 7 veya 8 olmalı\.$/, 'Word length must be 4, 5, 6, 7 or 8.'],
  [/^Kendine oy veremezsin\.$/, "You can't vote for yourself."],
  [/^Kullanıcı adı 3-20 karakter olmalı.*$/, 'Username must be 3–20 characters (letters, digits, _ . -).'],
  [/^Sadece Türkçe harfler kullanın\.$/, 'Use Turkish letters only.'],
  [/^Sadece İngilizce harfler kullanın\.$/, 'Use English letters only (A–Z).'],
  [/^Sadece bu dilin harflerini kullanın\.$/, 'Use only letters of this language.'],
  [/^Şifre 8-72 karakter olmalı\.$/, 'Password must be 8–72 characters.'],
  [/^Kelime (\d+) harfli olmalı\.$/, 'The word must have $1 letters.'],
  [/^E-posta veya şifre hatalı\.$/, 'Wrong email or password.'],
  [/^Bu oyunda değilsin\.$/, "You're not in this game."],
  [/^Oyundan çıktın; oy veremezsin\.$/, "You're out; you can't vote."],
  [/^Oyundan çıktın; oyun bitene kadar sohbete yazamazsın\.$/, "You're out; you can't chat until the game is over."],
  [/^Sadece oluşturan kişi başlatabilir\.$/, 'Only the host can start.'],
  [/^Sadece oluşturan kişi bitirebilir\.$/, 'Only the host can end it.'],
  [/^Sohbete yazmak için oyuna katıl\.$/, 'Join the game to chat.'],
  [/^Şifre hatalı\.$/, 'Wrong password.'],
  [/^Hesap bulunamadı\.$/, 'Account not found.'],
  [/^Meydan okuma bulunamadı\.$/, 'Challenge not found.'],
  [/^Oyun bulunamadı\.$/, 'Game not found.'],
  [/^Başlamak için en az (\d+) oyuncu gerekli\.$/, 'At least $1 players are needed to start.'],
  [/^Bu e-posta adresi veya kullanıcı adı zaten kayıtlı\.$/, 'This email address or username is already registered.'],
  [/^Bu e-posta adresi zaten kayıtlı\. Lütfen giriş yapın\.$/, 'This email address is already registered. Please log in.'],
  [/^Bu kullanıcı adı alınmış, başka bir tane deneyin\.$/, 'This username is taken, try another one.'],
  [/^Bu kullanıcı adı kullanılamaz\. Lütfen başka bir ad seçin\.$/, 'This username is not allowed. Please choose another one.'],
  [/^Bu hesapla kayıt olunamaz\.$/, 'You can’t sign up with this account.'],
  [/^Bu kelime kullanılamaz, başka bir kelime seç\.$/, 'This word is not allowed, choose another one.'],
  [/^Bu meydan okuma sona erdi\.$/, 'This challenge has ended.'],
  [/^Bu oyun bitti\.$/, 'This game is over.'],
  [/^İngilizce anlamlar şu anda yüklenemedi, lütfen tekrar deneyin\.$/, "English definitions couldn't be loaded right now, please try again."],
  [/^En az (\d+) harfli bir kelime yazın\.$/, 'Write a word of at least $1 letters.'],
  [/^En fazla (\d+) harf kullanabilirsiniz\.$/, 'You can use at most $1 letters.'],
  [/^Bu kelime verilen harflerle yazılamaz\.$/, "That word can't be made from these letters."],
  [/^Bu kelimeyi zaten buldunuz\.$/, 'You already found that word.'],
  [/^Süre doldu\.$/, "Time's up."],
  [/^Kelime gönderme aşaması bitti\.$/, 'The word entry phase is over.'],
  [/^Oyun başladı; artık katılamazsın\.$/, "The game has started; you can't join now."],
  [/^Oyun sahibi henüz başlatmadı\.$/, "The host hasn't started yet."],
  [/^Oyun zaten başladı\.$/, 'The game has already started.'],
  [/^Süre doldu, meydan okuma bitti\.$/, "Time's up, the challenge is over."],
  [/^Tahmin aşaması için en az 2 kelime gerekli\.$/, 'At least 2 words are needed to start guessing.'],
  [/^Tahmin hakkınız kalmadı\.$/, 'No tries left.'],
  [/^Şu anda oylama yok\.$/, 'There is no vote right now.'],
  [/^"(.+)" sözlükte bulunamadı\. Lütfen geçerli bir kelime girin\.$/, '"$1" is not in the dictionary. Please enter a valid word.'],
  [/^"(.+)" sözlükte bulunamadı\.$/, '"$1" is not in the dictionary.'],
  [/^Kelime listesi yüklenmemiş\..*$/, 'The word list is not loaded. Run "npm run words:build" and "npm run db:setup".'],
  [/^Kelime listesi yüklenmemiş\.$/, 'The word list is not loaded.'],
  [/^Meydan okuma oluşturulamadı, tekrar deneyin\.$/, 'Could not create the challenge, try again.'],
  [/^Oynamak için giriş yapmalısınız\.$/, 'You need to log in to play.'],
  [/^Sunucu hatası\. Lütfen tekrar deneyin\.$/, 'Server error. Please try again.'],
  [/^Oyuncu bulunamadı\.$/, 'Player not found.'],
  [/^Mesaj bulunamadı\.$/, 'Message not found.'],
  [/^Kendini bildiremezsin\.$/, "You can't report yourself."],
  [/^Kendini engelleyemezsin\.$/, "You can't block yourself."],
  [/^Bugün çok fazla bildirim gönderdin, lütfen yarın tekrar dene\.$/, "You've sent too many reports today, please try again tomorrow."],
  [/^Bu hesap topluluk kurallarına aykırı davranış nedeniyle kapatıldı\.$/, 'This account was closed for breaking the community rules.'],
  [/^Bu sayfa sadece yöneticiler içindir\.$/, 'This page is for admins only.'],
  [/^Bildirim bulunamadı\.$/, 'Report not found.'],
  [/^Google ile giriş şu anda kullanılamıyor\.$/, "Google sign-in is not available right now."],
  [/^Google girişi doğrulanamadı, tekrar deneyin\.$/, "Google sign-in couldn't be verified, please try again."],
  [/^Bu hesap Google ile açıldı\. "Google ile devam et" ile giriş yap\.$/, "This account was made with Google. Log in with \"Continue with Google\"."],
];

/** Server errors are written in Turkish; this gives them in the player's language. */
export function translateServerMessage(message, lang) {
  if (lang === 'tr' || !lang) return message;
  for (const [re, en] of SERVER_EN) {
    if (re.test(message)) return message.replace(re, MORE[lang]?.server?.[en] ?? en);
  }
  return message;
}

/** The English texts of the server messages (the translation files are keyed by them). */
export function serverMessagesEn() {
  return SERVER_EN.map(([, en]) => en);
}
