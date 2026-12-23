'use client';

import { useActionState } from 'react';
import { login, type LoginState } from './actions';

export default function LoginForm() {
  const initialState: LoginState = { error: null };

  const [state, formAction, pending] = useActionState(login, initialState);

  return (
    <form
      action={formAction}
      className="w-full max-w-sm space-y-4 rounded-lg p-6"
    >
      <h1 className="text-xl font-bold">Вход</h1>

      <input
        type="email"
        name="email"
        placeholder="Логин (email)"
        required
        className="w-full rounded border border-gray-600 bg-gray-100 p-2 text-gray-800"
      />

      <input
        type="password"
        name="password"
        placeholder="Пароль"
        required
        className="w-full rounded border border-gray-600 bg-gray-100 p-2 text-gray-800"
      />

      {state.error && <p className="text-sm text-red-400">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded bg-blue-600 p-2 font-medium text-white hover:bg-blue-500 disabled:opacity-50"
      >
        {pending ? 'Входим…' : 'Войти'}
      </button>
    </form>
  );
}
