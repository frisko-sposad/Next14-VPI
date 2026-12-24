'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { login } from '@/lib/auth';

export default function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);

    const data = new FormData(e.currentTarget);
    const result = await login(
      String(data.get('email') ?? ''),
      String(data.get('password') ?? ''),
    );

    if (result.error) {
      setError(result.error);
      setPending(false);
      return;
    }

    router.push('/');
    router.refresh(); // обновит хедер и прочие клиентские данные
  }

  return (
    <form onSubmit={handleSubmit}>
      <input name="email" type="email" autoComplete="email" />
      <input name="password" type="password" autoComplete="current-password" />
      <button type="submit" disabled={pending}>
        {pending ? 'Входим…' : 'Войти'}
      </button>
      {error && <p>{error}</p>}
    </form>
  );
}
