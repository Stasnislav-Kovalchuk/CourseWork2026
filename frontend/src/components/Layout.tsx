import { useEffect, useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import type { Role } from '../api/types';
import { homeFor, useAuth } from '../auth/AuthContext';
import { Spinner } from './ui';

/** Пункти меню для кожної ролі. Розділи кабінетів додаються разом зі сторінками. */
const NAV: Record<Role | 'GUEST', { to: string; label: string; end?: boolean }[]> = {
  GUEST: [
    { to: '/doctors', label: 'Лікарі' },
    { to: '/login', label: 'Вхід' },
  ],
  PATIENT: [
    { to: '/doctors', label: 'Записатися' },
    { to: '/my/appointments', label: 'Мої записи' },
    { to: '/my/notifications', label: 'Сповіщення' },
    { to: '/my/profile', label: 'Профіль' },
  ],
  DOCTOR: [
    { to: '/doctor', label: 'Розклад', end: true },
    { to: '/doctor/history', label: 'Історія прийомів' },
  ],
  ADMIN: [
    { to: '/admin', label: 'Дашборд', end: true },
    { to: '/admin/reports', label: 'Звіти' },
    { to: '/admin/appointments', label: 'Записи' },
    { to: '/admin/doctors', label: 'Лікарі' },
    { to: '/admin/specializations', label: 'Спеціалізації' },
    { to: '/admin/patients', label: 'Пацієнти' },
    { to: '/admin/notifications', label: 'Сповіщення' },
  ],
};

const ROLE_LABEL: Record<Role, string> = { PATIENT: 'Пацієнт', DOCTOR: 'Лікар', ADMIN: 'Адміністратор' };

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const items = NAV[user?.role ?? 'GUEST'];
  const { pathname } = useLocation();
  const isHome = pathname === '/';
  const [scrolled, setScrolled] = useState(false);

  // На головній шапка прозора поверх hero і стає білою після прокрутки.
  useEffect(() => {
    if (!isHome) return;
    const onScroll = () => setScrolled(window.scrollY > window.innerHeight - 120);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isHome]);

  return (
    <div className="app">
      <header className={`topbar ${isHome ? 'topbar--overlay' : ''} ${isHome && scrolled ? 'is-scrolled' : ''}`}>
        <div className="topbar-inner">
          <NavLink to={user ? homeFor(user) : '/'} className="brand">
            <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
              <rect width="32" height="32" rx="2" fill="currentColor" />
              <path d="M13 7h6v6h6v6h-6v6h-6v-6H7v-6h6z" fill="#fff" />
            </svg>
            <span>MedBook</span>
          </NavLink>
          <nav className="nav">
            {items.map((i) => (
              <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => (isActive ? 'active' : '')}>
                {i.label}
              </NavLink>
            ))}
            {!user && (
              <NavLink to="/register" className="btn btn-primary btn-sm">
                Реєстрація
              </NavLink>
            )}
          </nav>
          {user && (
            <div className="userbox">
              <div className="userbox-text">
                <strong>{user.fullName}</strong>
                <span>{ROLE_LABEL[user.role]}</span>
              </div>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
              >
                Вийти
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
      <footer className="footer">MedBook © 2026 · Система запису до лікаря онлайн</footer>
    </div>
  );
}

/** Захищений маршрут: пускає лише автентифікованих користувачів з потрібною роллю. */
export function RequireRole({ roles }: { roles: Role[] }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user)} replace />;
  return <Outlet />;
}
