import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { nav, site } from '../site.config';
import { posts } from '../content/posts';
import { projects } from '../content/projects';
import { useTheme, type ThemePref } from '../theme';
import DotGrid from './DotGrid';

const REV = typeof __GIT_SHA__ === 'string' ? __GIT_SHA__ : 'dev';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

const clockFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tokyo',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** 东京本地时间，每 30 秒对一次表，页脚当作仪表盘用。 */
function TokyoClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return <>{clockFormat.format(now)} JST</>;
}

function ThemeSwitch() {
  const { pref, setPref } = useTheme();
  const options: { key: ThemePref; label: string; hint: string }[] = [
    { key: 'system', label: 'Auto', hint: '跟随系统' },
    { key: 'light', label: 'Light', hint: '明亮' },
    { key: 'dark', label: 'Dark', hint: '黑暗' },
  ];

  return (
    <span className="theme-switch" role="group" aria-label="主题">
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={pref === option.key}
          title={`主题：${option.hint}`}
          onClick={() => setPref(option.key)}
        >
          {option.label}
        </button>
      ))}
    </span>
  );
}

const icons = {
  globe: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
      <circle cx="8" cy="8" r="6" />
      <path d="M2 8h12M8 2c1.8 1.7 2.7 3.8 2.7 6S9.8 12.3 8 14c-1.8-1.7-2.7-3.8-2.7-6S6.2 3.7 8 2Z" />
    </svg>
  ),
  clock: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
      <circle cx="8" cy="8" r="6" />
      <path d="M8 4.6V8l2.4 1.5" />
    </svg>
  ),
  code: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
      <path d="M6 4.5 2.5 8 6 11.5M10 4.5 13.5 8 10 11.5" />
    </svg>
  ),
  file: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
      <path d="M4 1.8h5l3 3v9.4H4z" />
      <path d="M9 1.8v3h3M6 8h4M6 10.4h4" />
    </svg>
  ),
};

export default function Layout() {
  return (
    <div className="shell">
      <a className="skip" href="#main">
        跳到正文
      </a>
      <ScrollToTop />
      <DotGrid />

      <header className="topbar">
        <div className="frame topbar-inner">
          <Link to="/" className="brand" aria-label={`${site.name} 首页`}>
            <svg
              className="brand-gem"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path d="M1 8.33 5 2.33h14l4 6-11 13.34L1 8.33Z" />
              <path d="M1 8.33h22M5 2.33 12 21.67M19 2.33 12 21.67" />
            </svg>
            {site.name}
          </Link>

          <nav className="topnav" aria-label="主导航">
            {nav.map((item) =>
              'to' in item ? (
                <NavLink
                  key={item.label}
                  to={item.to}
                  className={({ isActive }) => (isActive ? 'is-active' : undefined)}
                >
                  {item.label}
                </NavLink>
              ) : (
                <a key={item.label} href={item.href} target="_blank" rel="noreferrer">
                  {item.label}
                  <span className="external" aria-hidden="true">
                    ↗
                  </span>
                </a>
              ),
            )}
          </nav>
        </div>
      </header>

      <main id="main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="frame">
          <div className="col">
            <ul className="foot-meta">
              <li>
                {icons.globe}
                <span>位置</span>
                <span className="value">东京 · Japan</span>
              </li>
              <li>
                {icons.clock}
                <span>时间</span>
                <span className="value">
                  <TokyoClock />
                </span>
              </li>
              <li>
                {icons.code}
                <span>代码</span>
                <a href={site.links.github} target="_blank" rel="noreferrer">
                  @iopanda
                </a>
              </li>
              <li>
                {icons.file}
                <span>内容</span>
                <span className="value">
                  {posts.length} 篇手记 · {projects.length} 件造物
                </span>
              </li>
            </ul>

            <div className="colophon">
              <span>© {new Date().getFullYear()} iopanda</span>
              <span>Rev {REV}</span>
              <span>React + Vite</span>
              <ThemeSwitch />
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
