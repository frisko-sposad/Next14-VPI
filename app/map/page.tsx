// app/map/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { useAuth } from '@/lib/useAuth';
import MapWrapper from '@/components/Map/MapWrapper';

type Hero = {
  id: number;
  hero_name: string;
  houses:
    | { house: string; color: string }
    | { house: string; color: string }[]
    | null;
  hero_location: {
    note: string | null;
    feod: { feod_name: string; center_lat: number; center_lng: number } | null;
  } | null;
};

const MapPage = () => {
  const router = useRouter();
  const { isAuthenticated, isAdmin, houseId, loading: authLoading } = useAuth();

  const [heroes, setHeroes] = useState<Hero[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  // Не вошёл — на логин
  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      router.replace('/login');
    }
  }, [authLoading, isAuthenticated, router]);

  // Герои грузятся только после подтверждения сессии и houseId
  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    if (!isAdmin && houseId === null) return;

    const supabase = createSupabaseBrowserClient();
    let cancelled = false;

    async function loadHeroes() {
      let query = supabase.from('heroes').select(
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
      if (!isAdmin) {
        query = query.eq('house_id', houseId ?? -1);
      }

      const { data, error } = await query;

      if (cancelled) return;

      if (error) {
        console.error('[map] heroes query error:', error.message);
      }

      setHeroes((data ?? []) as unknown as Hero[]);
      setDataLoading(false);
    }

    loadHeroes();

    return () => {
      cancelled = true;
    };
  }, [authLoading, isAuthenticated, isAdmin, houseId]);

  if (authLoading || !isAuthenticated || dataLoading) {
    return null;
  }

  return <MapWrapper heroes={heroes} />;
};

export default MapPage;
