// components/Header/header.tsx
'use client';

import { useAuth } from '@/lib/useAuth';
import Link from 'next/link';

import { useState } from 'react';
import { MenuButton } from '../MenuButton';
import { AuthActions } from '@/components/AuthActions';

import { MenuKey } from '@/types/menu';

const PLAYER_ITEMS = [
  { href: '/user_heroes', label: 'Персонажи' },
  // { href: '/armies', label: 'Армии' },
  // { href: '/feuds', label: 'Феоды' },
];

const ADMIN_ITEMS = [
  { href: '/admin/hero_locations', label: 'Размещение персонажей' },
];

const INFO_ITEMS = [
  { href: '/stats_feods_limits', label: 'Феоды' },
  { href: '/info/stats_fortifications_mb', label: 'Стены' },
  { href: '/info/stats_heroes_mb', label: 'Персонажи' },
  { href: '/info/price_units', label: 'Цены юнитов' },
  { href: '/info/stats_units', label: 'Параметры юнитов' },
  { href: '/info/stats_units_mb', label: 'Параметры юнитов mb' },
];

const Header = () => {
  const { isAuthenticated, isAdmin, userName, loading } = useAuth();
  const [activeMenu, setActiveMenu] = useState<MenuKey>(null);

  // Пока сессия не определилась, ничего не показываем —
  // иначе меню мигает: сначала «Войти», потом админ-панель
  if (loading) {
    return null;
  }

  return (
    <>
      <nav
        className="mb-5 flex w-full items-center justify-between bg-white py-2 text-neutral-600 shadow-lg hover:text-neutral-700 focus:text-neutral-700 dark:bg-neutral-600 dark:text-neutral-200 md:flex-wrap md:justify-start"
        data-te-navbar-ref
      >
        <div className="flex w-full flex-wrap items-center justify-between px-3">
          <div>
            <ul
              className="mr-auto flex flex-col lg:flex-row"
              data-te-navbar-nav-ref
            >
              <MenuButton
                menuKey="player"
                label="Игрок"
                items={PLAYER_ITEMS}
                activeMenu={activeMenu}
                setActiveMenu={setActiveMenu}
              />
              {isAdmin && (
                <MenuButton
                  menuKey="admin"
                  label="Админ-панель"
                  items={ADMIN_ITEMS}
                  activeMenu={activeMenu}
                  setActiveMenu={setActiveMenu}
                />
              )}
              <MenuButton
                menuKey="info"
                label="Справочник"
                items={INFO_ITEMS}
                activeMenu={activeMenu}
                setActiveMenu={setActiveMenu}
              />
            </ul>
          </div>
          <div>
            <ul
              className="mr-auto flex flex-col items-center lg:flex-row"
              data-te-navbar-nav-ref
            >
              <li>
                <Link
                  href="/unit-calculator"
                  className="block transition hover:text-blue-500 lg:p-2"
                >
                  <h2>Создание юнитов</h2>
                </Link>
              </li>
              <li>
                <Link
                  href="/battle-calculator"
                  className="block transition hover:text-blue-500 lg:p-2"
                >
                  <h2>Калькулятор</h2>
                </Link>
              </li>
              <li>
                <Link
                  href="/arena"
                  className="block transition hover:text-blue-500 lg:p-2"
                >
                  <h2>Арена</h2>
                </Link>
              </li>
              <li>
                <Link
                  href="/map"
                  className="block transition hover:text-blue-500 lg:p-2"
                >
                  <h2>Карта</h2>
                </Link>
              </li>

              {/* Имя игрока — отдельный элемент */}
              <li className="font-semibold lg:p-2">
                {isAuthenticated && userName ? (
                  <h2>{userName}</h2>
                ) : (
                  <h2 className="text-neutral-400">&nbsp;</h2>
                )}
              </li>

              {/* Кнопка входа/выхода — отдельный элемент */}
              <li>
                <AuthActions isAuthenticated={isAuthenticated} />
              </li>
            </ul>
          </div>
        </div>
      </nav>
    </>
  );
};

export default Header;
