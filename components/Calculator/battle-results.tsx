import React from 'react';
import FlankResults from './flank-results';
import { FlankData, ParseData } from '@/function/battle';
import { LogData } from './logs';
import { unitsData, squadUnitOld } from '@/public/database/units-data';

// Исключения для расчёта трофеев:
// 10 — Безупречный, 40 — Волчья Яма, 41 — Деревянный Щит
const NO_SALARY_IDS = new Set([10, 40, 41]);
const NON_HUMAN_IDS = new Set([40, 41]);

// Индексируем базу юнитов из units-data.ts по id
const UNITS_BY_ID: Record<number, squadUnitOld> = {};
for (const group of unitsData) {
  for (const unit of group.subRows) {
    UNITS_BY_ID[unit.id] = unit;
  }
}

export type DrawWinner = 'player1' | 'player2' | null;

interface UnitSummary {
  name: string;
  start: number;
  losses: number;
  alive: number;
}

interface ArmySummary {
  totalStart: number;
  totalLosses: number;
  totalAlive: number;
  byUnit: UnitSummary[];
}

interface TrophiesSummary {
  slaves: number;
  silver: number;
}

function summarizeArmy(player?: FlankData): ArmySummary {
  let totalStart = 0;
  let totalLosses = 0;
  let totalAlive = 0;
  const byUnit: Record<
    string,
    { start: number; losses: number; alive: number }
  > = {};

  if (!player) {
    return { totalStart, totalLosses, totalAlive, byUnit: [] };
  }

  const flanks: (keyof FlankData)[] = ['center', 'right', 'left', 'defence'];

  for (const flankKey of flanks) {
    const rows = player[flankKey];
    if (!Array.isArray(rows)) continue;

    for (const row of rows) {
      const unit = row?.squadUnit;
      if (!unit || !unit.squadNumber) continue;

      const start = Number(unit.squadNumber) || 0;
      const losses = Number(unit.squadLosses) || 0;
      const alive = Number(unit.squadAlive) || 0;

      totalStart += start;
      totalLosses += losses;
      totalAlive += alive;

      const name = unit.name || 'Неизвестный юнит';
      if (!byUnit[name]) {
        byUnit[name] = { start: 0, losses: 0, alive: 0 };
      }
      byUnit[name].start += start;
      byUnit[name].losses += losses;
      byUnit[name].alive += alive;
    }
  }

  return {
    totalStart: Number(totalStart.toFixed(2)),
    totalLosses: Number(totalLosses.toFixed(2)),
    totalAlive: Number(totalAlive.toFixed(2)),
    byUnit: Object.entries(byUnit).map(([name, stats]) => ({
      name,
      start: Number(stats.start.toFixed(2)),
      losses: Number(stats.losses.toFixed(2)),
      alive: Number(stats.alive.toFixed(2)),
    })),
  };
}

function calculateTrophies(loser?: FlankData): TrophiesSummary {
  let rawHumanLosses = 0;
  let totalSilver = 0;

  if (!loser) {
    return { slaves: 0, silver: 0 };
  }

  const statsByUnitId: Record<number, { start: number; alive: number }> = {};
  const flanks: (keyof FlankData)[] = ['center', 'right', 'left', 'defence'];

  for (const flankKey of flanks) {
    const rows = loser[flankKey];
    if (!Array.isArray(rows)) continue;

    for (const row of rows) {
      const unit = row?.squadUnit;
      if (!unit || !unit.squadNumber) continue;

      const start = Number(unit.squadNumber) || 0;
      const alive = Number(unit.squadAlive) || 0;
      if (start <= 0) continue;

      if (!statsByUnitId[unit.id]) {
        statsByUnitId[unit.id] = { start: 0, alive: 0 };
      }
      statsByUnitId[unit.id].start += start;
      statsByUnitId[unit.id].alive += alive;
    }
  }

  for (const [idStr, stats] of Object.entries(statsByUnitId)) {
    const unitId = Number(idStr);
    const baseUnit = UNITS_BY_ID[unitId];
    if (!baseUnit) continue;

    // Для рабов суммируем точные потери всех людей (без щитов и ям)
    const rawLosses = Math.max(0, stats.start - stats.alive);
    if (!NON_HUMAN_IDS.has(unitId)) {
      rawHumanLosses += rawLosses;
    }

    // Для серебра округляем выживших вверх до целого
    const wholeAlive = Math.ceil(stats.alive);
    const wholeLosses = Math.max(0, stats.start - wholeAlive);
    if (wholeLosses <= 0) continue;

    const resourcesCost =
      (baseUnit.iron || 0) +
      (baseUnit.tree || 0) +
      (baseUnit.skins || 0) +
      (baseUnit.horses || 0);

    const salary = NO_SALARY_IDS.has(unitId) ? 0 : baseUnit.price || 0;
    const silverPerUnit = resourcesCost + salary / 2;

    totalSilver += wholeLosses * silverPerUnit;
  }

  const cleanHumanLosses = Number(rawHumanLosses.toFixed(2));

  return {
    slaves: Math.ceil(cleanHumanLosses / 2),
    silver: Math.floor(totalSilver),
  };
}

const PlayerSummaryCard = ({
  title,
  summary,
}: {
  title: string;
  summary: ArmySummary;
}) => (
  <div className="w-full max-w-md rounded-lg border border-gray-700 bg-gray-800/60 p-4 text-sm text-gray-200">
    <h3 className="mb-3 text-center text-base font-bold text-white">{title}</h3>
    <div className="mb-3 grid grid-cols-3 gap-2 rounded bg-gray-900/70 p-2 text-center">
      <div>
        <div className="text-xs text-gray-400">Было</div>
        <div className="font-semibold text-white">{summary.totalStart}</div>
      </div>
      <div>
        <div className="text-xs text-gray-400">Потери</div>
        <div className="font-semibold text-red-400">-{summary.totalLosses}</div>
      </div>
      <div>
        <div className="text-xs text-gray-400">Выжило</div>
        <div className="font-semibold text-green-400">{summary.totalAlive}</div>
      </div>
    </div>

    {summary.byUnit.length > 0 && (
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-gray-700 text-gray-400">
            <th className="py-1">Юнит</th>
            <th className="py-1 text-right">Было</th>
            <th className="py-1 text-right">Потери</th>
            <th className="py-1 text-right">Выжило</th>
          </tr>
        </thead>
        <tbody>
          {summary.byUnit.map((unit) => (
            <tr key={unit.name} className="border-b border-gray-700/50">
              <td className="py-1 font-medium text-gray-100">{unit.name}</td>
              <td className="py-1 text-right">{unit.start}</td>
              <td className="py-1 text-right text-red-400">-{unit.losses}</td>
              <td className="py-1 text-right text-green-400">{unit.alive}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )}
  </div>
);

const BattleResults = ({
  resultBattleData: { player1, player2 },
  logsData = [],
  drawWinner = null,
}: {
  resultBattleData: ParseData;
  logsData?: LogData[];
  drawWinner?: DrawWinner;
}) => {
  const hasData = Boolean(player1 && player2);
  const summary1 = summarizeArmy(player1);
  const summary2 = summarizeArmy(player2);

  const victoryLog = logsData?.find(
    (item) =>
      item.status?.includes('Победа игрока 1') ||
      item.status?.includes('Победа игрока 2'),
  );

  const isDraw = hasData && logsData.length > 0 && !victoryLog;

  let winnerLabel = '';
  let trophies: TrophiesSummary | null = null;

  if (victoryLog?.status?.includes('Победа игрока 1')) {
    winnerLabel = 'Игрок 1';
    trophies = calculateTrophies(player2);
  } else if (victoryLog?.status?.includes('Победа игрока 2')) {
    winnerLabel = 'Игрок 2';
    trophies = calculateTrophies(player1);
  } else if (isDraw && drawWinner === 'player1') {
    winnerLabel = 'Игрок 1 — победа при ничьей';
    trophies = calculateTrophies(player2);
  } else if (isDraw && drawWinner === 'player2') {
    winnerLabel = 'Игрок 2 — победа при ничьей';
    trophies = calculateTrophies(player1);
  }

  return (
    <div>
      <div className="flex items-center justify-center">
        <span className="pt-10 flex justify-center text-gray-600 font-semibold">
          Результаты боя
        </span>
      </div>

      {hasData && trophies && (
        <div className="mx-auto mt-4 max-w-md rounded-lg border-2 border-amber-500 bg-amber-100 p-4 text-center shadow-sm">
          <div className="text-sm font-bold uppercase tracking-wide text-amber-900">
            Трофеи победителя ({winnerLabel})
          </div>
          <div className="mt-2 flex justify-center gap-8 text-xl font-bold text-gray-900">
            <div>
              <span className="text-amber-700">{trophies.silver}</span>{' '}
              <span className="text-sm font-medium text-gray-700">серебра</span>
            </div>
            <div>
              <span className="text-amber-700">{trophies.slaves}</span>{' '}
              <span className="text-sm font-medium text-gray-700">рабов</span>
            </div>
          </div>
        </div>
      )}

      {hasData && (
        <div className="mx-auto mt-4 flex max-w-4xl flex-wrap justify-center gap-6 px-4">
          <PlayerSummaryCard
            title="Игрок 1 — Сумма потерь"
            summary={summary1}
          />
          <PlayerSummaryCard
            title="Игрок 2 — Сумма потерь"
            summary={summary2}
          />
        </div>
      )}

      <div className="flex items-center justify-center">
        <div className="p-4">
          <span className="pt-4 flex justify-center text-gray-300">
            Правый фланг
          </span>
          <FlankResults flank={player1?.right} />
          <span className="pt-4 flex justify-center text-gray-300">Тыл</span>
          <FlankResults flank={player1?.defence} />
          <span className="pt-4 flex justify-center text-gray-300">
            Левый Фланг
          </span>
          <FlankResults flank={player1?.left} />
        </div>
        <div className="p-4">
          <span className="pt-4 flex justify-center text-gray-300">Центр</span>
          <FlankResults flank={player1?.center} />
        </div>
        <div className="p-4 pl-24">
          <span className="pt-4 flex justify-center text-gray-300">Центр</span>
          <FlankResults flank={player2?.center} />
        </div>
        <div className="p-4">
          <span className="pt-4 flex justify-center text-gray-300">
            Правый фланг
          </span>
          <FlankResults flank={player2?.right} />
          <span className="pt-4 flex justify-center text-gray-300">Тыл</span>
          <FlankResults flank={player2?.defence} />
          <span className="pt-4 flex justify-center text-gray-300">
            Левый Фланг
          </span>
          <FlankResults flank={player2?.left} />
        </div>
      </div>
    </div>
  );
};

export default BattleResults;
