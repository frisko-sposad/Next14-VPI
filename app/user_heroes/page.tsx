// app/heroes/page.tsx — без 'use client'!
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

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

type PlayerInfo = {
  login: string;
  role: 'player' | 'admin';
  house_id?: number;
  houses: { house: string }[] | null;
};

export const dynamic = 'force-dynamic';

export default async function HeroesPage() {
  const supabase = await createSupabaseServerClient();

  const { data: authData } = await supabase.auth.getUser();
  const user = authData?.user;

  if (!user) {
    redirect('/login');
  }

  // Получаем данные игрока: login, role, house_id
  const { data: player, error: playerError } = await supabase
    .from('players')
    .select('login, role, house_id, houses ( house )')
    .eq('id', user.id)
    .single();

  if (playerError || !player) {
    // Если нет строки в players — либо пользователь не создан, либо не прошёл регистрацию
    redirect('/login');
  }

  // Формируем запрос на героев: локация теперь одна строка на героя,
  // без истории перемещений и фильтров по времени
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

  query =
    player.role === 'admin' ? query : query.eq('house_id', player.house_id);

  const { data: heroes, error } = await query.order('hero_name');

  return (
    <>
      <main className="p-6 max-w-4xl mx-auto">
        {/* Блок с данными игрока — сразу видно, кто авторизован */}
        <div className="mb-8 p-4 bg-gray-50 border border-gray-200 rounded-lg">
          <h2 className="text-xl font-bold text-gray-900">Персонажи дома</h2>
          <div className="mt-2 text-sm text-gray-600">
            <span className="font-medium text-gray-800">{player.login}</span>{' '}
            {player.role === 'admin' ? (
              <span className="ml-2 px-2 py-0.5 bg-amber-100 text-amber-700 rounded text-xs font-semibold">
                Администратор
              </span>
            ) : (
              <span className="ml-2 px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded text-xs font-semibold">
                Игрок
              </span>
            )}
          </div>
          {player.houses?.[0]?.house && (
            <div className="mt-1 text-sm text-gray-500">
              Привязан к дому:{' '}
              <span className="font-semibold text-gray-800">
                {player.houses[0].house}
              </span>
            </div>
          )}
        </div>

        <h1 className="text-2xl font-bold mb-6">Персонажи</h1>

        {error && (
          <p className="text-sm text-red-500 mb-4">
            Не удалось загрузить героев: {error.message}
          </p>
        )}

        {!error && (heroes ?? []).length === 0 ? (
          <p className="text-gray-600">
            У вас пока нет героев. Обратитесь к распорядителю дома, чтобы
            получить первого.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {(heroes ?? []).map((hero) => {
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
}
