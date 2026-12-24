// components/Map/MapWrapper.tsx
'use client';

import dynamic from 'next/dynamic';

import type { Hero } from '@/types/types';

export type Feod = {
  id: number;
  feod_name: string;
  center_lat: number;
  center_lng: number;
};

const Map = dynamic(() => import('./Map'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-gray-400">
      Загружаю карту…
    </div>
  ),
});

export default function MapWrapper({ heroes }: { heroes: Hero[] }) {
  return <Map heroes={heroes} />;
}
