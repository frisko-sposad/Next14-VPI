'use client';
import Link from 'next/link';
import AuthMenu from '../AuthMenu';

import { useState, useRef, useEffect } from 'react';
import { MenuButton } from '../MenuButton';

type MenuKey = 'player' | 'info' | null;

const PLAYER_ITEMS = [
  { href: '/user_heroes', label: 'Персонажи' },
  // { href: '/armies', label: 'Армии' },
  // { href: '/feuds', label: 'Феоды' },
];

const INFO_ITEMS = [
  { href: '/stats_feods_limits', label: 'Феоды' },
  { href: '/stats_fortifications', label: 'Стены' },
  { href: '/stats_heroes', label: 'Персонажи' },
  { href: '/price_units', label: 'Цены юнитов' },
  { href: '/stats_units', label: 'Параметры юнитов' },
];

const Header = () => {
  const [activeMenu, setActiveMenu] = useState<MenuKey>(null);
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
              className="mr-auto flex flex-col lg:flex-row"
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
              <li>
                <h2>
                  <AuthMenu />
                </h2>
              </li>
            </ul>
          </div>
        </div>
      </nav>
    </>
  );
};

export default Header;
