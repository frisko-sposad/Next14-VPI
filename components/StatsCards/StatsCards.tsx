'use client';

import React, { useMemo, useState } from 'react';
import { heroesData } from '@/public/database/heroes-data';

type HeroRow = {
  id?: number | string;
  heroName: string;
  attackBonus?: number;
  healthBonus?: number;
  moralityBonus?: number;
  attackHorseman?: number;
  attackSwordsman?: number;
  attackSpearman?: number;
  defenseHorseman?: number;
  defenseSword?: number;
  defenseSpear?: number;
  subRows?: HeroRow[];
};

type Group = {
  title: string | null;
  heroes: HeroRow[];
};

// Разбираем дерево react-table (группы + subRows) на плоские группы
const buildGroups = (data: HeroRow[]): Group[] => {
  const groups: Group[] = [];
  let flat: HeroRow[] = [];

  const flush = () => {
    if (flat.length) {
      groups.push({ title: null, heroes: flat });
      flat = [];
    }
  };

  for (const item of data) {
    if (item.subRows?.length) {
      flush();
      groups.push({ title: item.heroName, heroes: item.subRows });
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

const HeroCard = ({ hero }: { hero: HeroRow }) => (
  <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
    <div className="flex items-baseline gap-2 px-4 py-2.5 bg-gray-50 border-b border-gray-200">
      <span className="text-xs text-gray-400">#{hero.id ?? '—'}</span>
      <h3 className="text-base font-bold text-gray-900">{hero.heroName}</h3>
    </div>

    <div className="px-4 py-2 space-y-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
          Постоянный бонус
        </p>
        <BonusRow label="Атака" value={hero.attackBonus} />
        <BonusRow label="Здоровье" value={hero.healthBonus} />
        <BonusRow label="Мораль" value={hero.moralityBonus} />
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
          Бонус в атаке по
        </p>
        <BonusRow label="Всадникам" value={hero.attackHorseman} />
        <BonusRow label="Мечникам" value={hero.attackSwordsman} />
        <BonusRow label="Копейщикам" value={hero.attackSpearman} />
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
          Бонус в тылу по
        </p>
        <BonusRow label="Всадникам" value={hero.defenseHorseman} />
        <BonusRow label="Мечникам" value={hero.defenseSword} />
        <BonusRow label="Копейщикам" value={hero.defenseSpear} />
      </div>
    </div>
  </div>
);

const StatsCards = () => {
  const data = useMemo(() => heroesData as HeroRow[], []);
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
        const key = group.title ?? `flat-${gi}`;

        if (!group.title) {
          return (
            <div key={key} className="space-y-3">
              {group.heroes.map((hero, hi) => (
                <HeroCard key={hero.id ?? hi} hero={hero} />
              ))}
            </div>
          );
        }

        const isOpen = openGroups.has(group.title);
        return (
          <section key={key}>
            <button
              onClick={() => toggleGroup(group.title)}
              className="w-full flex items-center justify-between px-4 py-2.5 rounded-lg bg-gray-100 active:bg-gray-200"
            >
              <span className="text-sm font-bold text-gray-900">
                {group.title}
              </span>
              <span className="text-sm text-gray-500">
                {group.heroes.length} {isOpen ? '−' : '+'}
              </span>
            </button>
            {isOpen && (
              <div className="mt-2 space-y-3">
                {group.heroes.map((hero, hi) => (
                  <HeroCard key={hero.id ?? hi} hero={hero} />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
};

export default StatsCards;
