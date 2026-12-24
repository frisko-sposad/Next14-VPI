// app/login/LoginForm.tsx (или components/LoginForm.tsx)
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
    router.refresh();
  }

  const inputClass =
    'w-full rounded border border-teal-500 px-3 py-2 text-neutral-700 ' +
    'focus:outline-none focus:ring-2 focus:ring-teal-400 dark:bg-neutral-700 dark:text-neutral-100';

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-lg bg-white p-6 shadow-lg dark:bg-neutral-600"
      >
        <h1 className="mb-6 text-center text-2xl font-bold text-neutral-700 dark:text-neutral-100">
          Вход
        </h1>

        <div className="mb-4">
          <label
            htmlFor="email"
            className="mb-1 block text-sm font-semibold text-neutral-600 dark:text-neutral-200"
          >
            Логин
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="ваш@email.com"
            required
            className={inputClass}
          />
        </div>

        <div className="mb-6">
          <label
            htmlFor="password"
            className="mb-1 block text-sm font-semibold text-neutral-600 dark:text-neutral-200"
          >
            Пароль
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className={inputClass}
          />
        </div>

        {error && (
          <p className="mb-4 rounded bg-red-100 px-3 py-2 text-sm text-red-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded bg-teal-500 py-2 font-semibold text-white transition hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? 'Входим…' : 'Войти'}
        </button>
      </form>
    </div>
  );
}
