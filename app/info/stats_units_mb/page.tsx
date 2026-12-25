'use client';

import Link from 'next/link';
import UnitCards from '@/components/StatsCards/UnitCards';

const UnitsMobilePage = () => (
  <>
    <nav className="flex justify-center gap-2 pt-4">
      <Link
        href="/info/stats_units"
        className="px-4 py-1.5 rounded-full text-sm border border-gray-300 text-gray-600"
      >
        Таблица параметры
      </Link>
      <Link
        href="/info/price_units"
        className="px-4 py-1.5 rounded-full text-sm border border-gray-300 text-gray-600"
      >
        Таблица цены
      </Link>
      <span className="px-4 py-1.5 rounded-full text-sm bg-gray-900 text-white">
        Карточки
      </span>
    </nav>
    <UnitCards />
  </>
);

export default UnitsMobilePage;
