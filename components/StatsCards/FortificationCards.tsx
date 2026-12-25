'use client';

import React, { useMemo, useState } from 'react';
import { fortificationData } from '@/public/database/fortification-data';

type FortificationRow = {
  id?: number | string;
  fortificationName: string;
  attackBonus?: number;
  healthBonus?: number;
  moralityBonus?: number;
  defenseSword?: number;
  defenseSpear?: number;
  bonusTaxes?: number;
  bonusPopulation?: number;
  bonusSlave?: number;
  tree?: number;
  price?: number;
  subRows?: FortificationRow[];
};

type Group = {
  title: string | null;
  items: FortificationRow[];
};

const buildGroups = (data: FortificationRow[]): Group[] => {
  const groups: Group[] = [];
  let flat: FortificationRow[] = [];

  const flush = () => {
    if (flat.length) {
      groups.push({ title: null, items: flat });
      flat = [];
    }
  };

  for (const item of data) {
    if (item.subRows?.length) {
      flush();
      groups.push({ title: item.fortificationName, items: item.subRows });
    } else {
      flat.push(item);
    }
  }
  flush();
  return groups;
};

const BonusRow = ({ label, value }: { label: string; value?: number }) => (
  <div className="flex justify-between py-1 border-b border-gray-100 last:border-0">
    <span className="text-sm text-gray-600">{label}</span>
    <span className="text-sm font-semibold text-gray-900">{value ?? '—'}</span>
  </div>
);

const FortificationCard = ({ item }: { item: FortificationRow }) => (
  <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
    <div className="flex items-baseline gap-2 px-4 py-2.5 bg-gray-50 border-b border-gray-200">
      <span className="text-xs text-gray-400">#{item.id ?? '—'}</span>
      <h3 className="text-base font-bold text-gray-900">
        {item.fortificationName}
      </h3>
    </div>

    <div className="px-4 py-2 space-y-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
          Бонусы
        </p>
        <BonusRow label="Атака" value={item.attackBonus} />
        <BonusRow label="Здоровье" value={item.healthBonus} />
        <BonusRow label="Мораль" value={item.moralityBonus} />
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
          Бонус в тылу по
        </p>
        <BonusRow label="Мечникам" value={item.defenseSword} />
        <BonusRow label="Копейщикам" value={item.defenseSpear} />
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
          Экономические бонусы
        </p>
        <BonusRow label="Налоги" value={item.bonusTaxes} />
        <BonusRow label="Рост населения" value={item.bonusPopulation} />
        <BonusRow label="Добыча рабами" value={item.bonusSlave} />
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
          Цена постройки
        </p>
        <BonusRow label="Дерево" value={item.tree} />
        <BonusRow label="Серебро" value={item.price} />
      </div>
    </div>
  </div>
);

const FortificationCards = () => {
  const data = useMemo(() => fortificationData as FortificationRow[], []);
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
      {groups.map((group, gi) => {
        const title = group.title;
        const key = title ?? `flat-${gi}`;

        if (!title) {
          return (
            <div key={key} className="space-y-3">
              {group.items.map((item, ii) => (
                <FortificationCard key={item.id ?? ii} item={item} />
              ))}
            </div>
          );
        }

        const isOpen = openGroups.has(title);
        return (
          <section key={key}>
            <button
              onClick={() => toggleGroup(title)}
              className="w-full flex items-center justify-between px-4 py-2.5 rounded-lg bg-gray-100 active:bg-gray-200"
            >
              <span className="text-sm font-bold text-gray-900">{title}</span>
              <span className="text-sm text-gray-500">
                {group.items.length} {isOpen ? '−' : '+'}
              </span>
            </button>
            {isOpen && (
              <div className="mt-2 space-y-3">
                {group.items.map((item, ii) => (
                  <FortificationCard key={item.id ?? ii} item={item} />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
};

export default FortificationCards;
