'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { Feod, Hero } from './types';

export type HeroFeod = {
  feod_name: string;
  feod_id?: number;
  center_lat?: number;
  center_lng?: number;
};

type HeroLocationItem = {
  hero_id: number;
  feod_id: number | null;
  feod: HeroFeod[] | HeroFeod | null;
};
type House = {
  house: null;
};

type Group = {
  houseName: string;
  heroes: Hero[];
};

// Локальная поправка после успешного сохранения: hero_id -> новое место
type LocationOverride = {
  feod_id: number | null;
  feod_name: string | null;
};

// Таймаут на случай «спящего» Supabase: 30 секунд и сдаемся с понятной ошибкой
const SAVE_TIMEOUT_MS = 30_000;

export default function LocationsTable({
  heroes,
  feods,
}: {
  heroes: Hero[];
  feods: Feod[];
}) {
  const router = useRouter();
  const [savingId, setSavingId] = useState<number | null>(null);
  const [errorId, setErrorId] = useState<number | null>(null);
  const [overrides, setOverrides] = useState<Map<number, LocationOverride>>(
    new Map(),
  );
  const [, startTransition] = useTransition();

  const getHouseName = (hero: Hero): string | null => {
    const raw = hero.houses;
    if (!raw) return null;
    // <-- обращаемся к полю house, а не house_name
    return Array.isArray(raw) ? (raw[0]?.house ?? null) : raw.house;
  };

  const getLocation = (hero: Hero): HeroLocationItem | null => {
    const raw = hero.hero_location;
    if (!raw) return null;
    return Array.isArray(raw) ? (raw[0] ?? null) : raw;
  };

  const getFeodName = (hero: Hero): string | null => {
    const loc = getLocation(hero);
    if (!loc?.feod) return null;
    return Array.isArray(loc.feod)
      ? (loc.feod[0]?.feod_name ?? null)
      : loc.feod.feod_name;
  };

  // Группировка: по названию дома, «Без дома» — всегда в конец
  const groups = useMemo<Group[]>(() => {
    const map = new Map<string, Hero[]>();

    for (const hero of heroes) {
      const name = getHouseName(hero) ?? 'Без дома';
      const bucket = map.get(name);
      if (bucket) bucket.push(hero);
      else map.set(name, [hero]);
    }

    const sorted = [...map.entries()].sort((a, b) => {
      if (a[0] === 'Без дома') return 1;
      if (b[0] === 'Без дома') return -1;
      return a[0].localeCompare(b[0], 'ru');
    });

    return sorted.map(([houseName, groupHeroes]) => ({
      houseName,
      heroes: groupHeroes,
    }));
  }, [heroes]);

  const handleChange = async (heroId: number, feodId: string) => {
    setErrorId(null);
    setSavingId(heroId);

    const newFeodId = feodId === '' ? null : Number(feodId);

    const payload = {
      hero_id: heroId,
      feod_id: newFeodId,
      note: 'Перемещение через админ-панель',
    };

    try {
      const { error } = await createSupabaseBrowserClient()
        .from('hero_location')
        .upsert(payload, { onConflict: 'hero_id' })
        .abortSignal(AbortSignal.timeout(SAVE_TIMEOUT_MS));

      if (error) {
        setErrorId(heroId);
        console.error('Не удалось обновить локацию:', error.message);
        return;
      }

      // Оптимистичное обновление: бейдж сразу показывает новый феод
      const feodName = feods.find((f) => f.id === newFeodId)?.feod_name ?? null;

      setOverrides((prev) => {
        const next = new Map(prev);
        next.set(heroId, { feod_id: newFeodId, feod_name: feodName });
        return next;
      });

      startTransition(() => router.refresh());
    } catch (err) {
      // Сетевая ошибка или таймаут (например, холодный старт Supabase)
      setErrorId(heroId);
      console.error('Ошибка сохранения локации:', err);
    } finally {
      // «Сохраняю…» сбрасывается при любом исходе: успех, ошибка, таймаут
      setSavingId(null);
    }
  };

  if (heroes.length === 0) {
    return <p className="text-gray-600">Героев нет.</p>;
  }

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.houseName}>
          {/* Заголовок дома с разделителем */}
          <div className="flex items-center gap-3 mb-2">
            <h2 className="text-lg font-bold text-gray-900 whitespace-nowrap">
              {group.houseName}
            </h2>
            <span className="text-xs text-gray-400 whitespace-nowrap">
              {group.heroes.length}
            </span>
            <hr className="flex-1 border-t border-gray-200" />
          </div>

          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-gray-200 text-left text-sm text-gray-600">
                <th className="py-2 px-2 min-w-[220px] font-semibold">
                  Персонаж
                </th>
                <th className="py-2 px-2 min-w-[220px] font-semibold">
                  Сейчас находится
                </th>
                <th className="py-2 px-2 min-w-[220px] font-semibold">
                  Переместить в
                </th>
              </tr>
            </thead>
            <tbody>
              {group.heroes.map((hero) => {
                const loc = getLocation(hero);
                const override = overrides.get(hero.id);
                const currentFeodId = override
                  ? override.feod_id
                  : (loc?.feod_id ?? '');
                const currentFeodName = override
                  ? override.feod_name
                  : getFeodName(hero);

                return (
                  <tr
                    key={hero.id}
                    className="border-b border-gray-100 hover:bg-gray-50"
                  >
                    <td className="py-2.5 px-2 font-medium text-gray-900">
                      {hero.hero_name}
                    </td>
                    <td className="py-2.5 px-2">
                      {currentFeodName ? (
                        <>
                          {' '}
                          <span className="px-2.5 py-1 rounded text-xs font-semibold text-white bg-emerald-500 whitespace-nowrap">
                            {currentFeodId} - {currentFeodName}
                          </span>
                        </>
                      ) : (
                        <span className="px-2.5 py-1 rounded text-xs font-semibold text-white bg-gray-400 whitespace-nowrap">
                          Не размещён
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2">
                      <select
                        value={String(currentFeodId)}
                        onChange={(e) => handleChange(hero.id, e.target.value)}
                        disabled={savingId === hero.id}
                        className="border border-gray-300 rounded px-2 py-1.5 text-sm bg-white disabled:opacity-50"
                      >
                        <option value="">— Не размещён —</option>
                        {feods.map((feod) => (
                          <option key={feod.id} value={String(feod.id)}>
                            {feod.id} - {feod.feod_name}
                          </option>
                        ))}
                      </select>
                      {savingId === hero.id && (
                        <span className="ml-2 text-xs text-gray-400">
                          Сохраняю…
                        </span>
                      )}
                      {errorId === hero.id && (
                        <span className="ml-2 text-xs text-red-500">
                          Ошибка сохранения
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
