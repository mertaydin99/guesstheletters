# GuessLetters on Google Play: the Android app

## How it works

- **The app is a small Android shell around your website.**
  - The code is in the `android/` folder.
  - The app opens your site, e.g. `https://your-domain.com`, full-screen (your VPS, see DEPLOY.md).
  - Accounts, scores, leaderboards, multiplayer, all six languages, lobby matchmaking and the online count are the
    same as on the website.
  - Every website update reaches the app immediately. You only build a new app version to change the app itself
    (name, icon, Android code, `site_url`).
- **Testing against your computer:** the debug build (Run ▶ in Android Studio) opens the game running on your
  computer (`http://10.0.2.2:3000` in the emulator). The release build for Google Play always opens your domain.
- **Ads (app only, from 1.5.0):** a full-screen ad every 3rd game, optional rewarded ads (a free letter or one
  more guess), and a one-time "Reklamları kaldır" purchase. The website has no ads. See *Ads and "Reklamları kaldır"* below.

**Costs:**

| What | Cost |
|---|---|
| Google Play developer account | $25, one-time |
| VPS (see DEPLOY.md) | from about €5/month |
| Domain | about €10/year |
| Android Studio | Free |

## Checklist

1. [ ] Website running on your domain with this version (DEPLOY.md)
2. [ ] Android Studio installed, `android` folder opens, app runs on your phone
3. [ ] Google Play Console account
4. [ ] Signed release bundle (`.aab`) built, **keystore backed up**
5. [ ] Internal test release uploaded
6. [ ] Store listing, App content, Data safety done
7. [ ] Closed test: 12+ testers for 14 days
8. [ ] Production release

---

## 1. The website

Set up the server with **DEPLOY.md** and check that `https://your-domain.com` works. You can already build and test
the app before that, against the game running on your computer (step 3).

## 2. Install Android Studio and open the project

1. Download **Android Studio** (latest version) from https://developer.android.com/studio and install it with the default options.
2. **File → Open…** → choose the `android` folder inside the project (not the whole project).
3. Wait for the first **Gradle sync** (bottom bar). It downloads what the app needs and can take 5–10 minutes the first time.
   - If Android Studio offers to **upgrade the Android Gradle Plugin**, accept it.
   - If it shows a red error, copy the message and send it to me.
4. Change two settings:
   - **`android/app/build.gradle.kts` → `applicationId`:** your app's permanent id on Google Play, e.g. `com.mertaydin.kelime` (lower case, no spaces). It can **never** change after the first upload.
   - **`android/app/src/main/res/values/config.xml` → `site_url`:** your domain, e.g. `https://guessletters.com` (https, no `/` at the end). This is what the Google Play app opens.
   - **`android/app/src/debug/res/values/config.xml` → `site_url`:** what the test build opens:
     `http://10.0.2.2:3000` (the game on your computer, from the emulator; start it with Docker or `npm run dev`),
     `http://YOUR-PC-IP:3000` (from a real phone on the same Wi-Fi), or your domain.

If you installed an earlier version with ads: in Android Studio, **Build → Clean Project**, then run again.

## 3. Try it on your phone

1. On your Android phone: **Settings → About phone → tap "Build number" 7 times**. This turns on Developer options.
2. **Settings → Developer options → USB debugging: on**.
3. Connect the phone with a USB cable, and allow debugging when the phone asks.
4. In Android Studio, pick your phone at the top and press **Run ▶**.
5. Check these in the app:
   - [ ] The game opens full-screen and you can log in.
   - [ ] The splash screen (the logo as letter cards) while the game loads.
   - [ ] The paper-and-cards look, the "TR ▾" language menu with 6 languages and "Oyuncu bul" in the menu.
   - [ ] The first game of each mode opens its "how to play" slides; "?" opens them again.
   - [ ] Hesap → Günlük hatırlatma: turn it on (Android asks for notification permission once), set the time a few
         minutes ahead, close the app and wait: the reminder appears. It only comes on days the game wasn't opened,
         so for this test turn it on and set the time before opening the game that day, or test the next day.
   - [ ] Finishing a game goes straight to the result, with no ad.
   - [ ] In a multiplayer room, **Paylaş** opens Android's share sheet (WhatsApp …).
   - [ ] The phone's back button goes back a page, and closes the app on the menu.

(No phone? **Device Manager → Create device** makes an emulator.)

## 4. Google Play Console account

1. Sign up at **https://play.google.com/console**.
   - It costs $25, one-time.
   - Choose **Personal** (or Organization if you have a company).
   - Identity verification can take a few days.
2. Click **Create app** and fill in:
   - **App name:** GuessLetters
   - **Default language:** Turkish
   - **App or game:** Game
   - **Free or paid:** Free
   - Accept the declarations.

No payments profile is needed, because the app sells nothing.

## 5. Build the release file (.aab)

1. In `android/app/build.gradle.kts`, check `versionCode` and `versionName`.
   If you already uploaded a version to Google Play, raise `versionCode` (2, 3 …).
2. Android Studio: **Build → Generate Signed App Bundle or APK → Android App Bundle → Next**.
3. **Key store path → Create new…** (or choose your existing `.jks` if you made one before).
   - Save it **outside** the project folder, e.g. `Documents/kelime-upload.jks`.
   - Choose passwords; the alias can be `upload`.
   - Fill in your name and city.
4. Choose **release → Create**. The file appears in `android/app/release/app-release.aab`.
5. **Back up the `.jks` file and its passwords** (USB stick + cloud). Every future update must be signed with it.
   (With Play App Signing, a lost upload key can be reset through Google support, but that takes days.)

## 6. Internal test

1. Play Console → **Test and release → Testing → Internal testing → Create new release**.
   - Accept **Play App Signing**.
   - Upload `app-release.aab`.
   - Release name: `1.0.0`.
   - **Save → Review → Start rollout**.
2. **Testers** tab: create a list with your own Gmail address. Open the **opt-in link** on your phone and install the app from Google Play.
   (Uninstall the Android Studio version first; they are signed differently.)
3. Run the checks from step 3 again in this version.

## 7. Store listing and App content

**Grow users → Store presence → Main store listing:**

- **App icon:** 512×512 → `public/icons/icon-512.png`.
- **Feature graphic:** 1024×500 PNG (the name on a dark background is fine).
- **Phone screenshots:** at least 2 (menu, a game, a Deyim puzzle, result, leaderboard, a multiplayer room).
- **Category:** Word · **Contact email:** yours · **Website:** `https://your-domain.com`
- **Short description:**
  - (TR) 6 dilde kelime oyunu: tahmin et, türet, deyim bul, arkadaşlarınla yarış!
  - (EN) Word game in 6 languages: guess, build words, solve idioms and race your friends!
- **Full description (TR):**
  > GuessLetters ile her gün yeni kelimeler bul! 4-8 harfli gizli kelimeyi tahmin et ya da Karışık modda her
  > kelimede farklı bir uzunlukla oyna. Kelime anlamı, Deyim ve Atasözü modlarında anlamdan yola çıkarak gizli
  > kelimeyi bul, gerekirse harf al. Kelime türet modunda 10 harften 3 dakikada kelimeler türet. Arkadaşlarını davet
  > et ya da lobide çevrimiçi oyuncularla eşleş: Rakibine sor ve Yalancıyı bul modlarıyla birlikte oyna. Her mod için
  > günlük, haftalık ve tüm zamanlar liderlik tabloları; Türkçe, İngilizce, Almanca, Fransızca, İspanyolca ve İtalyanca. Ücretsiz.
- **Full description (EN):**
  > Find new words every day! Guess the secret 4 to 8-letter word, or play Mixed mode with a different length every
  > word. In Word meaning, Idiom and Proverb modes find the hidden word from its meaning, and buy a letter when you're
  > stuck. Build words from 10 letters in 3 minutes in Word builder. Invite friends or get matched with online
  > players, and play Ask your opponent and Find the liar together. Daily, weekly and all-time leaderboards for every
  > mode, in Turkish, English, German, French, Spanish and Italian. Free to play.

**Policy and programs → App content:**

- **Privacy policy:** `https://your-domain.com/gizlilik`.
- **Ads:** **Yes, my app contains ads** (from version 1.5.0).
- **App access:** "All or some functionality is restricted", then give a test login.
  Create an account on the site, e.g. `playreview@…` with a password, and enter it here.
- **Advertising ID:** **Yes** → purpose **Advertising or marketing** (the AdMob library adds the `AD_ID` permission).
- **Notifications:** the app only shows its own daily reminder, made on the phone (no push service, no server).
  The Android 13+ permission is asked when the player turns the reminder on.
- **Content rating:** fill in the questionnaire.
  - It's a word game with no violence.
  - "Users can interact", because of the Yalancıyı bul chat. The app has what Google asks for with user content:
    reporting of messages and players, blocking, community rules (`/kurallar`, accepted at sign-up) and a
    moderation page (`/yonetim`, set `ADMIN_USERNAMES` on the server). Mention these in the review notes.
  - "Digital purchases": **yes** ("Reklamları kaldır").
- **Target audience:** 13–15, 16–17, 18+ (not children).
- **Data safety:**

  | Data type | Collected | Shared | Purpose |
  |---|---|---|---|
  | Email address | Yes | No | Account management, App functionality |
  | User IDs (username) | Yes | No | Account management, App functionality |
  | App activity: in-app actions (games, guesses, scores, last seen time) | Yes | No | App functionality |
  | Messages: other in-app messages (Yalancıyı bul chat) | Yes | No | App functionality |
  | Device or other IDs (advertising ID) | Yes | Yes (Google AdMob) | Advertising or marketing, Fraud prevention |
  | Approximate location (from IP, AdMob) | Yes | Yes (Google AdMob) | Advertising or marketing |
  | App interactions with ads | Yes | Yes (Google AdMob) | Advertising or marketing, Analytics |
  | Diagnostics (crash logs of the ads library) | Yes | Yes (Google AdMob) | Analytics |
  | Financial info: purchase history ("Reklamları kaldır") | Yes | No | App functionality |

  - Encrypted in transit: **Yes**.
  - Users can request deletion: **Yes**.
  - **Delete account URL:** `https://your-domain.com/hesap`.

## 8. Closed test (required once)

New **personal** developer accounts must run a closed test with **at least 12 testers for 14 days in a row**
before publishing:

1. **Testing → Closed testing → Create track**, then upload the same `.aab` or promote the internal release.
2. Add 12+ testers (Gmail addresses or a Google Group) and send them the opt-in link.
   - They install from Google Play and keep the app installed for 14 days.
   - Ask them to actually play a little.
3. After 14 days: **Dashboard → Apply for production** and answer the questions about the test.

(Organization accounts with a D-U-N-S number skip this.)

## 9. Publish

**Production → Create release** → promote the tested release → **Start rollout**. Google's review usually takes 1–7 days.

## Updating later

- **Game changes** (modes, texts, word lists …): deploy the website as usual. The app shows them at once, and nothing needs to be uploaded.
- **App changes** (icon, name, Android code):
  1. Raise `versionCode` (2, 3, …) and `versionName` in `android/app/build.gradle.kts`.
  2. **Generate Signed App Bundle** with the **same keystore**.
  3. Upload it to Production (or a test track first).

## Invite links open in the app (Android App Links)

Room links (`https://guessletters.com/room/CODE`) open straight in the app when it's installed;
without the app they open in the browser as before. Android only does this after checking that the
site allows the app, through `https://guessletters.com/.well-known/assetlinks.json` (made by the
website from `.env`):

1. Play Console → your app → **Test and release → App integrity → App signing**. Copy the
   **SHA-256 certificate fingerprint** of the *App signing key certificate* (and, if you also install
   your own signed builds, the *Upload key certificate*).
2. On the server, add to `.env` (comma between two fingerprints), then restart the site:
   `ANDROID_CERT_SHA256=AA:BB:CC:…`
3. Open `https://guessletters.com/.well-known/assetlinks.json` in a browser: it must show your package
   `com.guessletters` and the fingerprint(s). (If aaPanel answers 404 here, its site config has a
   `.well-known` rule for SSL certificates that serves files from disk: put the same JSON in the site
   root's `.well-known/assetlinks.json`, or let that location pass to the Node app.)
4. Install the new app version. Android checks the file once after install/update; then tapping an
   invite link in WhatsApp etc. opens the app on that room. Test: *Settings → Apps → GuessLetters →
   Open by default* should list guessletters.com as verified.

Using another domain? Change `android:host` in `AndroidManifest.xml` and `site_url` in
`res/values/config.xml`.

## Match-found notification ("Oyuncu bul")

When a player waits in an Oyuncu bul lobby and switches to another app, the app keeps their place
for about 3 minutes (a quiet "Searching for players…" notification). If the game starts in that
time, a "Match found!" notification opens it; if the 3 minutes run out, a notification says the
search stopped. This uses Android's *short service* (`MatchWait.java`, permission
`FOREGROUND_SERVICE`), which is limited to about 3 minutes. If Play Console asks about foreground
services for this version, the type is **short service**: it keeps a multiplayer lobby place while
the player briefly leaves the app.

## Ads and "Reklamları kaldır"

**How it works**

- **Rewarded ads** (the player chooses): in Kelime anlamı, Deyim and Atasözü a free letter with no point
  penalty (never the last hidden letter); in Klasik and Karışık one more guess per word (shown when 2 tries are
  left). Only in single-player games, no daily limit.
- **Safe rewards:** Google tells the server the ad was watched (*server-side verification*,
  `https://guessletters.com/api/ads/ssv`). Only then the server gives the reward.
- **Full-screen ad** every 3rd finished game, when the player leaves the game page. After it, a pop-up offers
  "Reklamları kaldır".
- **"Reklamları kaldır"** (product id `remove_ads`): a one-time purchase that removes the full-screen ads
  only. It belongs to the Google Play account, so it comes back on a new phone or after reinstalling.
- **Consent:** Google's consent message is shown first in the EU/UK. "Reklam gizlilik ayarları" on the Hesap
  page lets the player change it.
- **Code:** `Ads.java`, `Billing.java`; the ids are in `res/values/config.xml`.

**1. AdMob** (apps.admob.com, sign in with the Google account you want paid to)

1. **Apps → Add app** → Android → "Is it listed on Google Play?" → Yes → find GuessLetters.
2. **Ad units → Add ad unit → Rewarded**:
   - Name: `Ödüllü`.
   - Reward settings: amount 1, item `reward`.
   - **Server-side verification** → callback URL `https://guessletters.com/api/ads/ssv` → **Verify URL** (must
     show success) → Save.
3. **Ad units → Add ad unit → Interstitial**, name `Tam ekran`.
4. **Privacy & messaging → GDPR → Create message** → choose the app, your privacy policy URL
   `https://guessletters.com/gizlilik`, languages (at least Turkish and English) → Publish.
5. Put your ids into `android/app/src/main/res/values/config.xml`:
   - `admob_app_id` (App settings, with `~`)
   - `admob_rewarded_id` and `admob_interstitial_id` (with `/`)

   Until then the app shows Google's **test ads**, which is right for testing. Never tap your own real ads; use
   **Settings → Test devices** in AdMob to add your phone.
6. **app-ads.txt:** AdMob → Apps → your app → *app-ads.txt* shows one line like
   `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0`. Put it in the server's `.env`:
   `ADMOB_APP_ADS_TXT=google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0`
   then `pm2 reload guessletters`, and check `https://guessletters.com/app-ads.txt`. The Play Console "Website"
   field of your store listing must be `https://guessletters.com`.

**2. Play Console**

1. **Settings → Payments profile:** set it up (needed to sell anything).
2. Upload version 1.5.0 (internal test is enough for this step). Then **Monetize with Play → Products →
   One-time products → Create**:
   - Product ID `remove_ads` (exactly)
   - Name "Reklamları kaldır", description
   - Price **120 TRY**; let Google convert it for other countries.
   - **Activate** it.
3. **Settings → License testing:** add your Gmail. Your test purchases are free and are refunded by themselves.
4. **App content:** update Ads, Advertising ID, Data safety, and "Digital purchases" in the content rating (see section 7).

**3. Server:** nothing more than the usual update. `ADS_REQUIRE_VERIFICATION` stays `true`. Set it to `false`
only for a quick test without the AdMob callback.

## Troubleshooting

- **"Şu anda reklam yok" all the time:** a new AdMob account or app can take a few hours to show real ads;
  test ids always work. A free letter that never arrives means the SSV callback URL isn't saved in the rewarded
  ad unit (the server waits for Google's confirmation).
- **"Reklamları kaldır" button shows no price:** the `remove_ads` product isn't active yet, or this build wasn't
  installed from Google Play (test track / internal app sharing).
- **Gradle sync fails:** use the latest Android Studio and accept its upgrade suggestions. If it still fails, send me the red error text.
- **No "Oyuncu bul" or online count in the app:** pull down to reload or restart the app; make sure the website is deployed with this version.
- **Logged out after closing the app:** make sure `site_url` is your exact address (https in the release app). Cookies are kept between sessions.
- **Debug build shows "No connection":** the game must be running on your computer (`docker compose up -d` or
  `npm run dev`), and `site_url` in `app/src/debug/res/values/config.xml` must match (`http://10.0.2.2:3000` in the
  emulator; a real phone needs your computer's Wi-Fi IP, and Windows may ask to allow Node/Docker through its firewall).

## Google ile giriş ("Google ile devam et", app 1.7.0+)

The website uses Google's own button; the app uses the phone's Google account picker
(GoogleSignIn.java, Credential Manager), because Google blocks its sign-in page inside a WebView.
Both give the server an ID token for the same **Web client ID** (`GOOGLE_CLIENT_ID` in `.env`), checked
in lib/google-auth.js. Setup in Google Cloud Console (one project) → APIs & Services:

1. OAuth consent screen: app name, support email, the site's domain; publish it ("In production").
2. Credentials → OAuth client ID → **Web application**: Authorized JavaScript origins
   `https://guessletters.com`. Its client ID goes into `.env` as `GOOGLE_CLIENT_ID`, then `pm2 reload`.
3. Credentials → OAuth client ID → **Android**: package `com.guessletters`, SHA-1 of the **app signing
   key** (Play Console → Test and release → App integrity → App signing). Make a second Android client
   with the upload key's SHA-1 for builds installed outside Google Play.

The Android client ID itself is not put anywhere: Google matches it by package and signing key.
