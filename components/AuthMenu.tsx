'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

// Внутри компонента или функции:
const supabase = createSupabaseBrowserClient();

type PlayerInfo = { login: string; house_id: number | null } | null;

export default function AuthMenu() {
  const [player, setPlayer] = useState<PlayerInfo>(null);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const load = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        setPlayer(null);
        setLoading(false);
        return;
      }

      const user = session.user;

      const { data: playerData, error: playerError } = await supabase
        .from('players')
        .select('login, house_id')
        .eq('id', user.id)
        .single();

      if (playerError) {
        console.error('Ошибка запроса players:', playerError);
        const fallbackLogin = user.email?.split('@')[0] || 'Player';
        setPlayer({ login: fallbackLogin, house_id: null });
        setLoading(false);
        return;
      }

      setPlayer(
        playerData ?? {
          login: user.email?.split('@')[0] || 'Player',
          house_id: null,
        },
      );
      setLoading(false);
    };

    load();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setPlayer(null);
      } else {
        load();
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await supabase.auth.signOut();
      setPlayer(null);
      router.push('/login');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  if (loading) return null;

  if (!player) {
    return (
      <li>
        <Link
          href="/login"
          className="block transition hover:text-blue-500 lg:p-2"
        >
          <h2>Login</h2>
        </Link>
      </li>
    );
  }

  return (
    <li>
      <button
        onClick={handleLogout}
        className="block transition hover:text-red-400 lg:p-2"
        title="Выйти"
        disabled={loggingOut}
      >
        <h2>{player.login}</h2>
      </button>
    </li>
  );
}
