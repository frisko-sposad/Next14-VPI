// app/heroes/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { useAuth } from '@/lib/useAuth';

type HeroFeod = {
  feod_name: string;
  center_lat: number;
  center_lng: number;
};

type HeroLocation = {
  feod: HeroFeod | null;
};

type Hero = {
  id: number;
  hero_name: string;
  attack_bonus: number;
  health_bonus: number;
  morality_bonus: number;
  attack_horseman: number;
  attack_swordsman: number;
  attack_spearman: number;
  defense_horseman: number;
  defense_sword: number;
  defense_spear: number;
  house_id: string;
  hero_location: HeroLocation[] | HeroLocation | null;
};

const HeroesPage = () => {
  const router = useRouter();
  const {
    isAuthenticated,
    isAdmin,
    userName,
    houseId,
    houseName,
    loading: authLoading,
  } = useAuth();

  const [heroes, setHeroes] = useState<Hero[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Не вошёл — на логин
  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      router.replace('/login');
    }
  }, [authLoading, isAuthenticated, router]);

  // Герои: админ — все, игрок — своего дома
  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    if (!isAdmin && houseId === null) return;

    const supabase = createSupabaseBrowserClient();
    let cancelled = false;

    async function loadHeroes() {
      let query = supabase.from('heroes').select(
        `
        *,
        hero_location (
          feod:feod_id (
            feod_name,
            center_lat,
            center_lng
          )
        )
      `,
      );

      if (!isAdmin) {
        query = query.eq('house_id', houseId);
      }

      const { data, error } = await query.order('hero_name');

      if (cancelled) return;

      if (error) {
        console.error('[heroes] query error:', error.message);
        setError(error.message);
      } else {
        setError(null);
      }

      setHeroes((data ?? []) as Hero[]);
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

  return (
    <>
      <main className="p-6 max-w-4xl mx-auto">
        {/* Блок с данными игрока — сразу видно, кто авторизован */}
        <div className="mb-8 p-4 bg-gray-50 border border-gray-200 rounded-lg">
          <h2 className="text-xl font-bold text-gray-900">Персонажи дома</h2>
          <div className="mt-2 text-sm text-gray-600">
            <span className="font-medium text-gray-800">{userName}</span>{' '}
            {isAdmin ? (
              <span className="ml-2 px-2 py-0.5 bg-amber-100 text-amber-700 rounded text-xs font-semibold">
                Администратор
              </span>
            ) : (
              <span className="ml-2 px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded text-xs font-semibold">
                Игрок
              </span>
            )}
          </div>
          {houseName && (
            <div className="mt-1 text-sm text-gray-500">
              Привязан к дому:{' '}
              <span className="font-semibold text-gray-800">{houseName}</span>
            </div>
          )}
        </div>

        <h1 className="text-2xl font-bold mb-6">Персонажи</h1>

        {error && (
          <p className="text-sm text-red-500 mb-4">
            Не удалось загрузить героев: {error}
          </p>
        )}

        {!error && heroes.length === 0 ? (
          <p className="text-gray-600">
            У вас пока нет героев. Обратитесь к распорядителю дома, чтобы
            получить первого.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {heroes.map((hero) => {
              const loc = Array.isArray(hero.hero_location)
                ? hero.hero_location[0]
                : hero.hero_location;
              const feodName = loc?.feod?.feod_name ?? null;

              return (
                <div
                  key={hero.id}
                  className="border border-gray-200 rounded-lg p-5 bg-white shadow-sm hover:shadow-md transition"
                >
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <h2 className="text-m font-bold text-gray-900">
                      {hero.hero_name}
                    </h2>
                    <span
                      className="px-2.5 py-1 rounded text-xs font-semibold text-white whitespace-nowrap"
                      style={{
                        backgroundColor: feodName ? '#10B981' : '#9CA3AF',
                      }}
                    >
                      {feodName ?? 'Не размещён'}
                    </span>
                  </div>

                  <div className="mb-4">
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Атака</span>
                      <span>{hero.attack_bonus}</span>
                    </div>
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Здоровье</span>
                      <span>{hero.health_bonus}</span>
                    </div>
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Мораль</span>
                      <span>{hero.morality_bonus}</span>
                    </div>
                  </div>

                  <hr className="my-4 border-t border-gray-100" />

                  <h3 className="font-semibold text-gray-800 mb-3">Бонусы</h3>
                  <h3 className="font-medium text-gray-700 mb-2">Нападение</h3>
                  <div className="grid grid-cols-3 gap-2 text-xs text-gray-500">
                    <span>Всадники</span>
                    <span>Мечники</span>
                    <span>Копейщики</span>
                    <span>{hero.attack_horseman}</span>
                    <span>{hero.attack_swordsman}</span>
                    <span>{hero.attack_spearman}</span>
                  </div>
                  <h3 className="font-medium text-gray-700 mb-2 mt-4">
                    Защита
                  </h3>
                  <div className="grid grid-cols-3 gap-2 text-xs text-gray-500">
                    <span>Всадники</span>
                    <span>Мечники</span>
                    <span>Копейщики</span>
                    <span>{hero.defense_horseman}</span>
                    <span>{hero.defense_sword}</span>
                    <span>{hero.defense_spear}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
};

export default HeroesPage;
