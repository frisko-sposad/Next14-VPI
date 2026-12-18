'use client';

import React, { useState } from 'react';
import { Weapon } from '@/public/database/units-data';
import Header from '@/components/Header/header';

// ===== Базовые значения заготовки =====
const BASE = {
  attack: 30,
  distanceAttack: 0,
  health: 300,
  morality: 30,
  multiplier: 1,
};

// ===== Стоимость улучшений (очков за 1 шаг) =====
const STEP = {
  attack: 2, // 1 очко = +2 атаки
  morality: 2, // 1 очко = +2 морали
  health: 10, // 1 очко = +10 здоровья
  multiplier: 0.1, // 1 очко = +0.1 множителя
  distanceAttack: 1, // 1 очко = +1 дальности
};

// ===== Как зарабатываются очки =====
const EARN = {
  resourcePerUnit: 1, // очков за каждую единицу ресурса
  salaryStep: 2, // жалование меняется шагами по 2
  salaryPerStep: 1, // очков за каждый шаг жалования
};

const MULT_KEYS = [
  'attackHorseman',
  'attackSwordsman',
  'attackSpearman',
  'defenseHorseman',
  'defenseSword',
  'defenseSpear',
] as const;

type MultKey = (typeof MULT_KEYS)[number];

const MULT_LABELS: Record<MultKey, string> = {
  attackHorseman: 'Атака против конницы',
  attackSwordsman: 'Атака против мечников',
  attackSpearman: 'Атака против копейщиков',
  defenseHorseman: 'Защита от конницы',
  defenseSword: 'Защита от мечей',
  defenseSpear: 'Защита от копий',
};

export default function UnitCreatorPage() {
  const [name, setName] = useState('');
  const [horse, setHorse] = useState(false);
  const [bow, setBow] = useState(false);
  const [weapon, setWeapon] = useState<Weapon>(Weapon.sword);

  const [iron, setIron] = useState(0);
  const [tree, setTree] = useState(0);
  const [skins, setSkins] = useState(0);
  const [horses, setHorses] = useState(0);
  const [price, setPrice] = useState(0); // жалование

  const [attack, setAttack] = useState(BASE.attack);
  const [distanceAttack, setDistanceAttack] = useState(BASE.distanceAttack);
  const [health, setHealth] = useState(BASE.health);
  const [morality, setMorality] = useState(BASE.morality);

  const [mult, setMult] = useState<Record<MultKey, number>>(
    Object.fromEntries(MULT_KEYS.map((k) => [k, BASE.multiplier])) as Record<
      MultKey,
      number
    >,
  );

  // ===== Расчёт очков =====
  const earnedPoints =
    (iron + tree + skins + horses) * EARN.resourcePerUnit +
    Math.floor(price / EARN.salaryStep) * EARN.salaryPerStep;

  // траты могут быть отрицательными: стат ниже базы ВЕРНУЛ очки
  const spentPoints = Number(
    (
      (attack - BASE.attack) / STEP.attack +
      (distanceAttack - BASE.distanceAttack) / STEP.distanceAttack +
      (health - BASE.health) / STEP.health +
      (morality - BASE.morality) / STEP.morality +
      MULT_KEYS.reduce(
        (sum, k) => sum + (mult[k] - BASE.multiplier) / STEP.multiplier,
        0,
      )
    ).toFixed(2),
  );

  const leftPoints = Number((earnedPoints - spentPoints).toFixed(2));
  const canSpend = leftPoints >= 1;

  const bump = (value: number, step: number, min: number, delta: number) => {
    if (delta > 0 && !canSpend) return;
    const next = Number((value + delta * step).toFixed(2));
    return next < min ? min : next;
  };

  const handleSubmit = () => {
    if (!name.trim()) {
      alert('Укажите название юнита');
      return;
    }

    const unit = {
      id: Date.now(), // временный id — при сохранении в базу заменить на настоящий
      name: name.trim(),
      horse,
      bow,
      weapon,
      attack,
      distanceAttack,
      health,
      morality,
      size: 2, // устарело, оставлено для совместимости с squadUnitOld
      price,
      ...mult,
      ready: true,
      iron,
      tree,
      skins,
      horses,
    };

    // TODO: отправить на бэкенд или добавить в unitsData
    console.log('Новый юнит:', unit);
    alert(JSON.stringify(unit, null, 2));
  };

  const numInputClass =
    'w-20 rounded-md border border-gray-300 px-2 py-1 text-center';
  const stepperBtnClass =
    'h-8 w-8 rounded-md bg-green-300 text-white hover:bg-green-500 active:bg-green-700 disabled:cursor-not-allowed disabled:bg-gray-200';

  const renderStatRow = (
    label: string,
    value: number,
    step: number,
    min: number,
    onChange: (v: number) => void,
  ) => (
    <div className="flex items-center justify-between gap-4">
      <span>
        {label}
        {value < (min === 0 ? 0 : min) && (
          <span className="ml-1 text-xs text-blue-500">+очки</span>
        )}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={stepperBtnClass}
          disabled={value <= min}
          onClick={() => onChange(bump(value, step, min, -1)!)}
        >
          −
        </button>
        <span className="w-16 text-center font-semibold">{value}</span>
        <button
          type="button"
          className={stepperBtnClass}
          disabled={!canSpend}
          onClick={() => onChange(bump(value, step, min, 1)!)}
        >
          +
        </button>
      </div>
    </div>
  );

  return (
    <>
      <Header />
      <div className="mx-auto max-w-2xl p-4">
        <h1 className="mb-4 text-xl font-bold">Создание нового юнита</h1>

        {/* ==== Основные поля ==== */}
        <div className="mb-6 space-y-3 rounded-md border p-4">
          <div className="flex items-center gap-4">
            <label className="w-40">Название</label>
            <input
              type="text"
              className="flex-1 rounded-md border border-gray-300 px-2 py-1"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-4">
            <span className="w-40">Тип оружия</span>
            <select
              className="rounded-md border border-gray-300 px-2 py-1"
              value={weapon}
              onChange={(e) => setWeapon(Number(e.target.value))}
            >
              <option value={Weapon.sword}>Меч</option>
              <option value={Weapon.spear}>Копьё</option>
            </select>
          </div>

          <div className="flex gap-6">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={horse}
                onChange={(e) => setHorse(e.target.checked)}
              />
              На коне
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={bow}
                onChange={(e) => setBow(e.target.checked)}
              />
              Лучник
            </label>
          </div>
        </div>

        {/* ==== Заработок очков ==== */}
        <div className="mb-6 rounded-md border p-4">
          <h2 className="mb-3 font-semibold">
            Стоимость юнита (зарабатывает очки)
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ['Металл', iron, setIron],
                ['Дерево', tree, setTree],
                ['Кожа', skins, setSkins],
                ['Лошади', horses, setHorses],
              ] as const
            ).map(([label, value, setter]) => (
              <div key={label} className="flex items-center gap-2">
                <label className="w-24">{label}</label>
                <input
                  type="number"
                  min={0}
                  className={numInputClass}
                  value={value}
                  onChange={(e) => setter(Math.max(0, Number(e.target.value)))}
                />
              </div>
            ))}
            <div className="flex items-center gap-2">
              <label className="w-24">Жалование</label>
              <input
                type="number"
                min={0}
                step={EARN.salaryStep}
                className={numInputClass}
                value={price}
                onChange={(e) => {
                  const v = Math.max(0, Number(e.target.value));
                  setPrice(Math.round(v / EARN.salaryStep) * EARN.salaryStep);
                }}
              />
            </div>
          </div>
        </div>

        {/* ==== Траты очков ==== */}
        <div className="mb-6 space-y-3 rounded-md border p-4">
          <h2 className="mb-3 font-semibold">Характеристики</h2>
          {/* минимум теперь 0 — ниже базы опускаться можно */}
          {renderStatRow('Атака', attack, STEP.attack, 0, setAttack)}
          {renderStatRow('Мораль', morality, STEP.morality, 0, setMorality)}
          {renderStatRow('Здоровье', health, STEP.health, 0, setHealth)}
          {renderStatRow(
            'Дальность атаки',
            distanceAttack,
            STEP.distanceAttack,
            0,
            setDistanceAttack,
          )}

          {MULT_KEYS.map((key) =>
            renderStatRow(
              MULT_LABELS[key],
              mult[key],
              STEP.multiplier,
              0,
              (v) => setMult((prev) => ({ ...prev, [key]: v })),
            ),
          )}
        </div>

        {/* ==== Баланс очков ==== */}
        <div className="sticky bottom-4 mb-6 flex items-center justify-around rounded-md border bg-white p-4 shadow-lg">
          <span>
            Заработано: <b>{earnedPoints}</b>
          </span>
          <span>
            Потрачено: <b>{spentPoints}</b>
          </span>
          <span className={leftPoints < 0 ? 'text-red-500' : 'text-green-600'}>
            Доступно: <b>{leftPoints}</b>
          </span>
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={handleSubmit}
            className="w-32 rounded-md bg-green-300 py-2 text-white hover:bg-green-500 active:bg-green-700"
          >
            Создать
          </button>
        </div>
      </div>
    </>
  );
}
