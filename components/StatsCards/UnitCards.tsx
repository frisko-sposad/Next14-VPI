'use client';

import React, { useMemo, useState } from 'react';
import {
  unitsData,
  getUnitArenaPrice,
  squadUnitOld,
  Weapon,
} from '@/public/database/units-data';

type UnitRow = Omit<
  squadUnitOld,
  | 'attack'
  | 'distanceAttack'
  | 'health'
  | 'morality'
  | 'size'
  | 'price'
  | 'attackHorseman'
  | 'attackSwordsman'
  | 'attackSpearman'
  | 'defenseHorseman'
  | 'defenseSword'
  | 'defenseSpear'
  | 'iron'
  | 'tree'
  | 'skins'
  | 'horses'
> & {
  attack?: number;
  distanceAttack?: number;
  health?: number;
  morality?: number;
  size?: number;
  price?: number;
  attackHorseman?: number;
  attackSwordsman?: number;
  attackSpearman?: number;
  defenseHorseman?: number;
  defenseSword?: number;
  defenseSpear?: number;
  iron?: number;
  tree?: number;
  skins?: number;
  horses?: number;
  arenaPrice?: number;
  subRows?: UnitRow[];
};

type UnitGroup = {
  title: string;
  units: UnitRow[];
};

// Та же разбивка на армии, что в таблицах
const buildGroups = (data: UnitRow[]): UnitGroup[] => {
  const groups: UnitGroup[] = [];

  if (data[0]?.subRows?.length) {
    // у конницы первая запись техническая (id: 0) — пропускаем
    groups.push({ title: 'Конница', units: data[0].subRows.slice(1) });
  }
  if (data[1]?.subRows?.length) {
    groups.push({ title: 'Пехота', units: data[1].subRows });
  }
  if (data[2]?.subRows?.length) {
    groups.push({ title: 'Корабли', units: data[2].subRows });
  }

  return groups;
};

const BonusRow = ({ label, value }: { label: string; value?: number }) => (
  <div className="flex justify-between py-1 border-b border-gray-100 last:border-0">
    <span className="text-sm text-gray-600">{label}</span>
    <span className="text-sm font-semibold text-gray-900">{value ?? '—'}</span>
  </div>
);

const UnitCard = ({ unit }: { unit: UnitRow }) => {
  const arenaPrice = unit.arenaPrice ?? getUnitArenaPrice(unit as squadUnitOld);

  return (
    <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
      <div className="flex items-baseline gap-2 px-4 py-2.5 bg-gray-50 border-b border-gray-200">
        <span className="text-xs text-gray-400">#{unit.id ?? '—'}</span>
        <h3 className="text-base font-bold text-gray-900">
          {unit.name ?? '—'}
        </h3>
        {unit.weapon == 0 ? (
          <span className="ml-auto text-xs text-blue-700 whitespace-nowrap">
            Оружие: Меч
          </span>
        ) : (
          <span className="ml-auto text-xs text-blue-700 whitespace-nowrap">
            Оружие: Копьё
          </span>
        )}
      </div>

      <div className="px-4 py-2 space-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
            Характеристики
          </p>
          <BonusRow label="Атака" value={unit.attack} />
          <BonusRow label="Дальняя атака" value={unit.distanceAttack} />
          <BonusRow label="Здоровье" value={unit.health} />
          <BonusRow label="Мораль" value={unit.morality} />
          <BonusRow label="Размер (вес)" value={unit.size} />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
            Бонус в атаке по
          </p>
          <BonusRow label="Всадникам" value={unit.attackHorseman} />
          <BonusRow label="Мечникам" value={unit.attackSwordsman} />
          <BonusRow label="Копейщикам" value={unit.attackSpearman} />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
            Бонус в тылу по
          </p>
          <BonusRow label="Всадникам" value={unit.defenseHorseman} />
          <BonusRow label="Мечникам" value={unit.defenseSword} />
          <BonusRow label="Копейщикам" value={unit.defenseSpear} />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
            Стоимость найма
          </p>
          <BonusRow label="Железо" value={unit.iron} />
          <BonusRow label="Дерево" value={unit.tree} />
          <BonusRow label="Кожа" value={unit.skins} />
          <BonusRow label="Лошадь" value={unit.horses} />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
            Содержание
          </p>
          <BonusRow label="Жалование (в ход)" value={unit.price} />
          <BonusRow label="Оценка солдата" value={arenaPrice} />
        </div>
      </div>
    </div>
  );
};

const UnitCards = () => {
  const data = useMemo(() => unitsData as unknown as UnitRow[], []);
  const groups = useMemo(() => buildGroups(data), [data]);
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());

  const toggleGroup = (title: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  };

  return (
    <div className="max-w-md mx-auto px-3 py-4 space-y-4">
      {groups.map((group) => {
        const title = group.title;
        const isOpen = openGroups.has(title);

        return (
          <section key={title}>
            <button
              onClick={() => toggleGroup(title)}
              className="w-full flex items-center justify-between px-4 py-2.5 rounded-lg bg-gray-100 active:bg-gray-200"
            >
              <span className="text-sm font-bold text-gray-900">{title}</span>
              <span className="text-sm text-gray-500">
                {group.units.length} {isOpen ? '−' : '+'}
              </span>
            </button>
            {isOpen && (
              <div className="mt-2 space-y-3">
                {group.units.map((unit, ui) => (
                  <UnitCard key={unit.id ?? ui} unit={unit} />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
};

export default UnitCards;
