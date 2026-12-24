'use client';
import Table from '@/components/Table/Table';
import { polygonsData } from '@/public/database/data-polygons';
import { useMemo } from 'react';

const StatsTable = () => {
  const data = useMemo(
    () =>
      polygonsData.map((el) => {
        // Средний центр полигона
        let latSum = 0;
        let lngSum = 0;
        for (const p of el.latlngs) {
          latSum += p.lat;
          lngSum += p.lng;
        }
        const centerLat = latSum / el.latlngs.length;
        const centerLng = lngSum / el.latlngs.length;

        // Границы в JSON-формате: [{"lat":..., "lng":...}, ...]
        const bordersJson = JSON.stringify(
          el.latlngs.map((p) => ({
            lat: Number(p.lat.toFixed(3)),
            lng: Number(p.lng.toFixed(3)),
          })),
          null,
          2, // отступы, как в твоём примере
        );

        const populationLimit =
          el.info.limits.mines +
          el.info.limits.forest +
          el.info.limits.skins +
          el.info.limits.horses +
          el.info.limits.food;

        return {
          id: el.id,
          center: `${centerLat.toFixed(2)}, ${centerLng.toFixed(2)}`,
          borders: bordersJson,
          name: el.info.name,
          minesLimits: el.info.limits.mines,
          forestLimits: el.info.limits.forest,
          skinsLimits: el.info.limits.skins,
          horsesLimits: el.info.limits.horses,
          foodLimits: el.info.limits.food,
          owner: el.info.owner,
          religion: el.info.religion,
          populationLimit,
        };
      }),
    [],
  );

  const columnsHeroes = useMemo(
    () => [
      { Header: 'id', accessor: 'id' },
      { Header: 'Название', accessor: 'name' },
      // { Header: 'Центр', accessor: 'center' },
      // {
      //   Header: 'Границы (координаты)',
      //   accessor: 'borders',
      //   // Опционально: если в Table есть Cell — можно добавить tooltip или скролл
      // },
      { Header: 'Шахты', accessor: 'minesLimits' },
      { Header: 'Лес', accessor: 'forestLimits' },
      { Header: 'Скот', accessor: 'skinsLimits' },
      { Header: 'Лошади', accessor: 'horsesLimits' },
      { Header: 'Поля', accessor: 'foodLimits' },
      { Header: 'Религия', accessor: 'religion' },
      { Header: 'Владелец', accessor: 'owner' },
      { Header: 'Персонажей (лимит)', accessor: 'populationLimit' },
    ],
    [],
  );

  return (
    <div className="flex justify-center">
      <div className="flex-col">
        <div className="pt-5">
          <div className="flex justify-center">
            Лимиты на ресурсы (сколько максимум рабочих можно послать на добычу)
          </div>
          <br />
          <Table columns={columnsHeroes} data={data} />
        </div>
      </div>
    </div>
  );
};

export default StatsTable;
