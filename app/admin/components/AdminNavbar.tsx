'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

const links = [
  { href: '/admin/dashboard', label: 'Dashboard' },
  { href: '/admin/guru', label: 'Kelola Guru' },
];

export default function AdminNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const dark = localStorage.getItem('theme') === 'dark';
    setIsDark(dark);
    document.documentElement.classList.toggle('dark', dark);
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    localStorage.setItem('theme', nextDark ? 'dark' : 'light');
    document.documentElement.classList.toggle('dark', nextDark);
  };

  const logout = async () => {
    await supabase.auth.signOut();
    router.replace('/admin/login');
  };

  return (
    <nav className="admin-navbar ios-glass-card sticky top-3 z-40 mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 rounded-full border border-white/80 px-4 py-2.5 shadow-lg dark:border-white/10 sm:px-5">
      <div className="flex min-w-0 items-center gap-3 overflow-x-auto">
        <Link href="/admin/dashboard" className="flex shrink-0 items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-white/10 dark:bg-slate-800">
            <img src="/logo.png" alt="Logo SMP Muhammadiyah Kembaran" className="h-full w-full object-contain" />
          </span>
          <span className="hidden text-sm font-bold leading-tight text-blue-950 dark:text-white sm:block">Admin SMP Muhammadiyah Kembaran</span>
        </Link>
        <span className="hidden h-6 w-px bg-slate-200 dark:bg-white/10 sm:block" />
        {links.map((link) => {
          const active = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition-all duration-300 active:scale-95 ${
                active
                  ? 'bg-blue-700 text-white shadow-md shadow-blue-700/20'
                  : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-sky-400'
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <button type="button" onClick={toggleTheme} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-sm shadow-sm transition-all duration-300 hover:bg-slate-100 active:scale-90 dark:border-white/10 dark:bg-slate-800" title={isDark ? 'Mode terang' : 'Mode gelap'} aria-label="Ganti tema">
          {isDark ? '☾' : '☀'}
        </button>
        <Link href="/" target="_blank" className="whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 transition-all hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
          Lihat Web ↗
        </Link>
        <button type="button" onClick={logout} className="rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white transition-all hover:bg-red-700 active:scale-95">
          Keluar
        </button>
      </div>
    </nav>
  );
}
