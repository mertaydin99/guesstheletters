import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import Game from '@/components/Game';

export default async function GamePage({ params }) {
  const { id } = await params;
  const user = await getUser();
  if (!user) redirect(`/?next=${encodeURIComponent(`/game/${id}`)}`);
  return (
    <main className="page">
      <Game gameId={id} />
    </main>
  );
}
