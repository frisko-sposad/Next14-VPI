import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export type LoginResult = { error: string | null };

export async function login(
  email: string,
  password: string,
): Promise<LoginResult> {
  const emailTrimmed = email.trim();

  if (!emailTrimmed || !password) {
    return { error: 'Заполните логин и пароль' };
  }

  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: emailTrimmed,
    password,
  });

  return error ? { error: 'Неверный логин или пароль' } : { error: null };
}
