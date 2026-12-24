// app/layout.tsx
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import Header from '@/components/Header/header';

const inter = Inter({ subsets: ['latin'] });

export const dynamic = 'force-dynamic'; // Важно: отключаем кэш для шапки

export const metadata: Metadata = {
  title: 'Game Portal',
  description: 'Portal for players and admins',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  const user = authData?.user ?? null;

  let isAdmin = false;
  let isAuthenticated = !!user;
  let userName: string | null = null;

  if (user) {
    // Получаем роль и login (имя) за один запрос
    const { data: me } = await supabase
      .from('players')
      .select('role, login')
      .eq('id', user.id)
      .maybeSingle();

    isAdmin = me?.role === 'admin';
    userName = me?.login ?? null;
  }

  return (
    <html lang="ru">
      <body className={inter.className}>
        <Header
          isAdmin={isAdmin}
          isAuthenticated={isAuthenticated}
          userName={userName}
        />
        {children}
      </body>
    </html>
  );
}
