import Link from 'next/link';
import { getLang } from '@/lib/lang-server';
import { t } from '@/lib/i18n';

export async function generateMetadata() {
  const lang = await getLang();
  return { title: `${t(lang, 'privacy')} · ${t(lang, 'heroTitle')}` };
}
// Read the settings when the page is requested (they live on the server, not in the build).
export const dynamic = 'force-dynamic';

// Privacy policy. Set CONTACT_EMAIL in the server's .env file so players can reach you.
// Update the date below when you change the text.
const UPDATED = { tr: '15 Ekim 2026', en: '15 October 2026' };

export default async function PrivacyPage() {
  const lang = await getLang();
  // German, French, Spanish and Italian players read the English version.
  if (lang !== 'tr') return <PrivacyEn contact={process.env.CONTACT_EMAIL || 'CONTACT_EMAIL is not set'} />;
  const contact = process.env.CONTACT_EMAIL || 'CONTACT_EMAIL ayarlanmadı';
  return (
    <main className="page narrow prose">
      <h1>Gizlilik politikası</h1>
      <p className="muted">Son güncelleme: {UPDATED.tr}</p>

      <p>
        Bu politika, GuessLetters web sitesi ve Android uygulaması (&quot;GuessLetters&quot;) tarafından hangi verilerin
        toplandığını, nasıl kullanıldığını ve nasıl silinebileceğini açıklar.
      </p>

      <h2>Topladığımız veriler</h2>
      <ul>
        <li>
          <strong>Hesap bilgileri:</strong> e-posta adresiniz, seçtiğiniz kullanıcı adı ve şifreniz. Şifreniz yalnızca
          geri çevrilemez biçimde (bcrypt ile) saklanır.
        </li>
        <li>
          <strong>Google ile giriş:</strong> &quot;Google ile devam et&quot;i kullanırsanız Google bize e-posta
          adresinizi, adınızı ve Google hesap kimliğinizi verir. Adınız yalnızca kullanıcı adı önerisi için kullanılır
          ve saklanmaz; e-posta adresiniz ve Google hesap kimliğiniz hesabınızla birlikte saklanır. Google şifrenizi
          hiçbir zaman görmeyiz.
        </li>
        <li>
          <strong>Oyun verileri:</strong> oynadığınız oyunlar, tahminleriniz, doğru kelime sayınız, süreleriniz ve
          puanlarınız.
        </li>
        <li>
          <strong>Sohbet, bildirimler ve engellemeler:</strong> Yalancıyı bul sohbetine yazdığınız mesajlar; bir
          oyuncuyu veya mesajı bildirirseniz bildirim (neden, isteğe bağlı açıklama ve bildirilen mesajın bir kopyası);
          engellediğiniz oyuncuların listesi. Bildirimleri yalnızca yöneticiler, kuralları uygulamak için görür.
        </li>
        <li>
          <strong>Çerezler:</strong> giriş yaptığınızı hatırlamak için bir oturum çerezi ve seçtiğiniz dili
          hatırlamak için bir dil çerezi kullanılır. Web sitesinde reklam veya takip çerezi kullanılmaz.
        </li>
      </ul>

      <h2>Verileri nasıl kullanıyoruz</h2>
      <ul>
        <li>Hesabınızı oluşturmak ve giriş yapmanızı sağlamak için.</li>
        <li>Oyunu oynatmak, puanınızı hesaplamak ve çok oyunculu meydan okumaları yürütmek için.</li>
        <li>
          Günlük ve haftalık liderlik tablolarını göstermek için. Liderlik tablolarında ve meydan okumalarda yalnızca
          kullanıcı adınız ve puanlarınız görünür; e-posta adresiniz hiçbir zaman gösterilmez.
        </li>
      </ul>
      <p>
        E-posta adresinize doğrulama veya pazarlama e-postası gönderilmez. Hesap ve oyun verileriniz satılmaz,
        kiralanmaz ve reklam amacıyla kullanılmaz.
      </p>

      <h2>Android uygulamasında reklamlar ve satın alma</h2>
      <p>
        Web sitesinde reklam yoktur. Android uygulaması Google AdMob ile reklam gösterir: her 3 oyunda bir tam ekran
        reklam ve sizin seçtiğiniz ödüllü reklamlar (ücretsiz harf veya ek tahmin). AdMob, reklamları göstermek, ölçmek
        ve kötüye kullanımı önlemek için cihazınızın reklam kimliğini, IP adresinizi (yaklaşık konum), cihaz bilgilerini
        ve reklamlarla etkileşimlerinizi toplayabilir; bu veriler{' '}
        <a href="https://policies.google.com/technologies/partner-sites">Google&apos;ın gizlilik politikasına</a> göre
        işlenir. Avrupa Ekonomik Alanı, Birleşik Krallık ve İsviçre&apos;de uygulama önce izninizi sorar; seçiminizi{' '}
        <Link href="/hesap">Hesap</Link> sayfasındaki &quot;Reklam gizlilik ayarları&quot;ndan değiştirebilirsiniz.
        Reklam kimliğinizi telefonunuzun ayarlarından sıfırlayabilir veya silebilirsiniz.
      </p>
      <p>
        Ödüllü bir reklamın sonuna kadar izlendiğini Google sunucumuza bildirir; bunun için reklamla birlikte yalnızca
        rastgele bir kod gönderilir, kullanıcı adınız veya e-posta adresiniz gönderilmez. &quot;Reklamları kaldır&quot;
        satın alması Google Play üzerinden yapılır ve Google Play hesabınıza bağlıdır; ödeme bilgilerinizi biz görmeyiz.
      </p>

      <h2>Hizmet sağlayıcılar</h2>
      <ul>
        <li>
          <strong>Sunucu:</strong> web sitesi ve veritabanı (MySQL) kendi kiraladığımız sanal sunucuda (VPS) çalışır;
          verileriniz orada saklanır ve işlenir, başka bir veritabanı hizmetine gönderilmez.
        </li>
        <li>
          <strong>Türk Dil Kurumu sözlüğü:</strong> bir tahmin kelime listemizde yoksa, yalnızca o kelime TDK
          sözlüğünde aranır. Bu sorguyla hiçbir kişisel bilgi gönderilmez.
        </li>
        <li>
          <strong>Free Dictionary API (dictionaryapi.dev):</strong> İngilizce oyunlarda tahmin edilen kelimeler ve
          kelime anlamları bu sözlükte aranır. Yalnızca kelimenin kendisi gönderilir; kişisel bilgi gönderilmez.
        </li>
        <li>
          <strong>Vikisözlük (Wiktionary):</strong> Almanca, Fransızca, İspanyolca ve İtalyanca oyunlarda, kelime
          listemizde olmayan bir tahmin o dilin Vikisözlük sitesinde aranır. Yalnızca kelime gönderilir.
        </li>
        <li>
          <strong>Google AdMob ve Google Play (yalnızca Android uygulaması):</strong> reklamlar ve &quot;Reklamları
          kaldır&quot; satın alması için; ayrıntılar yukarıda.
        </li>
      </ul>



      <h2>Saklama ve silme</h2>
      <p>
        Verileriniz, hesabınızı silene kadar saklanır. Hesabınızı ve tüm verilerinizi istediğiniz zaman{' '}
        <Link href="/hesap">Hesap</Link> sayfasından kalıcı olarak silebilirsiniz. Silme işlemi e-posta adresinizi,
        kullanıcı adınızı, şifrenizi, oyunlarınızı, tahminlerinizi ve puanlarınızı hemen kaldırır. Hesabınıza
        erişemiyorsanız bize e-posta ile yazarak silme talebinde bulunabilirsiniz.
      </p>

      <h2>Sözlük kaynakları</h2>
      <p>
        Türkçe kelimeler ve anlamlar Türk Dil Kurumu Güncel Türkçe Sözlük&apos;ten gelir. İngilizce kelime anlamları{' '}
        <a href="https://en-word.net/">Open English WordNet</a> (CC BY 4.0) ve Princeton WordNet&apos;ten alınmıştır;
        İngilizce kelime listesi ENABLE sözlüğüne ve Free Dictionary API&apos;ye (dictionaryapi.dev) dayanır. İngilizce
        deyimler Open English WordNet&apos;ten, İngilizce atasözleri ve açıklamaları{' '}
        <a href="https://github.com/UKPLab/maps">MAPS</a> veri setinden (Liu ve ark., Apache 2.0) alınmıştır. Almanca,
        Fransızca, İspanyolca ve İtalyanca kelimeler, anlamlar, deyimler ve atasözleri o dillerin Vikisözlük
        (Wiktionary, CC BY-SA 4.0) sitelerinden, <a href="https://kaikki.org/">kaikki.org</a> aracılığıyla alınmıştır;
        ek İngilizce deyim ve atasözleri İngilizce Vikisözlük&apos;tendir. Kelime sıklıkları{' '}
        <a href="https://github.com/hermitdave/FrequencyWords">FrequencyWords</a> (OpenSubtitles) listelerinden gelir.
      </p>

      <h2>Güvenlik</h2>
      <p>
        Tüm bağlantılar HTTPS ile şifrelenir, veritabanı bağlantısı TLS kullanır ve şifreler yalnızca karma (hash)
        olarak saklanır.
      </p>

      <h2>Çocuklar</h2>
      <p>
        GuessLetters 13 yaşından küçük çocuklara yönelik değildir ve bilerek 13 yaşından küçüklerden veri toplamaz.
      </p>

      <h2>Değişiklikler</h2>
      <p>Bu politikayı güncellersek, yeni sürüm bu sayfada yayınlanır ve yukarıdaki tarih değişir.</p>

      <h2>İletişim</h2>
      <p>
        Sorularınız ve silme talepleriniz için: <strong>{contact}</strong>
      </p>
    </main>
  );
}

function PrivacyEn({ contact }) {
  return (
    <main className="page narrow prose">
      <h1>Privacy policy</h1>
      <p className="muted">Last updated: {UPDATED.en}</p>

      <p>
        This policy explains what data the GuessLetters website and Android app (&quot;GuessLetters&quot;) collect, how it is used and
        how you can delete it.
      </p>

      <h2>Data we collect</h2>
      <ul>
        <li>
          <strong>Account details:</strong> your email address, the username you choose and your password. Your
          password is only stored in an irreversible form (bcrypt).
        </li>
        <li>
          <strong>Sign in with Google:</strong> if you use &quot;Continue with Google&quot;, Google gives us your email
          address, your name and your Google account ID. Your name is only used to suggest a username and is not
          stored; your email address and Google account ID are stored with your account. We never see your Google
          password.
        </li>
        <li>
          <strong>Game data:</strong> the games you play, your guesses, number of correct words, times and points.
        </li>
        <li>
          <strong>Chat, reports and blocks:</strong> the messages you write in the Find the liar chat; if you report a
          player or message, the report (reason, optional details and a copy of the reported message); the list of
          players you blocked. Only admins see reports, to enforce the <a href="/kurallar">community rules</a>.
        </li>
        <li>
          <strong>Cookies:</strong> one session cookie to remember that you are logged in, and one cookie to remember
          your language. The website uses no advertising or tracking cookies.
        </li>
      </ul>

      <h2>How we use the data</h2>
      <ul>
        <li>To create your account and let you log in.</li>
        <li>To run the game, calculate your points and run multiplayer challenges.</li>
        <li>
          To show the daily and weekly leaderboards. Leaderboards and challenges only show your username and points;
          your email address is never shown.
        </li>
      </ul>
      <p>
        No verification or marketing emails are sent. Your account and game data is not sold, rented or used for
        advertising.
      </p>

      <h2>Ads and purchases in the Android app</h2>
      <p>
        The website has no ads. The Android app shows ads through Google AdMob: a full-screen ad every 3rd game, and
        rewarded ads you choose to watch (a free letter or an extra guess). To show and measure ads and prevent fraud,
        AdMob may collect your device&apos;s advertising ID, IP address (approximate location), device information and
        your interactions with ads, processed under{' '}
        <a href="https://policies.google.com/technologies/partner-sites">Google&apos;s privacy policy</a>. In the
        European Economic Area, the UK and Switzerland the app asks for your consent first; you can change your choice
        under &quot;Ad privacy settings&quot; on the <Link href="/hesap">Account</Link> page. You can reset or delete
        your advertising ID in your phone&apos;s settings.
      </p>
      <p>
        When a rewarded ad is watched to the end, Google tells our server; only a random code is sent with the ad, not
        your username or email address. The &quot;Remove ads&quot; purchase is made through Google Play and belongs to
        your Google Play account; we never see your payment details.
      </p>

      <h2>Service providers</h2>
      <ul>
        <li>
          <strong>Server:</strong> the website and its database (MySQL) run on our own rented virtual server (VPS);
          your data is stored and processed there and not sent to any other database service.
        </li>
        <li>
          <strong>Free Dictionary API (dictionaryapi.dev):</strong> in English games, guessed words and word meanings
          are looked up in this dictionary. Only the word itself is sent, never personal information.
        </li>
        <li>
          <strong>Turkish Language Association (TDK) dictionary:</strong> in Turkish games, a guess that is not in our
          word list is looked up in the TDK dictionary. Only the word is sent.
        </li>
        <li>
          <strong>Wiktionary:</strong> in German, French, Spanish and Italian games, a guess that is not in our word
          list is looked up on that language&apos;s Wiktionary. Only the word is sent.
        </li>
        <li>
          <strong>Google AdMob and Google Play (Android app only):</strong> for ads and the &quot;Remove ads&quot;
          purchase; see above.
        </li>
      </ul>



      <h2>Retention and deletion</h2>
      <p>
        Your data is kept until you delete your account. You can permanently delete your account and all your data at
        any time on the <Link href="/hesap">Account</Link> page. Deleting removes your email address, username,
        password, games, guesses and points immediately. If you can&apos;t access your account, email us to request
        deletion.
      </p>

      <h2>Dictionary sources</h2>
      <p>
        Turkish words and meanings come from the Turkish Language Association&apos;s Güncel Türkçe Sözlük. English
        definitions are from <a href="https://en-word.net/">Open English WordNet</a> (CC BY 4.0) and Princeton
        WordNet; the English word list is based on the ENABLE word list and the Free Dictionary API (dictionaryapi.dev).
        English idioms are from Open English WordNet, English proverbs and their explanations from the{' '}
        <a href="https://github.com/UKPLab/maps">MAPS</a> dataset (Liu et al., Apache 2.0). German, French, Spanish and
        Italian words, meanings, idioms and proverbs come from each language&apos;s Wiktionary (CC BY-SA 4.0), via{' '}
        <a href="https://kaikki.org/">kaikki.org</a>; additional English idioms and proverbs from English Wiktionary.
        Word frequencies are from the <a href="https://github.com/hermitdave/FrequencyWords">FrequencyWords</a>{' '}
        (OpenSubtitles) lists.
      </p>

      <h2>Security</h2>
      <p>
        All connections are encrypted with HTTPS, the database connection uses TLS, and passwords are only stored as
        hashes.
      </p>

      <h2>Children</h2>
      <p>GuessLetters is not directed at children under 13 and does not knowingly collect data from them.</p>

      <h2>Changes</h2>
      <p>If we update this policy, the new version is published on this page and the date above changes.</p>

      <h2>Contact</h2>
      <p>
        For questions and deletion requests: <strong>{contact}</strong>
      </p>
    </main>
  );
}
