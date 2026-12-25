'use client';
import React, { useMemo } from 'react';
import {
  unitsData,
  getUnitArenaPrice,
  squadUnitOld,
} from '@/public/database/units-data';
import Table from '@/components/Table/Table';
import Link from 'next/link';

/**
 * Страница «Цены юнитов» с добавленным столбцом «Оценка солдата» для режима Арены.
 */
const StatsTable = () => {
  const dataUnits = useMemo(() => unitsData, []);

  // Добавляем расчётную оценку солдата к каждому юниту конницы (пропускаем техническую запись id: 0)
  const horseArmy = useMemo(
    () =>
      dataUnits[0].subRows.slice(1).map((unit: squadUnitOld) => ({
        ...unit,
        arenaPrice: getUnitArenaPrice(unit),
      })),
    [dataUnits],
  );

  // Добавляем расчётную оценку солдата к каждому юниту пехоты
  const footArmy = useMemo(
    () =>
      dataUnits[1].subRows.map((unit: squadUnitOld) => ({
        ...unit,
        arenaPrice: getUnitArenaPrice(unit),
      })),
    [dataUnits],
  );

  // Описание колонок таблицы
  const columnsUnits = useMemo(
    () => [
      {
        Header: 'id',
        accessor: 'id',
      },
      {
        Header: 'Тип Юнита',
        accessor: 'name',
      },
      {
        Header: 'Железо',
        accessor: 'iron',
      },
      {
        Header: 'Дерево',
        accessor: 'tree',
      },
      {
        Header: 'Кожа',
        accessor: 'skins',
      },
      {
        Header: 'Лошадь',
        accessor: 'horses',
      },
      {
        Header: 'Жалование(в ход)',
        accessor: 'price',
      },
      {
        Header: 'Оценка солдата',
        accessor: 'arenaPrice',
      },
    ],
    [],
  );

  return (
    <>
      <nav className="flex justify-center gap-2 pt-4">
        <Link
          href="/info/stats_units"
          className="px-4 py-1.5 rounded-full text-sm border border-gray-300 text-gray-600"
        >
          Таблица параметры
        </Link>
        <span className="px-4 py-1.5 rounded-full text-sm bg-gray-900 text-white">
          Таблица цены
        </span>
        <Link
          href="/info/stats_units_mb"
          className="px-4 py-1.5 rounded-full text-sm border border-gray-300 text-gray-600"
        >
          Карточки
        </Link>
      </nav>
      <div className="flex justify-center">
        <div className="flex-col">
          <div className="pt-5">
            <Table columns={columnsUnits} data={horseArmy} />
            <br />
            <Table columns={columnsUnits} data={footArmy} />
          </div>
        </div>
      </div>
    </>
  );
};

export default StatsTable;
