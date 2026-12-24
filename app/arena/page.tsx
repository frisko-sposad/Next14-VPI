'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import BattleResults from '@/components/Calculator/battle-results';
import { Logs, LogData } from '@/components/Calculator/logs';
import { battle, ParseData } from '@/function/battle';
import {
  unitsData,
  squadUnitOld,
  getUnitArenaPrice,
  Weapon,
} from '@/public/database/units-data';
import { heroesData, Hero } from '@/public/database/heroes-data';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { DrawWinner } from './../../components/Calculator/battle-results';

console.log('Supabase URL:', process.env.NEXT_PUBLIC_SUPABASE_URL);
console.log('Anon Key exists:', !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

// ============================================================================
// ТИПЫ ДАННЫХ АРЕНЫ (Бот, PvP-комнаты и режим наблюдателя)
// ============================================================================

type FlankKey = 'center' | 'right' | 'left' | 'defence';
type HeroMode = 'new' | 'old';
type ArenaStep = 1 | 2 | 3 | 4;
type ArenaMode = 'bot' | 'pvp';
type PvpRole = 'player1' | 'player2' | 'spectator';
// type DrawWinner = 'player1' | 'player2' | null;

interface ArenaSettings {
  budget: number;
  allowNewUnits: boolean;
  allowOldUnits: boolean;
  allowMercenaries: boolean;
  heroMode: HeroMode;
  heroCount: 1 | 2 | 3;
  drawWinner?: DrawWinner;
}

interface RowSlot {
  unitId: number | null;
  count: number;
}

interface FlankArrangement {
  heroId: number | null;
  rows: RowSlot[]; // Ровно 5 рядов (индексы 0..4)
}

type ArmyArrangement = Record<FlankKey, FlankArrangement>;

interface BotState {
  doctrineName: string;
  heroes: Hero[];
  armyCounts: Record<number, number>;
  arrangement: ArmyArrangement;
  spentPoints: number;
}

interface PvpPlayerPayload {
  heroes: Hero[];
  arrangement: ArmyArrangement;
  spentPoints: number;
}

interface ArenaRoomRow {
  id: string;
  code: string;
  status: string;
  settings: ArenaSettings;
  player1_name: string;
  player1_data: PvpPlayerPayload | null;
  player1_ready: boolean;
  player2_name: string | null;
  player2_data: PvpPlayerPayload | null;
  player2_ready: boolean;
  created_at?: string;
}

// ============================================================================
// КОНСТАНТЫ И СПИСКИ ИМЁН
// ============================================================================

const FLANK_KEYS: FlankKey[] = ['center', 'right', 'left', 'defence'];

const FLANK_LABELS: Record<FlankKey, string> = {
  center: 'Центр',
  right: 'Правый фланг',
  left: 'Левый фланг',
  defence: 'Тыл (Оборона)',
};

const FLANK_HINTS: Record<FlankKey, string> = {
  center: 'Ряд 1 держит лобовой удар, стрелки ставятся за спинами пехоты.',
  right: 'Прорыв по правому флангу выходит в тыл врага с 5-го ряда.',
  left: 'Прорыв по левому флангу выходит в тыл врага с 5-го ряда.',
  defence: 'Прикрывай 1-й ряд от центра и 5-й ряд от фланговых обходов.',
};

const RANDOM_FIRST_NAMES = [
  'Алистер',
  'Балор',
  'Вейрон',
  'Гарлан',
  'Даэрон',
  'Джорах',
  'Квентин',
  'Корвин',
  'Лорас',
  'Малистер',
  'Найра',
  'Оберин',
  'Оленна',
  'Рейгар',
  'Саймон',
  'Талиса',
  'Требор',
  'Эллария',
  'Эдмур',
  'Арианна',
];

const RANDOM_EPITHETS = [
  'Песчаный',
  'Железный',
  'Красный Змей',
  'Береговой',
  'Чёрный Щит',
  'Копьелом',
  'из Тора',
  'из Призрачного Холма',
  'Солнечный',
  'Штормовой',
  'Хладнокровный',
  'Морской Вепрь',
  'Серый Волк',
  'из Костяного Пути',
];

const BUDGET_PRESETS = [5000, 10000, 20000, 50000];

const EMPTY_FORTIFICATION = {
  id: 0,
  name: 'Без укреплений',
  fortificationName: 'Без укреплений',
  attackBonus: 0,
  healthBonus: 0,
  moralityBonus: 0,
  attackHorseman: 1,
  attackSwordsman: 1,
  attackSpearman: 1,
  defenseHorseman: 1,
  defenseSword: 1,
  defenseSpear: 1,
};

const MULTIPLIER_FIELDS: {
  key: keyof Pick<
    Hero,
    | 'attackHorseman'
    | 'attackSwordsman'
    | 'attackSpearman'
    | 'defenseHorseman'
    | 'defenseSword'
    | 'defenseSpear'
  >;
  label: string;
  group: 'attack' | 'defense';
}[] = [
  { key: 'attackHorseman', label: 'Атк. по всадникам', group: 'attack' },
  { key: 'attackSwordsman', label: 'Атк. по мечникам', group: 'attack' },
  { key: 'attackSpearman', label: 'Атк. по копейщикам', group: 'attack' },
  { key: 'defenseHorseman', label: 'Тыл от всадников', group: 'defense' },
  { key: 'defenseSword', label: 'Тыл от мечников', group: 'defense' },
  { key: 'defenseSpear', label: 'Тыл от копейщиков', group: 'defense' },
];

// ============================================================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ============================================================================

const supabase = createSupabaseBrowserClient();

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `DORN-${suffix}`;
}

function generateRandomHeroName(usedNames: Set<string>): string {
  for (let i = 0; i < 30; i++) {
    const candidate = `${pickRandom(RANDOM_FIRST_NAMES)} ${pickRandom(RANDOM_EPITHETS)}`;
    if (!usedNames.has(candidate)) {
      usedNames.add(candidate);
      return candidate;
    }
  }
  return `Командир #${Math.floor(Math.random() * 900 + 100)}`;
}

function createEmptyArrangement(): ArmyArrangement {
  const makeFlank = (): FlankArrangement => ({
    heroId: null,
    rows: Array.from({ length: 5 }, () => ({ unitId: null, count: 0 })),
  });
  return {
    center: makeFlank(),
    right: makeFlank(),
    left: makeFlank(),
    defence: makeFlank(),
  };
}

function createBlankHero(id: number, name: string): Hero {
  return {
    id,
    heroName: name,
    attackBonus: 0,
    healthBonus: 0,
    moralityBonus: 0,
    attackHorseman: 1,
    attackSwordsman: 1,
    attackSpearman: 1,
    defenseHorseman: 1,
    defenseSword: 1,
    defenseSpear: 1,
  };
}

function getHeroSkillPoints(hero: Hero): number {
  const atkPts = hero.attackBonus / 2;
  const morPts = hero.moralityBonus / 2;
  const multPts = MULTIPLIER_FIELDS.reduce((sum, field) => {
    const delta = round1(hero[field.key] - 1);
    return sum + Math.round(delta * 10);
  }, 0);
  return Math.round(atkPts + morPts + multPts);
}

function getFilteredUnits(settings: ArenaSettings): squadUnitOld[] {
  const allUnits: squadUnitOld[] = [];
  for (const group of unitsData) {
    for (const unit of group.subRows) {
      if (unit.id === 0 || unit.isFortification) continue;

      const isNew = Boolean(unit.isNew);
      if (isNew && !settings.allowNewUnits) continue;
      if (!isNew && !settings.allowOldUnits) continue;

      const isMerc = Boolean(unit.isMercenary);
      if (isMerc && !settings.allowMercenaries) continue;

      allUnits.push(unit);
    }
  }
  return allUnits;
}

function getUnitRoleBadge(unit: squadUnitOld): {
  text: string;
  className: string;
} {
  if (unit.bow) {
    return { text: 'Стрелок', className: 'bg-amber-100 text-amber-800' };
  }
  if (unit.horse) {
    return { text: 'Конница', className: 'bg-purple-100 text-purple-800' };
  }
  if (unit.weapon === Weapon.spear) {
    return { text: 'Копьё', className: 'bg-blue-100 text-blue-800' };
  }
  return { text: 'Меч', className: 'bg-emerald-100 text-emerald-800' };
}

function formatSettingsSummary(s: ArenaSettings): string {
  const pools: string[] = [];
  if (s.allowNewUnits) pools.push('Новые (N)');
  if (s.allowOldUnits) pools.push('Старые');
  if (s.allowMercenaries) pools.push('Наёмники');
  const heroLabel =
    s.heroMode === 'new' ? 'новые (конструктор)' : 'старые (из базы)';
  const drawLabel =
    s.drawWinner === 'player1'
      ? ' • При ничьей: победа Игрока 1'
      : s.drawWinner === 'player2'
        ? ' • При ничьей: победа Игрока 2'
        : '';
  return `Бюджет: ${s.budget.toLocaleString('ru-RU')} • Войска: ${pools.join(', ') || '—'} • Герои: ${s.heroCount} (${heroLabel})${drawLabel}`;
}

// ============================================================================
// ЛОГИКА БОТА: ГЕНЕРАЦИЯ ГЕРОЕВ, ЗАКУПКА АРМИИ И РАЗУМНАЯ РАССТАНОВКА
// ============================================================================

function generateBotHeroes(settings: ArenaSettings): Hero[] {
  const { heroMode, heroCount } = settings;

  if (heroMode === 'old') {
    const pool = heroesData.filter((h) => h.id !== 100);
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, heroCount).map((h) => ({ ...h }));
  }

  const totalSkillPool = heroCount * 10;
  const totalHpPool = heroCount * 30;
  const usedNames = new Set<string>();

  const heroes: Hero[] = Array.from({ length: heroCount }, (_, idx) =>
    createBlankHero(9001 + idx, generateRandomHeroName(usedNames)),
  );

  const weights =
    heroCount === 1
      ? [1]
      : heroCount === 2
        ? Math.random() < 0.5
          ? [0.5, 0.5]
          : [0.65, 0.35]
        : Math.random() < 0.5
          ? [0.34, 0.33, 0.33]
          : [0.5, 0.3, 0.2];

  let remainingSkill = totalSkillPool;
  let remainingHp = totalHpPool;

  heroes.forEach((hero, idx) => {
    const isLast = idx === heroes.length - 1;
    let pts = isLast
      ? remainingSkill
      : Math.min(remainingSkill, Math.round(totalSkillPool * weights[idx]));
    remainingSkill -= pts;

    const hpShare = isLast
      ? remainingHp
      : Math.min(remainingHp, Math.round((totalHpPool * weights[idx]) / 5) * 5);
    hero.healthBonus = hpShare;
    remainingHp -= hpShare;

    const role = idx === 0 ? 'center' : idx === 1 ? 'defence' : 'flank';

    const attackKeys: (keyof Hero)[] = [
      'attackHorseman',
      'attackSwordsman',
      'attackSpearman',
    ];
    const defenseKeys: (keyof Hero)[] = [
      'defenseHorseman',
      'defenseSword',
      'defenseSpear',
    ];

    const preferredMults =
      role === 'defence'
        ? [pickRandom(defenseKeys), pickRandom(defenseKeys)]
        : [pickRandom(attackKeys), pickRandom(attackKeys)];

    while (pts > 0) {
      const roll = Math.random();
      if (role === 'defence') {
        if (roll < 0.35 && hero.moralityBonus < 16) {
          hero.moralityBonus += 2;
        } else if (roll < 0.55 && hero.attackBonus < 12) {
          hero.attackBonus += 2;
        } else {
          const k = pickRandom(preferredMults) as
            | 'defenseHorseman'
            | 'defenseSword'
            | 'defenseSpear';
          if (hero[k] < 1.8) {
            hero[k] = round1(hero[k] + 0.1);
          } else {
            hero.moralityBonus += 2;
          }
        }
      } else {
        if (roll < 0.4 && hero.attackBonus < 20) {
          hero.attackBonus += 2;
        } else if (roll < 0.65 && hero.moralityBonus < 14) {
          hero.moralityBonus += 2;
        } else {
          const k = pickRandom(preferredMults) as
            | 'attackHorseman'
            | 'attackSwordsman'
            | 'attackSpearman';
          if (hero[k] < 1.8) {
            hero[k] = round1(hero[k] + 0.1);
          } else {
            hero.attackBonus += 2;
          }
        }
      }
      pts -= 1;
    }
  });

  return heroes;
}

function generateSmartArmyPurchase(
  budget: number,
  availableUnits: squadUnitOld[],
): { counts: Record<number, number>; spent: number; doctrineName: string } {
  const counts: Record<number, number> = {};
  if (availableUnits.length === 0 || budget <= 0) {
    return { counts, spent: 0, doctrineName: 'Пустая армия' };
  }

  const meleeUnits = availableUnits.filter((u) => !u.bow && !u.horse);
  const rangedUnits = availableUnits.filter((u) => u.bow);
  const cavalryUnits = availableUnits.filter((u) => u.horse);

  const tankUnits = [...meleeUnits].sort(
    (a, b) => b.health * b.morality - a.health * a.morality,
  );
  const strikerUnits = [...meleeUnits].sort((a, b) => b.attack - a.attack);

  const doctrines = [
    {
      name: 'Сбалансированный строй',
      tank: 0.35,
      striker: 0.2,
      ranged: 0.25,
      cavalry: 0.2,
    },
    {
      name: 'Стена щитов и стрел',
      tank: 0.45,
      striker: 0.15,
      ranged: 0.32,
      cavalry: 0.08,
    },
    {
      name: 'Кавалерийский охват',
      tank: 0.3,
      striker: 0.15,
      ranged: 0.2,
      cavalry: 0.35,
    },
    {
      name: 'Пехотный каток',
      tank: 0.4,
      striker: 0.35,
      ranged: 0.2,
      cavalry: 0.05,
    },
  ];

  const doctrine = pickRandom(doctrines);
  let remaining = budget;

  const buyFromPool = (pool: squadUnitOld[], targetShare: number) => {
    if (pool.length === 0 || remaining <= 0 || targetShare <= 0) return;
    const topSlice = pool.slice(0, Math.min(4, pool.length));
    const chosen = pickRandom(topSlice);
    const unitPrice = getUnitArenaPrice(chosen);
    if (unitPrice <= 0) return;

    const targetPoints = Math.min(remaining, Math.floor(budget * targetShare));
    const qty = Math.floor(targetPoints / unitPrice);
    if (qty > 0) {
      counts[chosen.id] = (counts[chosen.id] || 0) + qty;
      remaining -= qty * unitPrice;
    }
  };

  const hasCav = cavalryUnits.length > 0;
  const hasRanged = rangedUnits.length > 0;

  let tankShare = doctrine.tank;
  let strikerShare = doctrine.striker;
  let rangedShare = hasRanged ? doctrine.ranged : 0;
  let cavShare = hasCav ? doctrine.cavalry : 0;

  const missingShare = 1 - (tankShare + strikerShare + rangedShare + cavShare);
  tankShare += missingShare * 0.6;
  strikerShare += missingShare * 0.4;

  buyFromPool(tankUnits, tankShare);
  buyFromPool(strikerUnits, strikerShare);
  buyFromPool(rangedUnits, rangedShare);
  buyFromPool(cavalryUnits, cavShare);

  const sortedByPrice = [...availableUnits].sort(
    (a, b) => getUnitArenaPrice(a) - getUnitArenaPrice(b),
  );
  const fillerPool = meleeUnits.length > 0 ? meleeUnits : sortedByPrice;
  const cheapestMelee = [...fillerPool].sort(
    (a, b) => getUnitArenaPrice(a) - getUnitArenaPrice(b),
  );

  for (const unit of cheapestMelee) {
    const price = getUnitArenaPrice(unit);
    if (price > 0 && remaining >= price) {
      const addQty = Math.floor(remaining / price);
      if (addQty > 0) {
        counts[unit.id] = (counts[unit.id] || 0) + addQty;
        remaining -= addQty * price;
      }
    }
  }

  return {
    counts,
    spent: budget - remaining,
    doctrineName: doctrine.name,
  };
}

function generateSmartArrangement(
  armyCounts: Record<number, number>,
  heroes: Hero[],
  allUnitsMap: Map<number, squadUnitOld>,
): ArmyArrangement {
  const arrangement = createEmptyArrangement();

  const pool: { unit: squadUnitOld; qty: number }[] = Object.entries(armyCounts)
    .map(([idStr, qty]) => ({
      unit: allUnitsMap.get(Number(idStr))!,
      qty,
    }))
    .filter((item) => item.unit && item.qty > 0);

  if (pool.length === 0) return arrangement;

  const melee = pool
    .filter((p) => !p.unit.bow && !p.unit.horse)
    .sort(
      (a, b) =>
        b.unit.health * b.unit.morality - a.unit.health * a.unit.morality,
    );
  const ranged = pool
    .filter((p) => p.unit.bow)
    .sort((a, b) => b.unit.distanceAttack - a.unit.distanceAttack);
  const cavalry = pool
    .filter((p) => p.unit.horse)
    .sort((a, b) => b.unit.attack - a.unit.attack);

  const takeFrom = (
    list: { unit: squadUnitOld; qty: number }[],
    fraction: number,
  ): { unitId: number; count: number } | null => {
    const item = list.find((x) => x.qty > 0);
    if (!item) return null;
    const take = Math.max(
      1,
      Math.min(item.qty, Math.round(item.qty * fraction)),
    );
    item.qty -= take;
    return { unitId: item.unit.id, count: take };
  };

  const setRow = (
    flank: FlankKey,
    rowIdx: number,
    entry: { unitId: number; count: number } | null,
  ) => {
    if (!entry || entry.count <= 0) return;
    arrangement[flank].rows[rowIdx] = {
      unitId: entry.unitId,
      count: entry.count,
    };
  };

  const defFront = takeFrom(melee, 0.2) || takeFrom(cavalry, 0.15);
  const defBack = takeFrom(melee, 0.2) || takeFrom(cavalry, 0.15);
  const defRanged = takeFrom(ranged, 0.2);

  setRow('defence', 0, defFront);
  if (defRanged) setRow('defence', 2, defRanged);
  setRow('defence', 4, defBack);

  const strongFlank: FlankKey = Math.random() < 0.5 ? 'left' : 'right';
  const weakFlank: FlankKey = strongFlank === 'left' ? 'right' : 'left';

  if (cavalry.some((c) => c.qty > 0)) {
    const cav1 = takeFrom(cavalry, 0.6);
    const cav2 = takeFrom(cavalry, 1);
    setRow(strongFlank, 0, cav1);
    if (cav2) setRow(weakFlank, 0, cav2);
  } else {
    const flankMelee = takeFrom(melee, 0.25);
    const flankRanged = takeFrom(ranged, 0.2);
    setRow(strongFlank, 0, flankMelee);
    setRow(strongFlank, 1, flankRanged);
  }

  let centerRow = 0;
  for (const item of melee) {
    if (item.qty > 0 && centerRow < 3) {
      setRow('center', centerRow, { unitId: item.unit.id, count: item.qty });
      item.qty = 0;
      centerRow++;
    }
  }
  for (const item of cavalry) {
    if (item.qty > 0 && centerRow < 3) {
      setRow('center', centerRow, { unitId: item.unit.id, count: item.qty });
      item.qty = 0;
      centerRow++;
    }
  }
  for (const item of ranged) {
    if (item.qty > 0 && centerRow < 5) {
      setRow('center', centerRow, { unitId: item.unit.id, count: item.qty });
      item.qty = 0;
      centerRow++;
    }
  }

  const leftovers = [...melee, ...cavalry, ...ranged].filter((x) => x.qty > 0);
  for (const item of leftovers) {
    let placed = false;
    for (const flank of [
      'center',
      strongFlank,
      weakFlank,
      'defence',
    ] as FlankKey[]) {
      for (let r = 0; r < 5; r++) {
        if (arrangement[flank].rows[r].unitId === null) {
          setRow(flank, r, { unitId: item.unit.id, count: item.qty });
          item.qty = 0;
          placed = true;
          break;
        }
      }
      if (placed) break;
    }
  }

  const flankStrength = (flank: FlankKey) =>
    arrangement[flank].rows.reduce((sum, r) => sum + r.count, 0);

  const nonEmptyFlanks = FLANK_KEYS.filter((f) => flankStrength(f) > 0);
  const availableHeroes = [...heroes];

  const assignHero = (flank: FlankKey, hero: Hero) => {
    arrangement[flank].heroId = hero.id;
    const idx = availableHeroes.findIndex((h) => h.id === hero.id);
    if (idx !== -1) availableHeroes.splice(idx, 1);
  };

  if (availableHeroes.length >= 2 && nonEmptyFlanks.includes('defence')) {
    const defHero = [...availableHeroes].sort((a, b) => {
      const defScoreA = a.defenseHorseman + a.defenseSword + a.defenseSpear;
      const defScoreB = b.defenseHorseman + b.defenseSword + b.defenseSpear;
      return defScoreB - defScoreA;
    })[0];
    if (
      defHero.defenseHorseman + defHero.defenseSword + defHero.defenseSpear >
      3.05
    ) {
      assignHero('defence', defHero);
    }
  }

  const priorityFlanks = nonEmptyFlanks
    .filter((f) => arrangement[f].heroId === null)
    .sort((a, b) => {
      if (a === 'center') return -1;
      if (b === 'center') return 1;
      return flankStrength(b) - flankStrength(a);
    });

  availableHeroes.sort((a, b) => {
    const atkA =
      a.attackBonus +
      a.moralityBonus +
      (a.attackHorseman + a.attackSwordsman + a.attackSpearman - 3) * 20;
    const atkB =
      b.attackBonus +
      b.moralityBonus +
      (b.attackHorseman + b.attackSwordsman + b.attackSpearman - 3) * 20;
    return atkB - atkA;
  });

  for (const flank of priorityFlanks) {
    if (availableHeroes.length === 0) break;
    assignHero(flank, availableHeroes[0]);
  }

  return arrangement;
}

// ============================================================================
// СБОРКА ОБЪЕКТА ParseData ДЛЯ ДВИЖКА battle()
// ============================================================================

function buildPlayerParseData(
  arrangement: ArmyArrangement,
  heroes: Hero[],
  allUnitsMap: Map<number, squadUnitOld>,
) {
  const emptyUnit = unitsData[0].subRows[0];
  const defaultHero = heroesData[0];
  const heroMap = new Map<number, Hero>(heroes.map((h) => [h.id, h]));

  const playerFlanks: any = {};

  for (const flank of FLANK_KEYS) {
    const flankData = arrangement[flank];
    const hero =
      flankData.heroId !== null
        ? heroMap.get(flankData.heroId) || defaultHero
        : defaultHero;

    playerFlanks[flank] = flankData.rows.map((row) => {
      const baseUnit =
        row.unitId !== null && row.count > 0
          ? allUnitsMap.get(row.unitId) || emptyUnit
          : emptyUnit;
      const qty = row.unitId !== null && row.count > 0 ? row.count : 0;

      const squadUnit = {
        ...baseUnit,
        squadNumber: qty,
        squadAlive: qty,
        squadLosses: 0,
      };

      return {
        squadUnit,
        squadHero: { ...hero },
        squadFlank: flank,
        squadFortification: { ...EMPTY_FORTIFICATION },
      };
    });
  }

  return playerFlanks;
}

// ============================================================================
// КАРТОЧКА РАСКРЫТИЯ АРМИИ (ПОСЛЕ БОЯ)
// ============================================================================

const RevealedArmyCard = ({
  title,
  subtitle,
  heroes,
  arrangement,
  allUnitsMap,
}: {
  title: string;
  subtitle: string;
  heroes: Hero[];
  arrangement: ArmyArrangement;
  allUnitsMap: Map<number, squadUnitOld>;
}) => (
  <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-5">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 className="text-base font-bold text-indigo-950">{title}</h3>
        <p className="text-xs text-indigo-700">{subtitle}</p>
      </div>
    </div>

    <div className="mb-4 flex flex-wrap gap-2">
      {heroes.map((h) => (
        <div
          key={h.id}
          className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs text-slate-700"
        >
          <div className="font-bold text-slate-900">{h.heroName.trim()}</div>
          <div>
            Атк +{h.attackBonus}, Мор +{h.moralityBonus}, HP +{h.healthBonus}
          </div>
          <div className="text-[11px] text-slate-500">
            Атк: К×{h.attackHorseman} М×{h.attackSwordsman} П×{h.attackSpearman}{' '}
            | Тыл: К×{h.defenseHorseman} М×{h.defenseSword} П×{h.defenseSpear}
          </div>
        </div>
      ))}
    </div>

    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {FLANK_KEYS.map((flank) => {
        const fData = arrangement[flank];
        const hero = heroes.find((h) => h.id === fData.heroId);
        const nonEmptyRows = fData.rows
          .map((r, idx) => ({ ...r, rowNum: idx + 1 }))
          .filter((r) => r.unitId !== null && r.count > 0);

        return (
          <div
            key={flank}
            className="rounded-lg border border-indigo-100 bg-white p-3 text-xs"
          >
            <div className="font-bold text-slate-900">
              {FLANK_LABELS[flank]}
            </div>
            <div className="mb-2 text-[11px] text-indigo-700">
              {hero ? hero.heroName.trim() : 'Без персонажа'}
            </div>
            {nonEmptyRows.length === 0 ? (
              <div className="text-slate-400">Пусто</div>
            ) : (
              <ul className="space-y-1">
                {nonEmptyRows.map((r) => (
                  <li
                    key={r.rowNum}
                    className="flex justify-between text-slate-700"
                  >
                    <span>
                      Ряд {r.rowNum}: {allUnitsMap.get(r.unitId!)?.name}
                    </span>
                    <strong>{r.count}</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  </div>
);

// ============================================================================
// ГЛАВНЫЙ КОМПОНЕНТ СТРАНИЦЫ АРЕНЫ
// ============================================================================

const ArenaPage = () => {
  const [mode, setMode] = useState<ArenaMode>('bot');
  const [step, setStep] = useState<ArenaStep>(1);

  // Состояния PvP
  const [playerName, setPlayerName] = useState<string>('');
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [pvpRoom, setPvpRoom] = useState<ArenaRoomRow | null>(null);
  const [pvpRole, setPvpRole] = useState<PvpRole | null>(null);
  const [pvpBusy, setPvpBusy] = useState<boolean>(false);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);

  // Шаг 1: Настройки Арены
  const [settings, setSettings] = useState<ArenaSettings>({
    budget: 10000,
    allowNewUnits: true,
    allowOldUnits: false,
    allowMercenaries: false,
    heroMode: 'new',
    heroCount: 2,
    drawWinner: null,
  });

  const activeDrawWinner: DrawWinner =
    (mode === 'pvp' && pvpRoom
      ? pvpRoom.settings?.drawWinner
      : settings.drawWinner) ?? null;

  const handleDrawWinnerToggle = (player: 'player1' | 'player2') => {
    setSettings((prev) => ({
      ...prev,
      drawWinner: prev.drawWinner === player ? null : player,
    }));
  };

  // Шаг 2: Персонажи текущего игрока
  const [customHeroes, setCustomHeroes] = useState<Hero[]>(() => {
    const used = new Set<string>();
    return [
      createBlankHero(8001, generateRandomHeroName(used)),
      createBlankHero(8002, generateRandomHeroName(used)),
    ];
  });
  const [selectedOldHeroIds, setSelectedOldHeroIds] = useState<number[]>([
    119, 120,
  ]);

  // Шаг 3: Купленная армия текущего игрока
  const [playerArmyCounts, setPlayerArmyCounts] = useState<
    Record<number, number>
  >({});

  // Шаг 4: Расстановка текущего игрока и состояние Бота
  const [playerArrangement, setPlayerArrangement] = useState<ArmyArrangement>(
    () => createEmptyArrangement(),
  );
  const [botState, setBotState] = useState<BotState | null>(null);

  // Результаты боя
  const [resultBattleData, setResultBattleData] = useState<ParseData>(
    {} as unknown as ParseData,
  );
  const [logsData, setLogsData] = useState<LogData[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const calculatedPvpKeyRef = useRef<string | null>(null);

  const openRoomAsSpectator = async (rawCode: string) => {
    if (!supabase) {
      setNotice(
        'Не найден файл .env.local с ключами Supabase. Проверь настройки и перезапусти сервер.',
      );
      return;
    }
    const cleanCode = rawCode.trim().toUpperCase();
    if (!cleanCode) {
      setNotice('Введи код комнаты для наблюдения (например, DORN-4X2A).');
      return;
    }

    setPvpBusy(true);
    setNotice(null);

    const { data: found, error: findErr } = await supabase
      .from('arena_rooms')
      .select('*')
      .eq('code', cleanCode)
      .single();

    setPvpBusy(false);

    if (findErr || !found) {
      setNotice(`Комната с кодом «${cleanCode}» не найдена.`);
      return;
    }

    const room = found as ArenaRoomRow;
    calculatedPvpKeyRef.current = null;
    setResultBattleData({} as unknown as ParseData);
    setLogsData([]);
    setSettings(room.settings);
    setPvpRoom(room);
    setPvpRole('spectator');
    setStep(4);
  };

  // Загружаем сохранённое имя игрока и проверяем ?room=КОД (&watch=1 для мастера)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const savedName = window.localStorage.getItem('arena_player_name');
    if (savedName) setPlayerName(savedName);

    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    const watchParam = params.get('watch');
    if (roomParam) {
      const upper = roomParam.toUpperCase();
      setMode('pvp');
      setJoinCodeInput(upper);
      if (watchParam === '1' || watchParam === 'true') {
        void openRoomAsSpectator(upper);
      }
    }
  }, []);

  const handlePlayerNameChange = (val: string) => {
    setPlayerName(val);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('arena_player_name', val);
    }
  };

  const allUnitsMap = useMemo(() => {
    const map = new Map<number, squadUnitOld>();
    for (const group of unitsData) {
      for (const u of group.subRows) {
        map.set(u.id, u);
      }
    }
    return map;
  }, []);

  const availableUnits = useMemo(() => getFilteredUnits(settings), [settings]);

  const selectableOldHeroes = useMemo(
    () => heroesData.filter((h) => h.id !== 100),
    [],
  );

  const activePlayerHeroes: Hero[] = useMemo(() => {
    if (settings.heroMode === 'new') {
      return customHeroes.slice(0, settings.heroCount);
    }
    return selectedOldHeroIds
      .slice(0, settings.heroCount)
      .map((id) => heroesData.find((h) => h.id === id))
      .filter((h): h is Hero => Boolean(h));
  }, [settings.heroMode, settings.heroCount, customHeroes, selectedOldHeroIds]);

  const maxSkillPool = settings.heroCount * 10;
  const maxHpPool = settings.heroCount * 30;

  const usedSkillPoints = useMemo(
    () =>
      customHeroes
        .slice(0, settings.heroCount)
        .reduce((sum, h) => sum + getHeroSkillPoints(h), 0),
    [customHeroes, settings.heroCount],
  );

  const usedHpPoints = useMemo(
    () =>
      customHeroes
        .slice(0, settings.heroCount)
        .reduce((sum, h) => sum + h.healthBonus, 0),
    [customHeroes, settings.heroCount],
  );

  const spentArmyPoints = useMemo(() => {
    return Object.entries(playerArmyCounts).reduce((sum, [idStr, qty]) => {
      const unit = allUnitsMap.get(Number(idStr));
      if (!unit || qty <= 0) return sum;
      return sum + getUnitArenaPrice(unit) * qty;
    }, 0);
  }, [playerArmyCounts, allUnitsMap]);

  const remainingArmyPoints = settings.budget - spentArmyPoints;

  const placedCounts = useMemo(() => {
    const placed: Record<number, number> = {};
    for (const flank of FLANK_KEYS) {
      for (const row of playerArrangement[flank].rows) {
        if (row.unitId !== null && row.count > 0) {
          placed[row.unitId] = (placed[row.unitId] || 0) + row.count;
        }
      }
    }
    return placed;
  }, [playerArrangement]);

  const purchasedUnitsList = useMemo(() => {
    return Object.entries(playerArmyCounts)
      .filter(([, qty]) => qty > 0)
      .map(([idStr, qty]) => ({
        unit: allUnitsMap.get(Number(idStr))!,
        purchased: qty,
        placed: placedCounts[Number(idStr)] || 0,
        unplaced: qty - (placedCounts[Number(idStr)] || 0),
      }))
      .filter((item) => Boolean(item.unit));
  }, [playerArmyCounts, placedCounts, allUnitsMap]);

  const totalPurchasedSoldiers = useMemo(
    () => purchasedUnitsList.reduce((sum, x) => sum + x.purchased, 0),
    [purchasedUnitsList],
  );

  const totalPlacedSoldiers = useMemo(
    () => purchasedUnitsList.reduce((sum, x) => sum + x.placed, 0),
    [purchasedUnitsList],
  );

  const isSpectator = mode === 'pvp' && pvpRole === 'spectator';

  const myPvpReady =
    pvpRoom && (pvpRole === 'player1' || pvpRole === 'player2')
      ? pvpRole === 'player1'
        ? pvpRoom.player1_ready
        : pvpRoom.player2_ready
      : false;

  const bothPvpReady = Boolean(
    pvpRoom?.player1_ready &&
    pvpRoom?.player2_ready &&
    pvpRoom?.player1_data &&
    pvpRoom?.player2_data,
  );

  const opponentName =
    pvpRoom && (pvpRole === 'player1' || pvpRole === 'player2')
      ? pvpRole === 'player1'
        ? pvpRoom.player2_name
        : pvpRoom.player1_name
      : null;

  // ==========================================================================
  // СИНХРОНИЗАЦИЯ PVP-КОМНАТЫ (REALTIME + ПОДСТРАХОВОЧНЫЙ ОПРОС)
  // ==========================================================================

  useEffect(() => {
    if (mode !== 'pvp' || !pvpRoom?.id || !supabase) return;

    const roomId = pvpRoom.id;

    const channel = supabase
      .channel(`arena_room_${roomId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'arena_rooms',
          filter: `id=eq.${roomId}`,
        },
        (payload) => {
          const updated = payload.new as ArenaRoomRow;
          setPvpRoom(updated);
        },
      )
      .subscribe();

    const intervalId = setInterval(async () => {
      if (!supabase) return;
      const { data } = await supabase
        .from('arena_rooms')
        .select('*')
        .eq('id', roomId)
        .single();
      if (data) {
        setPvpRoom(data as ArenaRoomRow);
      }
    }, 4000);

    return () => {
      clearInterval(intervalId);
      supabase?.removeChannel(channel);
    };
  }, [mode, pvpRoom?.id]);

  // Автоматический запуск расчёта боя у игроков и наблюдателя, когда готовы оба
  useEffect(() => {
    if (
      mode !== 'pvp' ||
      !pvpRoom ||
      !pvpRoom.player1_ready ||
      !pvpRoom.player2_ready ||
      !pvpRoom.player1_data ||
      !pvpRoom.player2_data
    ) {
      return;
    }

    const battleKey = `${pvpRoom.id}:${pvpRoom.player1_ready}:${pvpRoom.player2_ready}`;
    if (calculatedPvpKeyRef.current === battleKey) return;
    calculatedPvpKeyRef.current = battleKey;

    const parseData = {
      player1: buildPlayerParseData(
        pvpRoom.player1_data.arrangement,
        pvpRoom.player1_data.heroes,
        allUnitsMap,
      ),
      player2: buildPlayerParseData(
        pvpRoom.player2_data.arrangement,
        pvpRoom.player2_data.heroes,
        allUnitsMap,
      ),
    } as unknown as ParseData;

    try {
      const { logsData: newLogs, unitData: newResult } = battle(parseData);
      setResultBattleData(newResult);
      setLogsData(newLogs);
      setNotice(null);

      if (supabase && pvpRole === 'player1' && pvpRoom.status !== 'finished') {
        supabase
          .from('arena_rooms')
          .update({ status: 'finished' })
          .eq('id', pvpRoom.id)
          .then(() => {});
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setNotice(`Ошибка расчёта боя: ${message}`);
    }
  }, [mode, pvpRoom, pvpRole, allUnitsMap]);

  // ==========================================================================
  // ФУНКЦИИ СОЗДАНИЯ, ВХОДА И ВЫХОДА ИЗ PVP-КОМНАТЫ
  // ==========================================================================

  const syncHeroesToCount = (count: 1 | 2 | 3) => {
    setCustomHeroes((prev) => {
      const used = new Set(prev.map((h) => h.heroName));
      const next = [...prev];
      while (next.length < count) {
        next.push(
          createBlankHero(8001 + next.length, generateRandomHeroName(used)),
        );
      }
      const sliced = next.slice(0, count);
      const totalSkill = sliced.reduce((s, h) => s + getHeroSkillPoints(h), 0);
      const totalHp = sliced.reduce((s, h) => s + h.healthBonus, 0);
      if (totalSkill > count * 10 || totalHp > count * 30) {
        return sliced.map((h) => createBlankHero(h.id, h.heroName));
      }
      return sliced;
    });

    setSelectedOldHeroIds((prev) => {
      const next = prev.slice(0, count);
      if (next.length < count) {
        for (const h of selectableOldHeroes) {
          if (!next.includes(h.id)) {
            next.push(h.id);
            if (next.length === count) break;
          }
        }
      }
      return next;
    });
  };

  const handleCreatePvpRoom = async () => {
    if (!supabase) {
      setNotice(
        'Не найден файл .env.local с ключами Supabase. Проверь настройки и перезапусти сервер.',
      );
      return;
    }
    const cleanName = playerName.trim();
    if (!cleanName) {
      setNotice('Введи своё имя или название Дома перед созданием комнаты.');
      return;
    }
    if (!settings.allowNewUnits && !settings.allowOldUnits) {
      setNotice('Отметь хотя бы один набор солдат: Новые (N) или Старые.');
      return;
    }
    if (settings.budget < 100) {
      setNotice('Задай бюджет арены минимум 100 очков.');
      return;
    }

    setPvpBusy(true);
    setNotice(null);
    calculatedPvpKeyRef.current = null;
    setResultBattleData({} as unknown as ParseData);
    setLogsData([]);
    setPlayerArmyCounts({});
    setPlayerArrangement(createEmptyArrangement());

    const code = generateRoomCode();

    const { data, error } = await supabase
      .from('arena_rooms')
      .insert({
        code,
        status: 'waiting',
        settings,
        player1_name: cleanName,
        player1_ready: false,
        player2_ready: false,
      })
      .select()
      .single();

    setPvpBusy(false);

    if (error || !data) {
      setNotice(`Не удалось создать комнату: ${error?.message || 'ошибка БД'}`);
      return;
    }

    setPvpRoom(data as ArenaRoomRow);
    setPvpRole('player1');
    setStep(2);
  };

  const handleJoinPvpRoom = async () => {
    if (!supabase) {
      setNotice(
        'Не найден файл .env.local с ключами Supabase. Проверь настройки и перезапусти сервер.',
      );
      return;
    }
    const cleanName = playerName.trim();
    const cleanCode = joinCodeInput.trim().toUpperCase();
    if (!cleanName) {
      setNotice('Введи своё имя или название Дома перед входом в комнату.');
      return;
    }
    if (!cleanCode) {
      setNotice('Введи код комнаты от соперника (например, DORN-4X2A).');
      return;
    }

    setPvpBusy(true);
    setNotice(null);

    const { data: found, error: findErr } = await supabase
      .from('arena_rooms')
      .select('*')
      .eq('code', cleanCode)
      .single();

    if (findErr || !found) {
      setPvpBusy(false);
      setNotice(`Комната с кодом «${cleanCode}» не найдена.`);
      return;
    }

    const room = found as ArenaRoomRow;

    if (room.player2_name && room.player2_name !== cleanName) {
      setPvpBusy(false);
      setNotice(
        `В этой комнате уже сражаются ${room.player1_name} и ${room.player2_name}. Используй кнопку «👁 Наблюдать», чтобы посмотреть бой.`,
      );
      return;
    }

    const { data: updated, error: updateErr } = await supabase
      .from('arena_rooms')
      .update({
        player2_name: cleanName,
        status: room.status === 'waiting' ? 'preparing' : room.status,
      })
      .eq('id', room.id)
      .select()
      .single();

    setPvpBusy(false);

    if (updateErr || !updated) {
      setNotice(
        `Не удалось войти в комнату: ${updateErr?.message || 'ошибка БД'}`,
      );
      return;
    }

    const activeRoom = updated as ArenaRoomRow;
    calculatedPvpKeyRef.current = null;
    setResultBattleData({} as unknown as ParseData);
    setLogsData([]);
    setSettings(activeRoom.settings);
    syncHeroesToCount(activeRoom.settings.heroCount);
    setPlayerArmyCounts({});
    setPlayerArrangement(createEmptyArrangement());
    setPvpRoom(activeRoom);
    setPvpRole('player2');
    setStep(activeRoom.player2_ready ? 4 : 2);
  };

  const handleSubmitPvpReady = async () => {
    if (!supabase || !pvpRoom || !pvpRole || pvpRole === 'spectator') return;
    if (totalPlacedSoldiers === 0) {
      setNotice('Расставь хотя бы один отряд на поле боя.');
      return;
    }

    setPvpBusy(true);
    setNotice(null);

    const payload: PvpPlayerPayload = {
      heroes: activePlayerHeroes,
      arrangement: playerArrangement,
      spentPoints: spentArmyPoints,
    };

    const updateFields =
      pvpRole === 'player1'
        ? { player1_data: payload, player1_ready: true }
        : { player2_data: payload, player2_ready: true };

    const { data, error } = await supabase
      .from('arena_rooms')
      .update(updateFields)
      .eq('id', pvpRoom.id)
      .select()
      .single();

    setPvpBusy(false);

    if (error || !data) {
      setNotice(
        `Не удалось отправить расстановку: ${error?.message || 'ошибка БД'}`,
      );
      return;
    }

    setPvpRoom(data as ArenaRoomRow);
  };

  const handleRefreshPvpRoom = async () => {
    if (!supabase || !pvpRoom) return;
    setPvpBusy(true);
    const { data } = await supabase
      .from('arena_rooms')
      .select('*')
      .eq('id', pvpRoom.id)
      .single();
    setPvpBusy(false);
    if (data) setPvpRoom(data as ArenaRoomRow);
  };

  const handleLeavePvpRoom = () => {
    setPvpRoom(null);
    setPvpRole(null);
    calculatedPvpKeyRef.current = null;
    setResultBattleData({} as unknown as ParseData);
    setLogsData([]);
    setNotice(null);
    setStep(1);
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLabel(label);
      setTimeout(() => setCopiedLabel(null), 2000);
    } catch {
      setNotice('Не удалось скопировать в буфер обмена.');
    }
  };

  const shareUrl =
    typeof window !== 'undefined' && pvpRoom
      ? `${window.location.origin}${window.location.pathname}?room=${pvpRoom.code}`
      : '';

  const watchUrl =
    typeof window !== 'undefined' && pvpRoom
      ? `${window.location.origin}${window.location.pathname}?room=${pvpRoom.code}&watch=1`
      : '';

  const handleCopyBattleReport = () => {
    const victoryLog = logsData.find(
      (item) =>
        item.status?.includes('Победа игрока 1') ||
        item.status?.includes('Победа игрока 2'),
    );
    const p1Name = mode === 'pvp' && pvpRoom ? pvpRoom.player1_name : 'Игрок 1';
    const p2Name =
      mode === 'pvp' && pvpRoom
        ? pvpRoom.player2_name || 'Игрок 2'
        : `Бот (${botState?.doctrineName || 'ИИ'})`;

    let winnerText = 'Ничья';
    if (victoryLog?.status?.includes('Победа игрока 1')) {
      winnerText = `Победа: ${p1Name} (Игрок 1)`;
    } else if (victoryLog?.status?.includes('Победа игрока 2')) {
      winnerText = `Победа: ${p2Name} (Игрок 2)`;
    } else if (activeDrawWinner === 'player1') {
      winnerText = `Победа при ничьей: ${p1Name} (Игрок 1)`;
    } else if (activeDrawWinner === 'player2') {
      winnerText = `Победа при ничьей: ${p2Name} (Игрок 2)`;
    }

    const reportLines = [
      `⚔️ Арена ВПИ — Итог боя${pvpRoom ? ` (Комната ${pvpRoom.code})` : ''}`,
      `${p1Name} vs ${p2Name}`,
      formatSettingsSummary(pvpRoom ? pvpRoom.settings : settings),
      `🏆 ${winnerText}`,
      victoryLog ? `Финал: ${victoryLog.status}` : '',
      watchUrl ? `👁 Проверить бой и расстановки: ${watchUrl}` : '',
    ].filter(Boolean);

    copyToClipboard(reportLines.join('\n'), 'report');
  };

  const switchMode = (nextMode: ArenaMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setPvpRoom(null);
    setPvpRole(null);
    calculatedPvpKeyRef.current = null;
    setResultBattleData({} as unknown as ParseData);
    setLogsData([]);
    setNotice(null);
    setStep(1);
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  // ==========================================================================
  // ОБРАБОТЧИКИ ШАГА 1 (НАСТРОЙКИ)
  // ==========================================================================

  const handleHeroCountChange = (count: 1 | 2 | 3) => {
    setSettings((prev) => ({ ...prev, heroCount: count }));
    syncHeroesToCount(count);
  };

  const goFromStep1ToStep2 = () => {
    if (!settings.allowNewUnits && !settings.allowOldUnits) {
      setNotice('Отметь хотя бы один набор солдат: Новые (N) или Старые.');
      return;
    }
    if (settings.budget < 100) {
      setNotice('Задай бюджет арены минимум 100 очков.');
      return;
    }
    setNotice(null);
    const allowedSet = new Set(availableUnits.map((u) => u.id));
    setPlayerArmyCounts((prev) => {
      const cleaned: Record<number, number> = {};
      for (const [idStr, qty] of Object.entries(prev)) {
        if (allowedSet.has(Number(idStr)) && qty > 0) {
          cleaned[Number(idStr)] = qty;
        }
      }
      return cleaned;
    });
    setStep(2);
  };

  // ==========================================================================
  // ОБРАБОТЧИКИ ШАГА 2 (ПЕРСОНАЖИ)
  // ==========================================================================

  const updateCustomHeroName = (index: number, name: string) => {
    setCustomHeroes((prev) =>
      prev.map((h, i) => (i === index ? { ...h, heroName: name } : h)),
    );
  };

  const randomizeSingleHeroName = (index: number) => {
    setCustomHeroes((prev) => {
      const used = new Set(prev.map((h) => h.heroName));
      const newName = generateRandomHeroName(used);
      return prev.map((h, i) =>
        i === index ? { ...h, heroName: newName } : h,
      );
    });
  };

  const adjustHeroSkillStat = (
    index: number,
    field: 'attackBonus' | 'moralityBonus',
    deltaPoints: 1 | -1,
  ) => {
    if (deltaPoints > 0 && usedSkillPoints + deltaPoints > maxSkillPool) return;
    setCustomHeroes((prev) =>
      prev.map((h, i) => {
        if (i !== index) return h;
        const nextVal = h[field] + deltaPoints * 2;
        if (nextVal < 0) return h;
        return { ...h, [field]: nextVal };
      }),
    );
  };

  const adjustHeroMultiplier = (
    index: number,
    field: keyof Pick<
      Hero,
      | 'attackHorseman'
      | 'attackSwordsman'
      | 'attackSpearman'
      | 'defenseHorseman'
      | 'defenseSword'
      | 'defenseSpear'
    >,
    deltaPoints: 1 | -1,
  ) => {
    if (deltaPoints > 0 && usedSkillPoints + deltaPoints > maxSkillPool) return;
    setCustomHeroes((prev) =>
      prev.map((h, i) => {
        if (i !== index) return h;
        const nextVal = round1(h[field] + deltaPoints * 0.1);
        if (nextVal < 1) return h;
        return { ...h, [field]: nextVal };
      }),
    );
  };

  const adjustHeroHp = (index: number, deltaHp: number) => {
    if (deltaHp > 0 && usedHpPoints + deltaHp > maxHpPool) return;
    setCustomHeroes((prev) =>
      prev.map((h, i) => {
        if (i !== index) return h;
        const nextVal = h.healthBonus + deltaHp;
        if (nextVal < 0) return h;
        return { ...h, healthBonus: nextVal };
      }),
    );
  };

  const resetCustomHeroesStats = () => {
    setCustomHeroes((prev) =>
      prev.map((h) => createBlankHero(h.id, h.heroName)),
    );
  };

  const randomizeCustomHeroesStats = () => {
    const generated = generateBotHeroes({ ...settings, heroMode: 'new' });
    setCustomHeroes((prev) =>
      generated.map((g, idx) => ({
        ...g,
        id: 8001 + idx,
        heroName: prev[idx]?.heroName || g.heroName,
      })),
    );
  };

  const toggleOldHeroSelection = (heroId: number) => {
    setSelectedOldHeroIds((prev) => {
      if (prev.includes(heroId)) {
        return prev.filter((id) => id !== heroId);
      }
      if (prev.length >= settings.heroCount) {
        return [...prev.slice(0, settings.heroCount - 1), heroId];
      }
      return [...prev, heroId];
    });
  };

  const goFromStep2ToStep3 = () => {
    if (
      settings.heroMode === 'old' &&
      selectedOldHeroIds.length < settings.heroCount
    ) {
      setNotice(
        `Выбери ровно ${settings.heroCount} перс. из списка (сейчас выбрано ${selectedOldHeroIds.length}).`,
      );
      return;
    }
    setNotice(null);
    setStep(3);
  };

  // ==========================================================================
  // ОБРАБОТЧИКИ ШАГА 3 (ЗАКУПКА АРМИИ)
  // ==========================================================================

  const setUnitCount = (unit: squadUnitOld, rawQty: number) => {
    const price = getUnitArenaPrice(unit);
    const currentQty = playerArmyCounts[unit.id] || 0;
    const budgetWithCurrent = remainingArmyPoints + currentQty * price;
    const maxAffordable = price > 0 ? Math.floor(budgetWithCurrent / price) : 0;
    const clamped = Math.max(0, Math.min(maxAffordable, Math.floor(rawQty)));

    setPlayerArmyCounts((prev) => ({
      ...prev,
      [unit.id]: clamped,
    }));
  };

  const handleAutoBuyPlayer = () => {
    const { counts } = generateSmartArmyPurchase(
      settings.budget,
      availableUnits,
    );
    setPlayerArmyCounts(counts);
  };

  const generateNewBot = () => {
    const botHeroes = generateBotHeroes(settings);
    const { counts, spent, doctrineName } = generateSmartArmyPurchase(
      settings.budget,
      availableUnits,
    );
    const botArrangement = generateSmartArrangement(
      counts,
      botHeroes,
      allUnitsMap,
    );
    setBotState({
      doctrineName,
      heroes: botHeroes,
      armyCounts: counts,
      arrangement: botArrangement,
      spentPoints: spent,
    });
    setResultBattleData({} as unknown as ParseData);
    setLogsData([]);
  };

  const goFromStep3ToStep4 = () => {
    if (totalPurchasedSoldiers === 0) {
      setNotice('Купи хотя бы один отряд солдат перед расстановкой.');
      return;
    }
    setNotice(null);
    if (totalPlacedSoldiers === 0) {
      setPlayerArrangement(
        generateSmartArrangement(
          playerArmyCounts,
          activePlayerHeroes,
          allUnitsMap,
        ),
      );
    } else {
      setPlayerArrangement((prev) => {
        const next = createEmptyArrangement();
        const used: Record<number, number> = {};
        const validHeroIds = new Set(activePlayerHeroes.map((h) => h.id));

        for (const flank of FLANK_KEYS) {
          next[flank].heroId =
            prev[flank].heroId !== null && validHeroIds.has(prev[flank].heroId!)
              ? prev[flank].heroId
              : null;
          next[flank].rows = prev[flank].rows.map((r) => {
            if (r.unitId === null || r.count <= 0) {
              return { unitId: null, count: 0 };
            }
            const purchased = playerArmyCounts[r.unitId] || 0;
            const left = Math.max(0, purchased - (used[r.unitId] || 0));
            const qty = Math.min(r.count, left);
            used[r.unitId] = (used[r.unitId] || 0) + qty;
            return qty > 0
              ? { unitId: r.unitId, count: qty }
              : { unitId: null, count: 0 };
          });
        }
        return next;
      });
    }

    if (mode === 'bot') {
      generateNewBot();
    }
    setStep(4);
  };

  // ==========================================================================
  // ОБРАБОТЧИКИ ШАГА 4 (РАССТАНОВКА И БОЙ)
  // ==========================================================================

  const setFlankHero = (flank: FlankKey, heroId: number | null) => {
    if (mode === 'pvp' && myPvpReady) return;
    setPlayerArrangement((prev) => {
      const next = { ...prev };
      if (heroId !== null) {
        for (const f of FLANK_KEYS) {
          if (f !== flank && next[f].heroId === heroId) {
            next[f] = { ...next[f], heroId: null };
          }
        }
      }
      next[flank] = { ...next[flank], heroId };
      return next;
    });
  };

  const setRowUnit = (
    flank: FlankKey,
    rowIdx: number,
    unitId: number | null,
  ) => {
    if (mode === 'pvp' && myPvpReady) return;
    setPlayerArrangement((prev) => {
      const currentRow = prev[flank].rows[rowIdx];
      let nextCount = 0;

      if (unitId !== null) {
        const purchased = playerArmyCounts[unitId] || 0;
        const alreadyPlacedElsewhere =
          (placedCounts[unitId] || 0) -
          (currentRow.unitId === unitId ? currentRow.count : 0);
        const available = Math.max(0, purchased - alreadyPlacedElsewhere);
        nextCount = available;
      }

      const nextRows = prev[flank].rows.map((r, i) =>
        i === rowIdx ? { unitId, count: nextCount } : r,
      );
      return {
        ...prev,
        [flank]: { ...prev[flank], rows: nextRows },
      };
    });
  };

  const setRowCount = (flank: FlankKey, rowIdx: number, rawQty: number) => {
    if (mode === 'pvp' && myPvpReady) return;
    setPlayerArrangement((prev) => {
      const currentRow = prev[flank].rows[rowIdx];
      if (currentRow.unitId === null) return prev;

      const purchased = playerArmyCounts[currentRow.unitId] || 0;
      const alreadyPlacedElsewhere =
        (placedCounts[currentRow.unitId] || 0) - currentRow.count;
      const maxAllowed = Math.max(0, purchased - alreadyPlacedElsewhere);
      const clamped = Math.max(0, Math.min(maxAllowed, Math.floor(rawQty)));

      const nextRows = prev[flank].rows.map((r, i) =>
        i === rowIdx ? { ...r, count: clamped } : r,
      );
      return {
        ...prev,
        [flank]: { ...prev[flank], rows: nextRows },
      };
    });
  };

  const handleAutoArrangePlayer = () => {
    if (mode === 'pvp' && myPvpReady) return;
    setPlayerArrangement(
      generateSmartArrangement(
        playerArmyCounts,
        activePlayerHeroes,
        allUnitsMap,
      ),
    );
  };

  const handleStartBotBattle = () => {
    if (totalPlacedSoldiers === 0) {
      setNotice('Расставь хотя бы один отряд на поле боя.');
      return;
    }
    if (!botState) {
      generateNewBot();
      return;
    }

    setNotice(null);

    const parseData = {
      player1: buildPlayerParseData(
        playerArrangement,
        activePlayerHeroes,
        allUnitsMap,
      ),
      player2: buildPlayerParseData(
        botState.arrangement,
        botState.heroes,
        allUnitsMap,
      ),
    } as unknown as ParseData;

    try {
      const { logsData: newLogs, unitData: newResult } = battle(parseData);
      setResultBattleData(newResult);
      setLogsData(newLogs);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setNotice(`Ошибка расчёта боя: ${message}`);
    }
  };

  // ==========================================================================
  // РЕНДЕР ИНТЕРФЕЙСА
  // ==========================================================================

  const stepsMeta: { id: ArenaStep; title: string }[] = [
    { id: 1, title: mode === 'pvp' ? '1. Комната' : '1. Настройки' },
    { id: 2, title: '2. Персонажи' },
    { id: 3, title: '3. Набор армии' },
    { id: 4, title: '4. Расстановка и Бой' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      <div className="mx-auto max-w-6xl px-4 pt-6">
        {/* Заголовок, переключатель режима и шаги */}
        <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Арена боёв{' '}
              <span className="text-base font-medium text-slate-500">
                (
                {isSpectator
                  ? 'Режим наблюдателя'
                  : mode === 'pvp'
                    ? 'Игрок против Игрока'
                    : 'против Бота'}
                )
              </span>
            </h1>
            <div className="mt-2 inline-flex rounded-lg border border-slate-300 bg-white p-1 shadow-sm">
              <button
                type="button"
                onClick={() => switchMode('bot')}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                  mode === 'bot'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                🤖 Против Бота
              </button>
              <button
                type="button"
                onClick={() => switchMode('pvp')}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                  mode === 'pvp'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                ⚔️ Против Игрока (PvP)
              </button>
            </div>
          </div>

          {!isSpectator ? (
            <div className="flex flex-wrap gap-2">
              {stepsMeta.map((s) => {
                const isActive = step === s.id;
                const isPast = step > s.id;
                const lockedInPvp =
                  mode === 'pvp' && (s.id === 1 || myPvpReady);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      if (s.id < step && !lockedInPvp) {
                        setNotice(null);
                        setStep(s.id);
                      }
                    }}
                    disabled={s.id > step || lockedInPvp}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                      isActive
                        ? 'bg-slate-900 text-white shadow-sm'
                        : isPast && !lockedInPvp
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {s.title}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-lg border border-purple-300 bg-purple-100 px-3 py-1.5 text-xs font-bold text-purple-900">
              👁 Режим наблюдателя (Мастер)
            </div>
          )}
        </div>

        {/* Панель активной PvP-комнаты */}
        {mode === 'pvp' && pvpRoom && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <span className="text-xs text-indigo-700">Код комнаты: </span>
                <span className="rounded bg-white px-2 py-0.5 font-mono text-base font-bold text-indigo-950 border border-indigo-200">
                  {pvpRoom.code}
                </span>
              </div>
              <div className="text-xs text-indigo-900">
                <strong>Игрок 1:</strong> {pvpRoom.player1_name}{' '}
                {pvpRoom.player1_ready ? '✅ готов' : '⏳ собирает'}
                <span className="mx-2 text-indigo-400">vs</span>
                <strong>Игрок 2:</strong>{' '}
                {pvpRoom.player2_name ? (
                  <>
                    {pvpRoom.player2_name}{' '}
                    {pvpRoom.player2_ready ? '✅ готов' : '⏳ собирает'}
                  </>
                ) : (
                  <span className="text-amber-700">ожидание входа...</span>
                )}
              </div>
              {pvpRoom.settings?.drawWinner && (
                <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900 border border-amber-300">
                  При ничьей побеждает:{' '}
                  {pvpRoom.settings.drawWinner === 'player1'
                    ? `Игрок 1 (${pvpRoom.player1_name})`
                    : `Игрок 2 (${pvpRoom.player2_name || 'соперник'})`}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => copyToClipboard(pvpRoom.code, 'code')}
                className="rounded-md border border-indigo-300 bg-white px-2.5 py-1 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
              >
                {copiedLabel === 'code' ? '✓ Код скопирован' : '📋 Код'}
              </button>
              {shareUrl && !isSpectator && (
                <button
                  type="button"
                  onClick={() => copyToClipboard(shareUrl, 'link')}
                  className="rounded-md border border-indigo-300 bg-white px-2.5 py-1 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                >
                  {copiedLabel === 'link'
                    ? '✓ Ссылка скопирована'
                    : '🔗 Ссылка сопернику'}
                </button>
              )}
              {watchUrl && (
                <button
                  type="button"
                  onClick={() => copyToClipboard(watchUrl, 'watch')}
                  className="rounded-md border border-purple-300 bg-white px-2.5 py-1 text-xs font-semibold text-purple-800 hover:bg-purple-50"
                >
                  {copiedLabel === 'watch'
                    ? '✓ Ссылка скопирована'
                    : '👁 Ссылка мастеру'}
                </button>
              )}
              <button
                type="button"
                onClick={handleLeavePvpRoom}
                className="rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                Выйти
              </button>
            </div>
          </div>
        )}

        {/* Сообщение об ошибке/подсказке */}
        {notice && (
          <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {notice}
          </div>
        )}

        {/* ================================================================ */}
        {/* ШАГ 1: НАСТРОЙКИ АРЕНЫ (И ЛОББИ PVP)                             */}
        {/* ================================================================ */}
        {step === 1 && (
          <div className="space-y-6">
            {mode === 'pvp' && (
              <div className="grid gap-5 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="mb-1 text-base font-bold text-slate-900">
                    Твоё имя / Дом
                  </h2>
                  <p className="mb-3 text-xs text-slate-500">
                    Отобразится у соперника и в итоговом отчёте (для наблюдения
                    имя не требуется).
                  </p>
                  <input
                    type="text"
                    value={playerName}
                    onChange={(e) => handlePlayerNameChange(e.target.value)}
                    placeholder="Например: Дом Толанд"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-5 shadow-sm">
                  <h2 className="mb-1 text-base font-bold text-indigo-950">
                    Войти в комнату по коду
                  </h2>
                  <p className="mb-3 text-xs text-indigo-800">
                    Введи код комнаты: нажми «Войти», чтобы сразиться, или
                    «Наблюдать» — для контроля боя.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={joinCodeInput}
                      onChange={(e) =>
                        setJoinCodeInput(e.target.value.toUpperCase())
                      }
                      placeholder="DORN-XXXX"
                      className="min-w-[140px] flex-1 rounded-lg border border-indigo-300 bg-white px-3 py-2 font-mono text-sm font-bold uppercase text-slate-900 focus:border-indigo-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={pvpBusy}
                      onClick={handleJoinPvpRoom}
                      className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {pvpBusy ? '...' : 'Войти →'}
                    </button>
                    <button
                      type="button"
                      disabled={pvpBusy}
                      onClick={() => openRoomAsSpectator(joinCodeInput)}
                      className="rounded-lg border border-purple-300 bg-white px-3 py-2 text-sm font-semibold text-purple-800 shadow-sm hover:bg-purple-50 disabled:opacity-50"
                    >
                      👁 Наблюдать
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-5 text-lg font-bold text-slate-900">
                {mode === 'pvp'
                  ? 'Или создай новую комнату со своими правилами'
                  : 'Параметры матча на Арене'}
              </h2>

              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <label className="block text-sm font-semibold text-slate-800">
                    Суммарный бюджет очков на армию
                  </label>
                  <p className="mb-3 text-xs text-slate-500">
                    Оба участника получат одинаковое количество очков на покупку
                    солдат.
                  </p>
                  <input
                    type="number"
                    min={100}
                    step={500}
                    value={settings.budget}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        budget: Math.max(0, Number(e.target.value)),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                  <div className="mt-3 flex flex-wrap gap-2">
                    {BUDGET_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setSettings((prev) => ({ ...prev, budget: preset }))
                        }
                        className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                          settings.budget === preset
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {preset.toLocaleString('ru-RU')} очков
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-2 text-sm font-semibold text-slate-800">
                    Доступные войска
                  </div>
                  <p className="mb-3 text-xs text-slate-500">
                    Укрепления, щиты и волчьи ямы на Арене отключены.
                  </p>

                  <div className="space-y-2.5">
                    <label className="flex cursor-pointer items-center gap-3">
                      <input
                        type="checkbox"
                        checked={settings.allowNewUnits}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            allowNewUnits: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      <span className="text-sm text-slate-800">
                        Новые солдаты (с буквой <strong>N</strong>)
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-center gap-3">
                      <input
                        type="checkbox"
                        checked={settings.allowOldUnits}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            allowOldUnits: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      <span className="text-sm text-slate-800">
                        Старые солдаты (без буквы N)
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-center gap-3 pt-1 border-t border-slate-200">
                      <input
                        type="checkbox"
                        checked={settings.allowMercenaries}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            allowMercenaries: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      <span className="text-sm text-slate-800">
                        Разрешить наёмников (Безупречные, Арбалетчики,
                        Пехотинцы)
                      </span>
                    </label>
                  </div>

                  <div className="mt-3 text-xs text-slate-500">
                    В пуле сейчас: <strong>{availableUnits.length}</strong>{' '}
                    типов войск
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-2 text-sm font-semibold text-slate-800">
                    Персонажи для боя
                  </div>
                  <div className="space-y-2.5 mt-3">
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="radio"
                        name="heroMode"
                        checked={settings.heroMode === 'new'}
                        onChange={() =>
                          setSettings((prev) => ({ ...prev, heroMode: 'new' }))
                        }
                        className="mt-1 h-4 w-4"
                      />
                      <div>
                        <div className="text-sm font-medium text-slate-900">
                          Создать новых персонажей
                        </div>
                        <div className="text-xs text-slate-500">
                          Общий пул: по 10 баллов навыков и 30 бонусного HP на
                          каждого героя.
                        </div>
                      </div>
                    </label>

                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="radio"
                        name="heroMode"
                        checked={settings.heroMode === 'old'}
                        onChange={() =>
                          setSettings((prev) => ({ ...prev, heroMode: 'old' }))
                        }
                        className="mt-1 h-4 w-4"
                      />
                      <div>
                        <div className="text-sm font-medium text-slate-900">
                          Использовать старых персонажей
                        </div>
                        <div className="text-xs text-slate-500">
                          Выбор из готовых командиров ВПИ (Требор, Найра, Корвин
                          и др.).
                        </div>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-2 text-sm font-semibold text-slate-800">
                    Количество персонажей у каждого игрока
                  </div>
                  <p className="mb-3 text-xs text-slate-500">
                    {settings.heroMode === 'new'
                      ? `Суммарный пул: ${settings.heroCount * 10} баллов навыков и ${settings.heroCount * 30} HP`
                      : `Каждый игрок выставит по ${settings.heroCount} командир(а)`}
                  </p>
                  <div className="grid grid-cols-3 gap-3">
                    {([1, 2, 3] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => handleHeroCountChange(cnt)}
                        className={`rounded-lg border py-3 text-center font-bold transition ${
                          settings.heroCount === cnt
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                        }`}
                      >
                        {cnt} {cnt === 1 ? 'герой' : 'героя'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-1 text-sm font-semibold text-slate-800">
                    Правило при ничьей (50 раундов)
                  </div>
                  <p className="mb-3 text-xs text-slate-500">
                    {mode === 'pvp' ? (
                      <>
                        <strong>Игрок 1</strong> — создатель комнаты (
                        {playerName.trim() || 'ты'}), <strong>Игрок 2</strong> —
                        соперник, вошедший по коду. Если обе галочки выключены,
                        засчитывается обычная ничья без трофеев.
                      </>
                    ) : (
                      <>
                        <strong>Игрок 1</strong> — ты (
                        {playerName.trim() || 'Игрок 1'}),{' '}
                        <strong>Игрок 2</strong> — Бот. Если обе галочки
                        выключены, засчитывается обычная ничья без трофеев.
                      </>
                    )}
                  </p>

                  <div className="flex flex-wrap gap-6">
                    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-800 select-none">
                      <input
                        type="checkbox"
                        checked={settings.drawWinner === 'player1'}
                        onChange={() => handleDrawWinnerToggle('player1')}
                        className="h-4 w-4 rounded border-slate-300 cursor-pointer"
                      />
                      <span>
                        Победа при ничьей <strong>Игрока 1</strong>{' '}
                        <span className="text-xs text-slate-500">
                          (
                          {mode === 'pvp'
                            ? playerName.trim() || 'создатель'
                            : 'ты'}
                          )
                        </span>
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-800 select-none">
                      <input
                        type="checkbox"
                        checked={settings.drawWinner === 'player2'}
                        onChange={() => handleDrawWinnerToggle('player2')}
                        className="h-4 w-4 rounded border-slate-300 cursor-pointer"
                      />
                      <span>
                        Победа при ничьей <strong>Игрока 2</strong>{' '}
                        <span className="text-xs text-slate-500">
                          ({mode === 'pvp' ? 'соперник' : 'Бот'})
                        </span>
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                {mode === 'bot' ? (
                  <button
                    type="button"
                    onClick={goFromStep1ToStep2}
                    className="rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
                  >
                    Далее: Персонажи →
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={pvpBusy}
                    onClick={handleCreatePvpRoom}
                    className="rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {pvpBusy
                      ? 'Создаём комнату...'
                      : '⚔️ Создать комнату и перейти к персонажам →'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* ШАГ 2: СОЗДАНИЕ ИЛИ ВЫБОР ПЕРСОНАЖЕЙ                             */}
        {/* ================================================================ */}
        {step === 2 && !isSpectator && (
          <div className="space-y-5">
            {settings.heroMode === 'new' ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex flex-wrap gap-6">
                    <div>
                      <div className="text-xs text-slate-500">
                        Баллы навыков (остаток)
                      </div>
                      <div className="text-xl font-bold text-slate-900">
                        {maxSkillPool - usedSkillPoints}{' '}
                        <span className="text-sm font-normal text-slate-500">
                          / {maxSkillPool}
                        </span>
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">
                        Бонусное Здоровье HP (остаток)
                      </div>
                      <div className="text-xl font-bold text-emerald-700">
                        {maxHpPool - usedHpPoints}{' '}
                        <span className="text-sm font-normal text-slate-500">
                          / {maxHpPool}
                        </span>
                      </div>
                    </div>
                    <div className="text-xs text-slate-500 self-center max-w-xs">
                      Курс: <strong>1 балл</strong> = +2 Атаки, или +2 Морали,
                      или +0.1 к бонусу. Всё можно влить в одного героя или
                      поделить.
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={randomizeCustomHeroesStats}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      🎲 Случайно
                    </button>
                    <button
                      type="button"
                      onClick={resetCustomHeroesStats}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Сбросить очки
                    </button>
                  </div>
                </div>

                <div
                  className={`grid gap-5 ${
                    settings.heroCount === 1
                      ? 'md:grid-cols-1 max-w-2xl mx-auto'
                      : settings.heroCount === 2
                        ? 'md:grid-cols-2'
                        : 'lg:grid-cols-3'
                  }`}
                >
                  {customHeroes
                    .slice(0, settings.heroCount)
                    .map((hero, idx) => {
                      const heroPts = getHeroSkillPoints(hero);
                      return (
                        <div
                          key={hero.id}
                          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                        >
                          <div className="mb-3 flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                              Персонаж #{idx + 1}
                            </span>
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                              Вложено: {heroPts} б. / +{hero.healthBonus} HP
                            </span>
                          </div>

                          <div className="mb-4 flex gap-2">
                            <input
                              type="text"
                              value={hero.heroName}
                              onChange={(e) =>
                                updateCustomHeroName(idx, e.target.value)
                              }
                              placeholder="Имя персонажа"
                              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => randomizeSingleHeroName(idx)}
                              title="Случайное имя"
                              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm hover:bg-slate-100"
                            >
                              🎲
                            </button>
                          </div>

                          <div className="space-y-2.5 border-b border-slate-200 pb-4">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium text-slate-700">
                                Атака (+2 за балл)
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    adjustHeroSkillStat(idx, 'attackBonus', -1)
                                  }
                                  disabled={hero.attackBonus <= 0}
                                  className="h-7 w-7 rounded border border-slate-300 font-bold disabled:opacity-40 hover:bg-slate-100"
                                >
                                  −
                                </button>
                                <span className="w-10 text-center font-bold">
                                  +{hero.attackBonus}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    adjustHeroSkillStat(idx, 'attackBonus', 1)
                                  }
                                  disabled={usedSkillPoints >= maxSkillPool}
                                  className="h-7 w-7 rounded border border-slate-300 font-bold disabled:opacity-40 hover:bg-slate-100"
                                >
                                  +
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium text-slate-700">
                                Мораль (+2 за балл)
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    adjustHeroSkillStat(
                                      idx,
                                      'moralityBonus',
                                      -1,
                                    )
                                  }
                                  disabled={hero.moralityBonus <= 0}
                                  className="h-7 w-7 rounded border border-slate-300 font-bold disabled:opacity-40 hover:bg-slate-100"
                                >
                                  −
                                </button>
                                <span className="w-10 text-center font-bold">
                                  +{hero.moralityBonus}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    adjustHeroSkillStat(idx, 'moralityBonus', 1)
                                  }
                                  disabled={usedSkillPoints >= maxSkillPool}
                                  className="h-7 w-7 rounded border border-slate-300 font-bold disabled:opacity-40 hover:bg-slate-100"
                                >
                                  +
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center justify-between text-sm pt-1">
                              <span className="font-medium text-emerald-800">
                                Здоровье (пул HP)
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => adjustHeroHp(idx, -10)}
                                  disabled={hero.healthBonus < 10}
                                  className="h-7 px-1.5 rounded border border-emerald-300 text-xs font-bold text-emerald-800 disabled:opacity-40 hover:bg-emerald-50"
                                >
                                  -10
                                </button>
                                <button
                                  type="button"
                                  onClick={() => adjustHeroHp(idx, -5)}
                                  disabled={hero.healthBonus < 5}
                                  className="h-7 w-7 rounded border border-emerald-300 font-bold text-emerald-800 disabled:opacity-40 hover:bg-emerald-50"
                                >
                                  −
                                </button>
                                <span className="w-10 text-center font-bold text-emerald-700">
                                  +{hero.healthBonus}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => adjustHeroHp(idx, 5)}
                                  disabled={usedHpPoints + 5 > maxHpPool}
                                  className="h-7 w-7 rounded border border-emerald-300 font-bold text-emerald-800 disabled:opacity-40 hover:bg-emerald-50"
                                >
                                  +
                                </button>
                                <button
                                  type="button"
                                  onClick={() => adjustHeroHp(idx, 10)}
                                  disabled={usedHpPoints + 10 > maxHpPool}
                                  className="h-7 px-1.5 rounded border border-emerald-300 text-xs font-bold text-emerald-800 disabled:opacity-40 hover:bg-emerald-50"
                                >
                                  +10
                                </button>
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 space-y-2">
                            <div className="text-xs font-semibold uppercase text-slate-400">
                              Бонусы (+0.1 за балл)
                            </div>
                            {MULTIPLIER_FIELDS.map((field) => (
                              <div
                                key={field.key}
                                className="flex items-center justify-between text-xs"
                              >
                                <span
                                  className={
                                    field.group === 'attack'
                                      ? 'text-slate-700'
                                      : 'text-indigo-700'
                                  }
                                >
                                  {field.label}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      adjustHeroMultiplier(idx, field.key, -1)
                                    }
                                    disabled={hero[field.key] <= 1}
                                    className="h-6 w-6 rounded border border-slate-300 font-bold disabled:opacity-40 hover:bg-slate-100"
                                  >
                                    −
                                  </button>
                                  <span className="w-10 text-center font-mono font-bold">
                                    ×{hero[field.key].toFixed(1)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      adjustHeroMultiplier(idx, field.key, 1)
                                    }
                                    disabled={usedSkillPoints >= maxSkillPool}
                                    className="h-6 w-6 rounded border border-slate-300 font-bold disabled:opacity-40 hover:bg-slate-100"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Выбор готовых персонажей
                    </h2>
                    <p className="text-xs text-slate-500">
                      Выбрано: <strong>{selectedOldHeroIds.length}</strong> из{' '}
                      <strong>{settings.heroCount}</strong>
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {selectableOldHeroes.map((hero) => {
                    const isSelected = selectedOldHeroIds.includes(hero.id);
                    return (
                      <button
                        key={hero.id}
                        type="button"
                        onClick={() => toggleOldHeroSelection(hero.id)}
                        className={`rounded-lg border p-3 text-left transition ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm text-slate-900">
                            {hero.heroName.trim()}
                          </span>
                          {isSelected && (
                            <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                              ВЫБРАН
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-2 text-xs text-slate-600">
                          <span>Атк: +{hero.attackBonus}</span>
                          <span>HP: +{hero.healthBonus}</span>
                          <span>Мор: +{hero.moralityBonus}</span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500">
                          Атк: К×{hero.attackHorseman} М×{hero.attackSwordsman}{' '}
                          П×{hero.attackSpearman} | Тыл: К×
                          {hero.defenseHorseman} М×{hero.defenseSword} П×
                          {hero.defenseSpear}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              {mode === 'bot' ? (
                <button
                  type="button"
                  onClick={() => {
                    setNotice(null);
                    setStep(1);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  ← Назад
                </button>
              ) : (
                <div className="text-xs text-slate-500">
                  Настройки матча зафиксированы комнатой
                </div>
              )}
              <button
                type="button"
                onClick={goFromStep2ToStep3}
                className="rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
              >
                Далее: Набор армии →
              </button>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* ШАГ 3: НАБОР АРМИИ (ЗАКУПКА СОЛДАТ)                              */}
        {/* ================================================================ */}
        {step === 3 && !isSpectator && (
          <div className="space-y-5">
            <div className="sticky top-2 z-10 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white/95 p-4 shadow-sm backdrop-blur">
              <div className="flex flex-wrap gap-6">
                <div>
                  <div className="text-xs text-slate-500">Остаток бюджета</div>
                  <div
                    className={`text-xl font-bold ${
                      remainingArmyPoints === 0
                        ? 'text-emerald-700'
                        : 'text-slate-900'
                    }`}
                  >
                    {remainingArmyPoints.toLocaleString('ru-RU')}{' '}
                    <span className="text-sm font-normal text-slate-500">
                      / {settings.budget.toLocaleString('ru-RU')}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Куплено бойцов</div>
                  <div className="text-xl font-bold text-slate-900">
                    {totalPurchasedSoldiers.toLocaleString('ru-RU')}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleAutoBuyPlayer}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  🎲 Автозакупка
                </button>
                <button
                  type="button"
                  onClick={() => setPlayerArmyCounts({})}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Очистить
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-100 text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Юнит</th>
                    <th className="px-3 py-3 text-center">Цена</th>
                    <th className="px-3 py-3 text-center">
                      Статы (Атк/HP/Мор)
                    </th>
                    <th className="px-4 py-3 text-right">Количество</th>
                    <th className="px-4 py-3 text-right">Сумма</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {availableUnits.map((unit) => {
                    const price = getUnitArenaPrice(unit);
                    const qty = playerArmyCounts[unit.id] || 0;
                    const badge = getUnitRoleBadge(unit);
                    const maxAdd =
                      price > 0 ? Math.floor(remainingArmyPoints / price) : 0;

                    return (
                      <tr
                        key={unit.id}
                        className={
                          qty > 0 ? 'bg-emerald-50/40' : 'hover:bg-slate-50'
                        }
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900">
                              {unit.name}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${badge.className}`}
                            >
                              {badge.text}
                            </span>
                            {unit.isMercenary && (
                              <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                Наёмник
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center font-bold text-slate-800">
                          {price}
                        </td>
                        <td className="px-3 py-3 text-center text-xs text-slate-600">
                          {unit.attack}
                          {unit.distanceAttack > 0
                            ? ` (+${unit.distanceAttack} дальн.)`
                            : ''}{' '}
                          / {unit.health} / {unit.morality}%
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setUnitCount(unit, qty - 50)}
                              disabled={qty === 0}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold hover:bg-slate-100 disabled:opacity-40"
                            >
                              -50
                            </button>
                            <button
                              type="button"
                              onClick={() => setUnitCount(unit, qty - 10)}
                              disabled={qty === 0}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold hover:bg-slate-100 disabled:opacity-40"
                            >
                              -10
                            </button>
                            <input
                              type="number"
                              min={0}
                              value={qty}
                              onChange={(e) =>
                                setUnitCount(unit, Number(e.target.value))
                              }
                              className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-center text-sm font-bold"
                            />
                            <button
                              type="button"
                              onClick={() => setUnitCount(unit, qty + 10)}
                              disabled={maxAdd === 0}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold hover:bg-slate-100 disabled:opacity-40"
                            >
                              +10
                            </button>
                            <button
                              type="button"
                              onClick={() => setUnitCount(unit, qty + 50)}
                              disabled={maxAdd === 0}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold hover:bg-slate-100 disabled:opacity-40"
                            >
                              +50
                            </button>
                            <button
                              type="button"
                              onClick={() => setUnitCount(unit, qty + maxAdd)}
                              disabled={maxAdd === 0}
                              className="rounded bg-slate-800 px-2 py-1 text-xs font-semibold text-white hover:bg-slate-900 disabled:opacity-40"
                            >
                              Макс
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-800">
                          {(qty * price).toLocaleString('ru-RU')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setNotice(null);
                  setStep(2);
                }}
                className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                ← Назад
              </button>
              <button
                type="button"
                onClick={goFromStep3ToStep4}
                className="rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
              >
                Далее: Расстановка и Бой →
              </button>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* ШАГ 4: РАССТАНОВКА ВОЙСК, НАБЛЮДЕНИЕ И ЗАПУСК БОЯ                */}
        {/* ================================================================ */}
        {step === 4 && (
          <div className="space-y-6">
            {/* Панель контроля матча для наблюдателя (Мастера) */}
            {isSpectator && pvpRoom && (
              <div className="rounded-xl border border-purple-200 bg-purple-50/70 p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-base font-bold text-purple-950">
                      👁 Контроль боя — Комната {pvpRoom.code}
                    </h2>
                    <p className="mt-1 text-xs text-purple-800">
                      {formatSettingsSummary(pvpRoom.settings)}
                    </p>
                  </div>
                  {!bothPvpReady && (
                    <button
                      type="button"
                      disabled={pvpBusy}
                      onClick={handleRefreshPvpRoom}
                      className="rounded-lg border border-purple-300 bg-white px-3 py-1.5 text-xs font-semibold text-purple-900 hover:bg-purple-100"
                    >
                      🔄 Обновить статус
                    </button>
                  )}
                </div>

                {!bothPvpReady && (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-purple-200 bg-white p-3 text-xs">
                      <div className="text-slate-500">Игрок 1</div>
                      <div className="mt-0.5 text-sm font-bold text-slate-900">
                        {pvpRoom.player1_name}
                      </div>
                      <div className="mt-1 font-medium text-slate-700">
                        {pvpRoom.player1_ready
                          ? '✅ Расстановка зафиксирована'
                          : '⏳ Собирает и расставляет армию...'}
                      </div>
                    </div>
                    <div className="rounded-lg border border-purple-200 bg-white p-3 text-xs">
                      <div className="text-slate-500">Игрок 2</div>
                      <div className="mt-0.5 text-sm font-bold text-slate-900">
                        {pvpRoom.player2_name || 'Ожидание входа...'}
                      </div>
                      <div className="mt-1 font-medium text-slate-700">
                        {pvpRoom.player2_ready
                          ? '✅ Расстановка зафиксирована'
                          : pvpRoom.player2_name
                            ? '⏳ Собирает и расставляет армию...'
                            : '⏳ Соперник ещё не зашёл'}
                      </div>
                    </div>
                  </div>
                )}

                {!bothPvpReady && (
                  <p className="mt-3 text-xs text-purple-700">
                    Для честности расстановки скрыты до готовности обоих
                    игроков. Как только оба нажмут «Готов», бой рассчитается и
                    откроется здесь автоматически.
                  </p>
                )}
              </div>
            )}

            {/* Редактор расстановки (скрыт у наблюдателя и после завершения PvP-боя) */}
            {!(mode === 'pvp' && (bothPvpReady || isSpectator)) && (
              <>
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Твой резерв войск (расставлено {totalPlacedSoldiers} из{' '}
                        {totalPurchasedSoldiers})
                      </h2>
                      <p className="text-xs text-slate-500">
                        {mode === 'pvp' && myPvpReady
                          ? 'Расстановка зафиксирована и отправлена в комнату.'
                          : 'Распредели купленные отряды и командиров по 4 секторам.'}
                      </p>
                    </div>
                    {!(mode === 'pvp' && myPvpReady) && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleAutoArrangePlayer}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          🎲 Авторасстановка
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPlayerArrangement(createEmptyArrangement())
                          }
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Очистить поле
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {purchasedUnitsList.map((item) => (
                      <div
                        key={item.unit.id}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                          item.unplaced === 0
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-amber-300 bg-amber-50 text-amber-900'
                        }`}
                      >
                        <strong>{item.unit.name}:</strong> осталось{' '}
                        <strong>{item.unplaced}</strong> / {item.purchased}
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  className={`grid gap-4 md:grid-cols-2 ${
                    mode === 'pvp' && myPvpReady
                      ? 'opacity-70 pointer-events-none'
                      : ''
                  }`}
                >
                  {FLANK_KEYS.map((flank) => {
                    const flankData = playerArrangement[flank];
                    return (
                      <div
                        key={flank}
                        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                      >
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                          <div>
                            <h3 className="font-bold text-slate-900">
                              {FLANK_LABELS[flank]}
                            </h3>
                            <p className="text-[11px] text-slate-500">
                              {FLANK_HINTS[flank]}
                            </p>
                          </div>

                          <select
                            value={flankData.heroId ?? ''}
                            onChange={(e) =>
                              setFlankHero(
                                flank,
                                e.target.value ? Number(e.target.value) : null,
                              )
                            }
                            className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                          >
                            <option value="">Без персонажа</option>
                            {activePlayerHeroes.map((h) => (
                              <option key={h.id} value={h.id}>
                                {h.heroName.trim()} (А+{h.attackBonus} М+
                                {h.moralityBonus} HP+{h.healthBonus})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-2">
                          {flankData.rows.map((row, rowIdx) => (
                            <div
                              key={rowIdx}
                              className="flex items-center gap-2 text-xs"
                            >
                              <span className="w-12 font-semibold text-slate-500">
                                Ряд {rowIdx + 1}
                              </span>
                              <select
                                value={row.unitId ?? ''}
                                onChange={(e) =>
                                  setRowUnit(
                                    flank,
                                    rowIdx,
                                    e.target.value
                                      ? Number(e.target.value)
                                      : null,
                                  )
                                }
                                className="flex-1 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
                              >
                                <option value="">— Пусто —</option>
                                {purchasedUnitsList.map((item) => {
                                  const availableHere =
                                    item.unplaced +
                                    (row.unitId === item.unit.id
                                      ? row.count
                                      : 0);
                                  return (
                                    <option
                                      key={item.unit.id}
                                      value={item.unit.id}
                                      disabled={availableHere <= 0}
                                    >
                                      {item.unit.name} (дост. {availableHere})
                                    </option>
                                  );
                                })}
                              </select>
                              <input
                                type="number"
                                min={0}
                                disabled={row.unitId === null}
                                value={row.count}
                                onChange={(e) =>
                                  setRowCount(
                                    flank,
                                    rowIdx,
                                    Number(e.target.value),
                                  )
                                }
                                className="w-20 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-center font-bold disabled:bg-slate-100"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Панель действий */}
            {mode === 'bot' ? (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNotice(null);
                      setStep(3);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    ← К закупке
                  </button>
                  <button
                    type="button"
                    onClick={generateNewBot}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    🔄 Другой соперник (Бот)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleStartBotBattle}
                  className="rounded-lg bg-red-600 px-8 py-3 text-base font-bold text-white shadow-md transition hover:bg-red-700 active:scale-[0.99]"
                >
                  ⚔️ Запустить бой!
                </button>
              </div>
            ) : isSpectator ? null : !myPvpReady ? (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <button
                  type="button"
                  onClick={() => {
                    setNotice(null);
                    setStep(3);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  ← К закупке
                </button>

                <button
                  type="button"
                  disabled={pvpBusy}
                  onClick={handleSubmitPvpReady}
                  className="rounded-lg bg-emerald-600 px-8 py-3 text-base font-bold text-white shadow-md transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  {pvpBusy
                    ? 'Отправляем...'
                    : '✅ Готов к бою (зафиксировать расстановку)'}
                </button>
              </div>
            ) : !bothPvpReady ? (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-300 bg-amber-50 p-5 shadow-sm">
                <div>
                  <h3 className="text-base font-bold text-amber-950">
                    ⏳ Твоя армия готова! Ждём соперника...
                  </h3>
                  <p className="text-xs text-amber-800 mt-1">
                    {opponentName
                      ? `${opponentName} ещё собирает или расставляет войска. Бой начнётся автоматически, как только он нажмёт «Готов».`
                      : `Отправь код комнаты ${pvpRoom?.code} или ссылку сопернику. Как только оба будут готовы, бой запустится сам.`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={pvpBusy}
                  onClick={handleRefreshPvpRoom}
                  className="rounded-lg border border-amber-400 bg-white px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  🔄 Проверить статус
                </button>
              </div>
            ) : null}

            {/* Результаты боя, раскрытие армий и детальный лог */}
            {logsData.length > 0 && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                  <div className="text-sm font-semibold text-slate-800">
                    <span className="text-emerald-700">
                      Игрок 1:{' '}
                      {mode === 'pvp' && pvpRoom
                        ? pvpRoom.player1_name
                        : playerName.trim() || 'Ты'}
                    </span>
                    <span className="mx-3 text-slate-400">vs</span>
                    <span className="text-indigo-700">
                      Игрок 2:{' '}
                      {mode === 'pvp' && pvpRoom
                        ? pvpRoom.player2_name || 'Соперник'
                        : `Бот (${botState?.doctrineName || 'ИИ'})`}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleCopyBattleReport}
                      className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      {copiedLabel === 'report'
                        ? '✓ Отчёт скопирован!'
                        : '📋 Скопировать отчёт для чата'}
                    </button>
                    {mode === 'pvp' && (
                      <button
                        type="button"
                        onClick={handleLeavePvpRoom}
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        {isSpectator ? 'К списку / Назад' : 'Новый бой'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-700 bg-slate-900 p-4 text-white shadow-lg">
                  <BattleResults
                    resultBattleData={resultBattleData}
                    logsData={logsData}
                    drawWinner={activeDrawWinner}
                  />
                </div>

                {mode === 'bot' && botState && (
                  <RevealedArmyCard
                    title={`Соперник (Игрок 2 — Бот): ${botState.doctrineName}`}
                    subtitle={`Потрачено бюджета: ${botState.spentPoints.toLocaleString('ru-RU')} / ${settings.budget.toLocaleString('ru-RU')} очков`}
                    heroes={botState.heroes}
                    arrangement={botState.arrangement}
                    allUnitsMap={allUnitsMap}
                  />
                )}

                {mode === 'pvp' &&
                  pvpRoom?.player1_data &&
                  pvpRoom?.player2_data && (
                    <div className="space-y-4">
                      <RevealedArmyCard
                        title={`Игрок 1 — ${pvpRoom.player1_name}`}
                        subtitle={`Потрачено бюджета: ${pvpRoom.player1_data.spentPoints.toLocaleString('ru-RU')} / ${pvpRoom.settings.budget.toLocaleString('ru-RU')} очков`}
                        heroes={pvpRoom.player1_data.heroes}
                        arrangement={pvpRoom.player1_data.arrangement}
                        allUnitsMap={allUnitsMap}
                      />
                      <RevealedArmyCard
                        title={`Игрок 2 — ${pvpRoom.player2_name || 'Соперник'}`}
                        subtitle={`Потрачено бюджета: ${pvpRoom.player2_data.spentPoints.toLocaleString('ru-RU')} / ${pvpRoom.settings.budget.toLocaleString('ru-RU')} очков`}
                        heroes={pvpRoom.player2_data.heroes}
                        arrangement={pvpRoom.player2_data.arrangement}
                        allUnitsMap={allUnitsMap}
                      />
                    </div>
                  )}

                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <Logs logsData={logsData} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ArenaPage;
