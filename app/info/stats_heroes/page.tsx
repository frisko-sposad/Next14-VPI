'use client';
import React, { useMemo } from 'react';
import { heroesData } from '@/public/database/heroes-data';
import Table from '@/components/Table/Table';
import Link from 'next/link';

const StatsTable = () => {
  const dataHeroes = useMemo(() => heroesData, []);

  const columnsHeroes = useMemo(
    () => [
      {
        id: 'expander',
        Header: '',
        Cell: ({ row }: any) =>
          row.canExpand ? (
            <span
              {...row.getToggleRowExpandedProps({
                style: {
                  paddingLeft: `${row.depth * 2}rem`,
                },
              })}
            >
              {row.isExpanded ? '-' : '+'}
            </span>
          ) : null,
      },
      {
        Header: 'id',
        accessor: 'id',
      },
      {
        Header: 'Командир',
        accessor: 'heroName',
      },

      {
        Header: 'Постоянный бонус',
        columns: [
          {
            Header: 'Атака',
            accessor: 'attackBonus',
          },
          {
            Header: 'Здоровье',
            accessor: 'healthBonus',
          },
          {
            Header: 'Мораль',
            accessor: 'moralityBonus',
          },
        ],
      },
      {
        Header: 'Бонус в Атаке по',
        columns: [
          {
            Header: 'Всадникам',
            accessor: 'attackHorseman',
          },
          {
            Header: 'Мечниками',
            accessor: 'attackSwordsman',
          },
          {
            Header: 'Копейщикам',
            accessor: 'attackSpearman',
          },
        ],
      },
      {
        Header: 'Бонус в тылу по',
        columns: [
          {
            Header: 'Всадникам',
            accessor: 'defenseHorseman',
          },
          {
            Header: 'Мечникам',
            accessor: 'defenseSword',
          },
          {
            Header: 'Копейщикам',
            accessor: 'defenseSpear',
          },
        ],
      },
    ],
    [],
  );

  return (
    <>
      {' '}
      <nav className="flex justify-center gap-2 pt-4">
        <Link
          href="/info/stats_heroes_mb"
          className="px-4 py-1.5 rounded-full text-sm border border-gray-300 text-gray-600"
        >
          Мобильная версия
        </Link>
        <span className="px-4 py-1.5 rounded-full text-sm bg-gray-900 text-white">
          Таблица
        </span>
      </nav>
      <div className="flex justify-center">
        <div className="flex-col">
          <div className="pt-5">
            <Table columns={columnsHeroes} data={dataHeroes} />
          </div>
        </div>
      </div>
    </>
  );
};

export default StatsTable;
