// components/Map/HeroesLayer.tsx
'use client';

import { useEffect, useMemo, useState } from 'react';
import { CircleMarker, LayerGroup, Popup, Tooltip } from 'react-leaflet';
import { supabase } from '@/lib/supabase';

type HeroLocationFeod = {
  feod_name: string;
  center_lat: number;
  center_lng: number;
};

type HeroOnMap = {
  id: number;
  heroName: string;
  hero_location: { feod: HeroLocationFeod | null }[];
};

const DEFAULT_COLOR = '#3b82f6';

const offsetPosition = (
  center: { lat: number; lng: number },
  index: number,
  total: number,
  radius = 0.2,
): [number, number] => {
  if (total === 1) return [center.lat, center.lng];
  const angle = (2 * Math.PI * index) / total - Math.PI / 2;
  const dLat = radius * Math.cos(angle);
  const dLng =
    (radius * Math.sin(angle)) / Math.cos((center.lat * Math.PI) / 180);
  return [center.lat + dLat, center.lng + dLng];
};

export default function HeroesLayer() {
  const [heroes, setHeroes] = useState<HeroOnMap[]>([]);
  // Вот эта строка была причиной ошибки — состояние цвета
  const [color, setColor] = useState<string>(DEFAULT_COLOR);

  useEffect(() => {
    const load = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        setHeroes([]);
        return;
      }

      // 1. Получаем цвет игрока
      const { data: playerData } = await supabase
        .from('players')
        .select('color')
        .eq('id', session.user.id)
        .single();

      // Если цвета нет (новый игрок), ставим дефолтный
      setColor(playerData?.color ?? DEFAULT_COLOR);

      // 2. Получаем героев
      const { data, error } = await supabase
        .from('heroes')
        .select(
          `id, heroName,
           hero_location (
             feod:feod_id (feod_name, center_lat, center_lng)
           )`,
        )
        .eq('player_id', session.user.id)
        .is('hero_location.left_at', null);

      if (error) {
        console.error('Ошибка загрузки героев на карту:', error);
        setHeroes([]);
      } else {
        setHeroes((data ?? []) as unknown as HeroOnMap[]);
      }
    };
    load();
  }, []);

  const markers = useMemo(() => {
    const groups = new Map<
      string,
      { hero: HeroOnMap; feod: HeroLocationFeod }[]
    >();

    heroes.forEach((hero) => {
      const feod = hero.hero_location?.[0]?.feod;
      if (!feod) return;

      const key = `${feod.feod_name}`;
      const group = groups.get(key) ?? [];
      group.push({ hero, feod });
      groups.set(key, group);
    });

    const result: {
      heroId: number;
      name: string;
      pos: [number, number];
      feodName: string;
    }[] = [];

    groups.forEach((group) => {
      const { feod } = group[0];
      group.forEach((g, i) => {
        result.push({
          heroId: g.hero.id,
          name: g.hero.heroName,
          pos: offsetPosition(
            { lat: feod.center_lat, lng: feod.center_lng },
            i,
            group.length,
          ),
          feodName: feod.feod_name,
        });
      });
    });

    return result;
  }, [heroes]);

  return (
    <LayerGroup>
      {markers.map((m) => (
        <CircleMarker
          key={m.heroId}
          center={m.pos}
          radius={7}
          pathOptions={{
            color: '#000',
            fillColor: color,
            fillOpacity: 1,
            weight: 2,
          }}
        >
          <Tooltip
            direction="right"
            permanent
            offset={[4, 0]}
            className="hero-tooltip"
          >
            <span style={{ borderLeft: `3px solid ${color}`, paddingLeft: 3 }}>
              {m.name}
            </span>
          </Tooltip>
          <Popup>
            <b>{m.name}</b>
            <br />
            Феод: {m.feodName}
          </Popup>
        </CircleMarker>
      ))}
    </LayerGroup>
  );
}
