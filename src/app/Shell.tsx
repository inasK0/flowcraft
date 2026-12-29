import clsx from 'clsx';
import { History, LayoutTemplate, Settings2, Workflow } from 'lucide-react';
import { Suspense, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet, useLocation, useNavigation } from 'react-router';
import { Logo } from './Logo';

const links = [
  { to: '/', key: 'dashboard', icon: Workflow },
  { to: '/templates', key: 'templates', icon: LayoutTemplate },
  { to: '/executions', key: 'executions', icon: History },
  { to: '/settings', key: 'settings', icon: Settings2 },
] as const;

export function Shell() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const isLoading = useNavigation().state === 'loading';
  const isEditor = pathname.startsWith('/workflows/');

  // A single-page app does not reload, so nothing tells a screen reader that the page changed.
  // Moving focus to the content does. The first render is left alone.
  const previousPath = useRef(pathname);
  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    main.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <a
        href="#main"
        className="fixed start-2 top-2 z-70 -translate-y-20 rounded-md bg-accent px-3 py-2 font-medium text-accent-ink focus:translate-y-0"
      >
        {t('app.skipToContent')}
      </a>
      <nav
        aria-label={t('app.mainNavigation')}
        className={clsx(
          'z-30 flex border-line bg-surface',
          'fixed inset-x-0 bottom-0 h-15 justify-around border-t pb-[env(safe-area-inset-bottom)]',
          'md:sticky md:inset-x-auto md:top-0 md:h-dvh md:w-19 md:shrink-0 md:flex-col md:justify-start md:gap-1 md:border-e md:border-t-0 md:pb-0',
          // On a phone the editor needs every pixel; its header has a way back.
          isEditor && 'max-md:hidden',
        )}
      >
        <NavLink to="/" aria-label="FLOWCRAFT" className="hidden justify-center py-4 md:flex">
          <Logo />
        </NavLink>
        {links.map(({ to, key, icon: Icon }) => (
          <NavLink
            key={key}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              clsx(
                'group flex flex-1 flex-col items-center justify-center gap-1 text-2xs font-medium transition-colors duration-120 md:mx-1.5 md:h-14 md:flex-none md:rounded-md',
                isActive || (to === '/' && isEditor)
                  ? 'text-text md:bg-hover'
                  : 'text-faint hover:text-text',
              )
            }
          >
            <Icon size={19} aria-hidden className="group-aria-[current=page]:text-accent-strong" />
            {t(`nav.${key}`)}
          </NavLink>
        ))}
      </nav>
      <main
        id="main"
        ref={main}
        tabIndex={-1}
        aria-busy={isLoading}
        className={clsx('min-w-0 flex-1 outline-none', !isEditor && 'max-md:pb-20')}
      >
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}

export function PageFallback() {
  const { t } = useTranslation();
  return (
    <p role="status" className="p-8 text-faint">
      {t('app.loading')}
    </p>
  );
}
