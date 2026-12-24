'use client';

import { Marker } from 'react-leaflet';
import L from 'leaflet';
import { polygonsData } from './../../public/database/data-polygons';
import { HeroLocationItem } from '@/types/hero';

import { Hero, FeodLocation } from '@/types/types';

type HeroesLayerProps = {
  heroes: Hero[];
};

const SPACING_PX = 22; // вертикальный шаг между персонажами одного феода

// Центр фигуры: среднее по вершинам полигона (сглаженно, но для карты достаточно точно)
const getPolygonCentroid = (feodName: string): [number, number] | null => {
  const poly = polygonsData.find((p) => p.info.name === feodName);
  if (!poly) return null;

  // latlngs могут быть вложенными ([[...]]) — выравниваем в плоский список точек
  const points = (poly.latlngs as unknown[]).flat(Infinity) as {
    lat: number;
    lng: number;
  }[];

  if (points.length === 0) return null;

  const sum = points.reduce(
    (acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }),
    { lat: 0, lng: 0 },
  );
  return [sum.lat / points.length, sum.lng / points.length];
};

const heroIcon = (color: string, name: string, dx: number, dy: number) =>
  L.divIcon({
    html: `
      <div style="
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: ${color};
        border: 2px solid #000;
        box-sizing: border-box;
      "></div>
      <span style="
        position: absolute;
        left: 20px;
        top: -6px;
        white-space: nowrap;
        font-size: 11px;
        font-weight: 600;
        color: #111;
        text-shadow: 1px 1px 0 #fff, -1px 1px 0 #fff, 1px -1px 0 #fff, -1px -1px 0 #fff;
      ">${name}</span>
    `,
    className: '',
    iconSize: [16, 16],
    iconAnchor: [8 - dx, 8 - dy],
  });

const HeroesLayer = ({ heroes }: HeroesLayerProps) => {
  // 1. Группируем героев по феоду и считаем центр фигуры один раз на феод
  const byFeod = new Map<
    string,
    { hero: Hero; feod: FeodLocation; center: [number, number] }[]
  >();

  for (const hero of heroes) {
    const location = Array.isArray(hero.hero_location)
      ? hero.hero_location[0]
      : hero.hero_location;
    if (!location) continue;

    const feod = Array.isArray(location.feod)
      ? location.feod[0]
      : location.feod;
    if (!feod) continue;

    const center: [number, number] | null =
      getPolygonCentroid(feod.feod_name) ??
      (feod.center_lat != null && feod.center_lng != null
        ? [feod.center_lat, feod.center_lng]
        : null);

    if (!center) continue;

    const group = byFeod.get(feod.feod_name) ?? [];
    group.push({ hero, feod, center });
    byFeod.set(feod.feod_name, group);
  }

  // 2. Раскладка сверху вниз: первый герой выше центра, остальные ниже с шагом SPACING_PX
  return (
    <>
      {[...byFeod.values()].map((group) =>
        group.map(({ hero, center }, i) => {
          const house = Array.isArray(hero.houses)
            ? hero.houses[0]
            : hero.houses;
          const color = house?.color ?? '#cccccc';

          const n = group.length;
          const dy = (i - (n - 1) / 2) * SPACING_PX; // <0 — выше центра, >0 — ниже
          const dx = 0;

          return (
            <Marker
              key={hero.id}
              position={center}
              icon={heroIcon(color, hero.hero_name, dx, dy)}
            />
          );
        }),
      )}
    </>
  );
};

export default HeroesLayer;
