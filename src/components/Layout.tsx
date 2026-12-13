import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { nav, site } from '../site.config';
import { useTheme, type ThemePref } from '../theme';

const prefLabel: Record<ThemePref, string> = {
  system: '跟随系统',
  light: '明亮',
  dark: '黑暗',
};

function ThemeIcon({ pref }: { pref: ThemePref }) {
  if (pref === 'light') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
        <circle cx="12" cy="12" r="4.2" />
        <path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4L17 7M7 17l-1.6 1.6" />
      </svg>
    );
  }
  if (pref === 'dark') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
        <path d="M20 14.4A8.4 8.4 0 0 1 9.6 4a8.4 8.4 0 1 0 10.4 10.4Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
      <rect x="3" y="4.5" width="18" height="12" rx="2" />
      <path d="M9 20.5h6M12 16.5v4" />
    </svg>
  );
}

function ThemeToggle() {
  const { pref, cycle } = useTheme();
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={cycle}
      title={`主题：${prefLabel[pref]}（点击切换）`}
      aria-label={`主题：${prefLabel[pref]}，点击切换`}
    >
      <ThemeIcon pref={pref} />
      <span className="theme-toggle-text">{prefLabel[pref]}</span>
    </button>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

export default function Layout() {
  return (
    <div className="shell">
      <ScrollToTop />
      <header className="site-header">
        <div className="wrap header-inner">
          <Link to="/" className="brand">
            <span className="brand-dot" aria-hidden="true" />
            {site.name}
          </Link>

          <nav className="nav" aria-label="主导航">
            {nav.map((item) =>
              'to' in item ? (
                <NavLink
                  key={item.label}
                  to={item.to}
                  className={({ isActive }) => (isActive ? 'nav-link is-active' : 'nav-link')}
                >
                  {item.label}
                </NavLink>
              ) : (
                <a
                  key={item.label}
                  className="nav-link"
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  {item.label}
                  <span className="external" aria-hidden="true">
                    ↗
                  </span>
                </a>
              ),
            )}
          </nav>

          <ThemeToggle />
        </div>
      </header>

      <main id="main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="wrap footer-inner">
          <p>
            © {new Date().getFullYear()} {site.name} · {site.location}
          </p>
          <p className="footer-links">
            <a href={site.links.github} target="_blank" rel="noreferrer">
              GitHub
            </a>
            {site.links.email ? (
              <a href={`mailto:${site.links.email}`}>Email</a>
            ) : null}
          </p>
        </div>
      </footer>
    </div>
  );
}
