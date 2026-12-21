'use client';
import React, { useMemo } from 'react';
import {
  unitsData,
  getUnitArenaPrice,
  squadUnitOld,
} from '@/public/database/units-data';
import Header from '@/components/Header/header';
import Table from '@/components/Table/Table';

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
      <Header />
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