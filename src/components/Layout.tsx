import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { site } from '../site.config';
import { postsFor } from '../content/posts';
import { projects } from '../content/projects';
import {
  LOCALES,
  localeHtmlLang,
  localize,
  switchLocalePath,
  useLocale,
  useStrings,
  type Locale,
} from '../i18n';
import { useTheme, type ThemePref } from '../theme';
import DotGrid from './DotGrid';
import Breadcrumbs from './Breadcrumbs';

const REV = typeof __GIT_SHA__ === 'string' ? __GIT_SHA__ : 'dev';
const LANG_KEY = 'iopanda-lang';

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

const themeIcons = {
  system: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <circle cx="8" cy="8" r="5.4" />
      <path d="M8 2.6v10.8" />
    </svg>
  ),
  light: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <circle cx="8" cy="8" r="3.1" />
      <path d="M8 1.4v2M8 12.6v2M1.4 8h2M12.6 8h2M3.3 3.3l1.4 1.4M11.3 11.3l1.4 1.4M12.7 3.3l-1.4 1.4M4.7 11.3l-1.4 1.4" />
    </svg>
  ),
  dark: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <path d="M13.2 9.8A5.6 5.6 0 0 1 6.2 2.8 5.6 5.6 0 1 0 13.2 9.8Z" />
    </svg>
  ),
};

/** 顶栏的明暗切换：一个按钮循环 跟随系统 → 浅色 → 深色 */
function ThemeSwitch() {
  const { pref, cycle } = useTheme();
  const t = useStrings();
  const hints: Record<ThemePref, string> = t.footer.hints;

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={cycle}
      aria-label={`${t.footer.theme}: ${hints[pref]}`}
      title={`${t.footer.theme}: ${hints[pref]}`}
    >
      {themeIcons[pref]}
    </button>
  );
}

function rememberLocale(locale: Locale) {
  try {
    window.localStorage.setItem(LANG_KEY, locale);
  } catch {
    // 隐私模式下写不了 localStorage，忽略
  }
}

/** 中英切换：跳到同一页面的另一种语言，并记住选择 */
function LanguageSwitch() {
  const locale = useLocale();
  const t = useStrings();
  const { pathname, search } = useLocation();
  const next: Locale = locale === 'zh' ? 'en' : 'zh';

  return (
    <Link
      className="lang-switch"
      to={{ pathname: switchLocalePath(pathname, next), search }}
      title={t.switchHint}
      aria-label={`${t.langAria}：${t.switchTo}`}
      onClick={() => rememberLocale(next)}
    >
      {t.switchTo}
    </Link>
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
  const locale = useLocale();
  const t = useStrings();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const notes = postsFor(locale);
  const bare = pathname.replace(/^\/en(?=\/|$)/, '') || '/';
  const isGraph = bare === '/graph';

  // 语言偏好：曾经选过英文的人再打开首页，直接进 /en
  useEffect(() => {
    if (pathname !== '/') return;
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(LANG_KEY);
    } catch {
      return;
    }
    if (stored === 'en') navigate('/en', { replace: true });
  }, [pathname, navigate]);

  // <html lang> 跟着语言走，读屏和搜索引擎都靠它
  useEffect(() => {
    document.documentElement.lang = localeHtmlLang[locale];
  }, [locale]);

  return (
    <div className={isGraph ? 'shell is-graph' : 'shell'}>
      <a className="skip" href="#main">
        {t.skip}
      </a>
      <ScrollToTop />
      <DotGrid />

      <header className="topbar">
        <div className="frame topbar-inner">
          <Link to={localize('/', locale)} className="brand" aria-label={`${site.name}`}>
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

          <nav className="topnav" aria-label={t.navAria}>
            <NavLink
              to={localize('/blog', locale)}
              className={({ isActive }) => (isActive ? 'is-active' : undefined)}
            >
              {t.nav.blog}
            </NavLink>
            <NavLink
              to={localize('/projects', locale)}
              className={({ isActive }) => (isActive ? 'is-active' : undefined)}
            >
              {t.nav.projects}
            </NavLink>
            <NavLink
              to={localize('/graph', locale)}
              className={({ isActive }) => (isActive ? 'is-active' : undefined)}
            >
              {t.nav.graph}
            </NavLink>
            <NavLink
              to={localize('/about', locale)}
              className={({ isActive }) => (isActive ? 'is-active' : undefined)}
            >
              {t.nav.about}
            </NavLink>
            <a href={site.links.github} className="nav-external" target="_blank" rel="noreferrer">
              {t.nav.source}
              <span className="external" aria-hidden="true">
                ↗
              </span>
            </a>
            <LanguageSwitch />
            <ThemeSwitch />
          </nav>
        </div>
      </header>

      <main id="main">
        <Breadcrumbs />
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="frame">
          <div className="col">
            <ul className="foot-meta">
              <li>
                {icons.globe}
                <span>{t.footer.location}</span>
                <span className="value">{t.location}</span>
              </li>
              <li>
                {icons.clock}
                <span>{t.footer.time}</span>
                <span className="value">
                  <TokyoClock />
                </span>
              </li>
              <li>
                {icons.code}
                <span>{t.footer.code}</span>
                <a href={site.links.github} target="_blank" rel="noreferrer">
                  @iopanda
                </a>
              </li>
              <li>
                {icons.file}
                <span>{t.footer.content}</span>
                <span className="value">{t.footer.contentLine(notes.length, projects.length)}</span>
              </li>
            </ul>

            <div className="colophon">
              <span>© {new Date().getFullYear()} iopanda</span>
              <span>Rev {REV}</span>
              <span>React + Vite</span>
              <span className="colophon-langs">
                {LOCALES.map((code) => (
                  <Link
                    key={code}
                    to={switchLocalePath(pathname, code)}
                    aria-current={code === locale ? 'true' : undefined}
                    onClick={() => rememberLocale(code)}
                  >
                    {code.toUpperCase()}
                  </Link>
                ))}
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
