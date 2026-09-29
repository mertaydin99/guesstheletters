import Link from 'next/link';
import { getLang } from '@/lib/lang-server';
import { t } from '@/lib/i18n';

export async function generateMetadata() {
  const lang = await getLang();
  return { title: `${t(lang, 'rulesLink')} · ${t(lang, 'heroTitle')}` };
}

// Community rules (Google Play: apps with user-generated content need them). German, French,
// Spanish and Italian players read the English version.
export default async function RulesPage() {
  const lang = await getLang();
  return lang === 'tr' ? <RulesTr /> : <RulesEn />;
}

function RulesTr() {
  return (
    <main className="page narrow prose">
      <h1>Topluluk kuralları</h1>
      <p>Kelime Oyunu herkesin keyifle oynayabileceği bir yer olsun. Sohbette, kullanıcı adında ve oyunda:</p>
      <ul>
        <li>Küfür, hakaret, nefret söylemi, cinsel içerik veya tehdit yok.</li>
        <li>Kimseyi taciz etme, aşağılama veya rahatsız etme.</li>
        <li>Spam, reklam, bağlantı paylaşımı veya kişisel bilgi (telefon, adres) paylaşımı yok.</li>
        <li>Hile yapma, oyunu bilerek bozma; Yalancıyı bul&apos;da gizli kelimeyi doğrudan söyleme.</li>
        <li>Kullanıcı adın da bu kurallara uymalı.</li>
      </ul>
      <h2>Bildirme ve engelleme</h2>
      <p>
        Bir oyuncunun adına dokunarak onu ya da sohbet mesajını bildirebilir ve oyuncuyu engelleyebilirsin. Engellediğin
        oyuncunun mesajlarını görmezsin ve lobide onunla eşleşmezsin. Engelleri <Link href="/hesap">Hesap</Link> sayfasından
        kaldırabilirsin.
      </p>
      <p>
        Bildirimleri inceliyoruz. Kurallara uymayan mesajlar silinir; kuralları çiğneyen hesaplar uyarı yapılmadan
        kapatılabilir.
      </p>
    </main>
  );
}

function RulesEn() {
  return (
    <main className="page narrow prose">
      <h1>Community rules</h1>
      <p>Let the game be a friendly place for everyone. In the chat, in usernames and in play:</p>
      <ul>
        <li>No swearing, insults, hate speech, sexual content or threats.</li>
        <li>Don&apos;t harass, humiliate or bother anyone.</li>
        <li>No spam, advertising, links or personal information (phone numbers, addresses).</li>
        <li>No cheating or deliberately ruining the game; in Find the liar, don&apos;t say the secret word outright.</li>
        <li>Your username must follow these rules too.</li>
      </ul>
      <h2>Reporting and blocking</h2>
      <p>
        Tap a player&apos;s name to report them or one of their chat messages, and to block them. You won&apos;t see messages
        from players you blocked, and you won&apos;t be matched with them in lobbies. You can unblock players on the{' '}
        <Link href="/hesap">Account</Link> page.
      </p>
      <p>
        We review every report. Messages that break the rules are deleted, and accounts that break them can be closed
        without warning.
      </p>
    </main>
  );
}
