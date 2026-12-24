import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { MenuKey, MenuItem } from '@/types/menu';

type MenuButtonProps = {
  menuKey: Exclude<MenuKey, null>;
  label: string;
  items: { href: string; label: string }[];
  activeMenu: MenuKey;
  setActiveMenu: (m: MenuKey) => void;
};

export function MenuButton({
  menuKey,
  label,
  items,
  activeMenu,
  setActiveMenu,
}: MenuButtonProps) {
  const open = activeMenu === menuKey; // открыто ли именно это меню
  const menuRef = useRef<HTMLDivElement>(null);

  // Закрытие по клику мимо меню
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (
        open &&
        menuRef.current &&
        !menuRef.current.contains(e.target as Node)
      ) {
        setActiveMenu(null);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open, setActiveMenu]);

  return (
    <div ref={menuRef} className="relative">
      <button
        // клик: если открыто — закрыть, если нет — открыть
        onClick={() => setActiveMenu(open ? null : menuKey)}
        // наведение: сразу открываем своё (второе закроется само)
        onMouseEnter={() => setActiveMenu(menuKey)}
        className="block transition hover:text-blue-500 lg:p-2"
        aria-expanded={open}
        aria-haspopup="true"
      >
        <h2>
          {label} {open ? '▾' : '▸'}
        </h2>
      </button>

      {open && (
        <ul
          className="absolute left-0 top-full mt-1 w-48 bg-white border border-gray-200 rounded-lg shadow-lg py-2 z-50"
          onMouseLeave={() => setActiveMenu(null)}
        >
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={() => setActiveMenu(null)}
                className="block px-4 py-3 text-sm text-gray-800 transition hover:bg-blue-50 hover:text-blue-600"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
