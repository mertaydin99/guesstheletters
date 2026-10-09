import { getLang } from '@/lib/lang-server';
import { t } from '@/lib/i18n';
import CosmeticsPanel from '@/components/Cosmetics';

export async function generateMetadata() {
  const lang = await getLang();
  return { title: `${t(lang, 'looksTitle')} · GuessLetters`, robots: { index: false } };
}

// Kozmetikler: card themes, colours, reveal animations, celebrations and key sounds (lib/cosmetics.js).
export default async function CosmeticsPage() {
  const lang = await getLang();
  return (
    <main className="page narrow stack">
      <h1>{t(lang, 'looksTitle')}</h1>
      <CosmeticsPanel />
    </main>
  );
}
