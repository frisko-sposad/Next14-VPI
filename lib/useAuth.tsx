// lib/useAuth.tsx
'use client';

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { Session } from '@supabase/supabase-js';

export type AuthState = {
  session: Session | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  userName: string | null;
  houseId: number | null;
  houseName: string | null;
  loading: boolean;
};

const EMPTY_STATE: AuthState = {
  session: null,
  isAuthenticated: false,
  isAdmin: false,
  userName: null,
  houseId: null,
  houseName: null,
  loading: false,
};

const AuthContext = createContext<AuthState>({ ...EMPTY_STATE, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    ...EMPTY_STATE,
    loading: true,
  });
  // id пользователя, профиль которого уже загружен (или запрос в полёте)
  const loadedUserId = useRef<string | null>(null);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let cancelled = false;

    async function load(session: Session | null) {
      const user = session?.user ?? null;

      // Профиль этого пользователя уже загружен — не дёргаем базу повторно
      // (onAuthStateChange срабатывает и на TOKEN_REFRESHED, и на прочие события)
      if (user && loadedUserId.current === user.id) {
        if (!cancelled) {
          setState((prev) => ({ ...prev, session, loading: false }));
        }
        return;
      }

      if (!user) {
        loadedUserId.current = null;
        if (!cancelled) setState(EMPTY_STATE);
        return;
      }

      const { data: me } = await supabase
        .from('players')
        .select('role, login, house_id, houses ( house )')
        .eq('id', user.id)
        .maybeSingle();

      if (cancelled) return;

      loadedUserId.current = user.id;

      const houses = me?.houses as
        | { house: string }[]
        | { house: string }
        | null
        | undefined;

      const houseName = Array.isArray(houses)
        ? (houses[0]?.house ?? null)
        : (houses?.house ?? null);

      setState({
        session,
        isAuthenticated: true,
        isAdmin: me?.role === 'admin',
        userName: me?.login ?? null,
        houseId: me?.house_id ?? null,
        houseName,
        loading: false,
      });
    }

    supabase.auth.getSession().then(({ data }) => load(data.session));

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) =>
      load(session),
    );

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  return useContext(AuthContext);
}
