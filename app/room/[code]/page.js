import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import Room from '@/components/Room';

export default async function RoomPage({ params }) {
  const { code } = await params;
  const user = await getUser();
  // Invited players who aren't logged in register/log in first, then come straight back here.
  if (!user) redirect(`/?next=${encodeURIComponent(`/room/${code}`)}`);
  return (
    <main className="page wide">
      <Room key={code} code={code} />
    </main>
  );
}
