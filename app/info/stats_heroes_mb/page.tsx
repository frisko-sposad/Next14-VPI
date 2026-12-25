'use client';

import Link from 'next/link';
import StatsCards from '@/components/StatsCards/StatsCards';

const StatsMobilePage = () => (
  <>
    <nav className="flex justify-center gap-2 pt-4">
      <span className="px-4 py-1.5 rounded-full text-sm bg-gray-900 text-white">
        Мобильная версия
      </span>
      <Link
        href="/info/stats_heroes"
        className="px-4 py-1.5 rounded-full text-sm border border-gray-300 text-gray-600"
      >
        Таблица
      </Link>
    </nav>
    <StatsCards />
  </>
);

export default StatsMobilePage;
