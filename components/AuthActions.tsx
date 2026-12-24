// components/AuthActions.tsx
'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export const AuthActions = ({
  isAuthenticated,
}: {
  isAuthenticated: boolean;
}) => {
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();

  const signOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh(); // Эта команда заставит серверный layout пересчитаться и обновить шапку
  };

  if (!isAuthenticated) {
    return (
      <Link
        href="/login"
        className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-blue-600 hover:bg-gray-50 rounded-lg transition-all duration-200"
      >
        Вход
      </Link>
    );
  }

  return (
    <button
      onClick={signOut}
      type="button"
      className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-red-600 hover:bg-gray-50 rounded-lg transition-all duration-200"
    >
      Выход
    </button>
  );
};
