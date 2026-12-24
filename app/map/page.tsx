// app/map/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { useAuth } from '@/lib/useAuth';
import MapWrapper from '@/components/Map/MapWrapper';
import type { Hero } from '@/types/types';

const MapPage = () => {
  const { isAuthenticated, isAdmin, houseId, loading: authLoading } = useAuth();

  const [heroes, setHeroes] = useState<Hero[]>([]);

  // Герои — только для вошедших. Гость видит карту без маркеров персонажей
  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated) {
      setHeroes([]); // сброс, чтобы после выхода маркеры исчезли сразу
      return;
    }
    if (!isAdmin && houseId === null) return;

    const supabase = createSupabaseBrowserClient();
    let cancelled = false;

    async function loadHeroes() {
      const query = supabase.from('heroes').select(
        `
        id,
        hero_name,
        houses ( house, color ),
        hero_location (
          note,
          feod:feod_id ( feod_name, center_lat, center_lng )
        )
      `,
      );

      // Обычный игрок видит только героев своего дома, админ — всех
      const scoped = isAdmin ? query : query.eq('house_id', houseId ?? -1);

      const { data, error } = await scoped;

      if (cancelled) return;

      if (error) {
        console.error('[map] heroes query error:', error.message);
      }

      setHeroes((data ?? []) as unknown as Hero[]);
    }

    loadHeroes();

    return () => {
      cancelled = true;
    };
  }, [authLoading, isAuthenticated, isAdmin, houseId]);

  // Пока не определились с сессией — ждём, но без полноэкранного блока:
  // карта сама подгружается с заглушкой «Загружаю карту…»
  if (authLoading) {
    return null;
  }

  return (
    <>
      <MapWrapper heroes={isAuthenticated ? heroes : []} />
      {!isAuthenticated && (
        <p className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[1000] rounded bg-white/90 px-3 py-1.5 text-sm text-gray-600 shadow">
          Войдите, чтобы видеть расположение персонажей.
        </p>
      )}
    </>
  );
};

export default MapPage;
