// app/heroes/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Header from '@/components/Header/header';

type HeroFeod = {
  feod_name: string;
  center_lat: number;
  center_lng: number;
};

type HeroLocation = {
  arrived_at: string;
  feod: HeroFeod | null;
};

type Hero = {
  id: number;
  heroName: string;
  attackBonus: number;
  healthBonus: number;
  moralityBonus: number;
  attackHorseman: number;
  attackSwordsman: number;
  attackSpearman: number;
  defenseHorseman: number;
  defenseSword: number;
  defenseSpear: number;
  hero_location: HeroLocation[]; // Supabase вернёт вложенную связь как массив
};

export default function HeroesPage() {
  const [heroes, setHeroes] = useState<Hero[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const load = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        router.push('/login');
        return;
      }

      const { data, error } = await supabase
        .from('heroes')
        .select(
          `
    *,
    hero_location (
      arrived_at,
      feod:feod_id (
        feod_name,
        center_lat,
        center_lng
      )
    )
  `,
        )
        .eq('player_id', session.user.id)
        .is('hero_location.left_at', null);

      if (error) {
        console.error('Ошибка запроса heroes:', error);
        setHeroes([]);
      } else {
        setHeroes(data ?? []);
      }
      setLoading(false);
    };

    load();
  }, [router]);

  return (
    <>
      <Header />
      <>{loading && <p>Загрузка героев…</p>}</>
      <main className="p-6 max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold mb-6">Персонажи</h1>

        {heroes.length === 0 ? (
          <p className="text-gray-600">
            У вас пока нет героев. Обратитесь к распорядителю дома, чтобы
            получить первого.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {heroes.map((hero) => {
              const feodName = hero.hero_location?.[0]?.feod?.feod_name;

              return (
                <div
                  key={hero.id}
                  className="border border-gray-200 rounded-lg p-5 bg-white shadow-sm hover:shadow-md transition"
                >
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <h2 className="text-m font-bold text-gray-900">
                      {hero.heroName}
                    </h2>
                    <span
                      className="px-2.5 py-1 rounded text-xs font-semibold text-white whitespace-nowrap"
                      style={{
                        backgroundColor: feodName ? '#10B981' : '#9CA3AF',
                      }}
                    >
                      {feodName ?? 'Где-то в пути'}
                    </span>
                  </div>

                  <div className="mb-4">
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Атака</span>
                      <span>{hero.attackBonus}</span>
                    </div>
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Здоровье</span>
                      <span>{hero.healthBonus}</span>
                    </div>
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Мораль</span>
                      <span>{hero.moralityBonus}</span>
                    </div>
                  </div>

                  <hr className="my-4 border-t border-gray-100" />

                  <h3 className="font-semibold text-gray-800 mb-3">Бонусы</h3>
                  <h3 className="font-medium text-gray-700 mb-2">Нападение</h3>
                  <div className="grid grid-cols-3 gap-2 text-xs text-gray-500">
                    <span>Всадники</span>
                    <span>Мечники</span>
                    <span>Копейщики</span>
                    <span>{hero.attackHorseman}</span>
                    <span>{hero.attackSwordsman}</span>
                    <span>{hero.attackSpearman}</span>
                  </div>
                  <h3 className="font-medium text-gray-700 mb-2 mt-4">
                    Защита
                  </h3>
                  <div className="grid grid-cols-3 gap-2 text-xs text-gray-500">
                    <span>Всадники</span>
                    <span>Мечники</span>
                    <span>Копейщики</span>
                    <span>{hero.defenseHorseman}</span>
                    <span>{hero.defenseSword}</span>
                    <span>{hero.defenseSpear}</span>
                  </div>

                  {/* <button className="mt-5 w-full text-center py-2 px-4 bg-blue-600 text-white rounded hover:bg-blue-700 transition">
                    Выбрать в армию
                  </button> */}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
