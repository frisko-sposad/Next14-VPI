'use client';

import dynamic from 'next/dynamic';
import type { Hero } from './../../types/types';

const Map = dynamic(() => import('@/components/Map/Map'), {
  ssr: false,
  loading: () => <p className="p-6">Загрузка карты…</p>,
});

export default function MapClient({ heroes }: { heroes: Hero[] }) {
  return <Map heroes={heroes} />;
}
