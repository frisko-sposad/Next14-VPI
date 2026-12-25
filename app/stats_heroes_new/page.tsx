'use client';

import Link from 'next/link';
import StatsCards from '@/components/StatsCards/StatsCards';

const StatsMobilePage = () => (
  <>
    <nav className="flex justify-center gap-2 pt-4">
      <Link
        href="/stats"
        className="px-4 py-1.5 rounded-full text-sm border border-gray-300 text-gray-600"
      >
        Таблица
      </Link>
      <span className="px-4 py-1.5 rounded-full text-sm bg-gray-900 text-white">
        Карточки
      </span>
    </nav>
    <StatsCards />
  </>
);

export default StatsMobilePage;
