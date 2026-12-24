'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { useAuth } from '@/lib/useAuth';
import LocationsTable from './LocationsTable';

type HeroFeod = { feod_name: string };
type HeroLocationItem = {
  hero_id: number;
  feod_id: number | null;
  feod: HeroFeod[] | HeroFeod | null;
};
type House = { house: string };
type Hero = {
  id: number;
  hero_name: string;
  house_id: number | null;
  houses: House | House[] | null;
  hero_location: HeroLocationItem | HeroLocationItem[] | null;
};
type Feod = { id: number; feod_name: string };

const AdminHeroLocationsPage = () => {
  const router = useRouter();
  const { isAuthenticated, isAdmin, loading: authLoading } = useAuth();

  const [heroes, setHeroes] = useState<Hero[]>([]);
  const [feods, setFeods] = useState<Feod[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  // Гейт доступа
  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated) {
      router.replace('/login');
    } else if (!isAdmin) {
      router.replace('/');
    }
  }, [authLoading, isAuthenticated, isAdmin, router]);

  // Данные грузим сразу при монтировании — параллельно с проверкой роли
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let cancelled = false;

    async function loadData() {
      const t0 = performance.now();

      const [heroesRes, feodsRes] = await Promise.all([
        supabase
          .from('heroes')
          .select(
            `
            id,
            hero_name,
            house_id,
            houses ( house ),
            hero_location (
              hero_id,
              feod_id,
              feod:feod_id ( feod_name )
            )
          `,
          )
          .order('hero_name'),
        supabase.from('feods').select('id, feod_name').order('feod_name'),
      ]);

      console.log('loadData ms:', Math.round(performance.now() - t0));

      if (cancelled) return;

      if (heroesRes.error) {
        console.error('Ошибка запроса героев:', heroesRes.error.message);
      }
      if (feodsRes.error) {
        console.error('Ошибка запроса феодов:', feodsRes.error.message);
      }

      setHeroes((heroesRes.data ?? []) as Hero[]);
      setFeods((feodsRes.data ?? []) as Feod[]);
      setDataLoading(false);
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!isAuthenticated || !isAdmin) {
    return null; // гейт сработает — редирект в эффекте выше
  }

  if (dataLoading) {
    return (
      <main className="p-6 max-w-4xl mx-auto">
        <div className="text-gray-500">Загрузка…</div>
      </main>
    );
  }

  return (
    <main className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">Размещение персонажей</h1>
      <LocationsTable heroes={heroes} feods={feods} />
    </main>
  );
};

export default AdminHeroLocationsPage;
