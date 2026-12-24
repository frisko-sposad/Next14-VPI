import type { JSX } from 'react';
import { memo, useState } from 'react';

export interface LogData {
  round: number;
  alive1: number;
  alive2: number;
  losses1: number;
  losses2: number;
  name1: string;
  name2: string;
  flankRow1: number;
  flankRow2: number;
  flankName1: string;
  flankName2: string;
  status: string;
  row1: number;
  row2: number;
  number1: number;
  number2: number;
  ready1: boolean;
  ready2: boolean;
}

type Data = Record<string, LogData[]>;

export function Logs({ logsData }: Data): JSX.Element {
  const [showDetails, setShowDetails] = useState(true);

  const victoryLog = logsData?.find(
    (item) =>
      item.status?.includes('Победа игрока 1') ||
      item.status?.includes('Победа игрока 2'),
  );

  const lastRound =
    victoryLog?.round ?? logsData?.[logsData.length - 1]?.round ?? 0;

  let winnerText = 'Ничья / Бой не завершён за 50 раундов';
  let winnerStyle = 'border-2 border-gray-400 bg-gray-100 text-gray-800';
  let victoryReason = '';

  if (victoryLog?.status?.includes('Победа игрока 1')) {
    winnerText = 'Победа Игрока 1';
    winnerStyle = 'border-2 border-green-600 bg-green-100 text-green-900';
    victoryReason = victoryLog.status.includes('реверс')
      ? 'Прорыв с фланга (реверс)'
      : 'Прорыв по центру';
  } else if (victoryLog?.status?.includes('Победа игрока 2')) {
    winnerText = 'Победа Игрока 2';
    winnerStyle = 'border-2 border-blue-600 bg-blue-100 text-blue-900';
    victoryReason = victoryLog.status.includes('реверс')
      ? 'Прорыв с фланга (реверс)'
      : 'Прорыв по центру';
  }

  const logs = logsData?.map((round: LogData, index: number) => {
    const {
      round: roundNumber,
      alive1,
      alive2,
      losses1,
      losses2,
      name1,
      name2,
      flankName1,
      flankName2,
      status,
      row1,
      row2,
      number1,
      number2,
      ready1,
      ready2,
    } = round;

    const isVictory = status?.includes('Победа');
    const isRetreat =
      status?.includes('отступают') || status?.includes('Численный перевес');
    const isEmpty = status?.includes('не обнаружено');

    let rowClass = 'py-1 px-2 text-sm text-gray-900';
    if (isVictory) {
      rowClass =
        'py-1 px-2 text-sm bg-green-100 border border-green-400 font-bold text-green-950 rounded';
    } else if (isRetreat) {
      rowClass =
        'py-1 px-2 text-sm bg-amber-100 border border-amber-300 font-medium text-amber-950 rounded';
    } else if (isEmpty) {
      rowClass = 'py-0.5 px-2 text-sm text-gray-400';
    }

    return (
      <div key={`${roundNumber}-${index}`} className={rowClass}>
        <span className="pr-2 font-semibold">{roundNumber}</span>
        <span className="pr-2">{flankName1}1</span>
        <span className="pr-2">ряд{row1 + 1}</span>
        <span className="pr-2"> x </span>
        <span className="pr-2">{flankName2}2</span>
        <span className="pr-10">ряд{row2 + 1}</span>
        {number1 !== 0 && (
          <span className="pr-2">
            {name1}
            {ready1 ? '(+)' : '(-)'}
          </span>
        )}
        {number1 ? (
          <span className="pr-2">{number1}</span>
        ) : (
          <span className="pr-2">Не задано</span>
        )}
        <span className="pr-2"> x </span>
        {number2 !== 0 && (
          <span className="pr-2">
            {name2}
            {ready2 ? '(+)' : '(-)'}
          </span>
        )}
        {number2 ? (
          <span className="pr-2">{number2}</span>
        ) : (
          <span className="pr-2">Не задано</span>
        )}

        {number1 !== 0 && number2 !== 0 && (
          <>
            <span className="pr-2">Потери:</span>
            <span className="pr-2">{losses1}</span>
            <span className="pr-2"> x </span>
            <span className="pr-2">{losses2}</span>
          </>
        )}
        {number1 !== 0 && number2 !== 0 && (
          <>
            <span className="pr-2">Выжившие:</span>
            <span className="pr-2">{alive1}</span>
            <span className="pr-2"> x </span>
            <span className="pr-2">{alive2}</span>
          </>
        )}

        <span className="pr-2 font-semibold text-red-600">Статус:</span>
        <span className="pr-2">{status}</span>
      </div>
    );
  });

  return (
    <div className="mx-auto my-6 max-w-6xl px-4">
      <div
        className={`mb-4 rounded-lg p-4 text-center shadow-sm ${winnerStyle}`}
      >
        <div className="text-xl font-bold">{winnerText}</div>
        <div className="mt-1 text-sm font-medium opacity-90">
          {victoryReason ? `${victoryReason} • ` : ''}
          Раундов: {lastRound}
        </div>
      </div>

      <div className="mb-3 flex justify-center">
        <button
          type="button"
          onClick={() => setShowDetails((prev) => !prev)}
          className="rounded-md bg-gray-800 px-4 py-1.5 text-sm font-medium text-white hover:bg-gray-700"
        >
          {showDetails ? 'Скрыть детальный лог' : 'Показать детальный лог'}
        </button>
      </div>

      {showDetails && <div className="space-y-1 font-mono">{logs}</div>}
    </div>
  );
}

export default memo(Logs);
