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

function ThemeSwitch() {
  const { pref, setPref } = useTheme();
  const t = useStrings();
  const options: { key: ThemePref; label: string; hint: string }[] = [
    { key: 'system', label: 'Auto', hint: t.footer.hints.system },
    { key: 'light', label: 'Light', hint: t.footer.hints.light },
    { key: 'dark', label: 'Dark', hint: t.footer.hints.dark },
  ];

  return (
    <span className="theme-switch" role="group" aria-label={t.footer.theme}>
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={pref === option.key}
          title={`${t.footer.theme}：${option.hint}`}
          onClick={() => setPref(option.key)}
        >
          {option.label}
        </button>
      ))}
    </span>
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
    <div className="shell">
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
            <a href={site.links.github} className="nav-external" target="_blank" rel="noreferrer">
              {t.nav.source}
              <span className="external" aria-hidden="true">
                ↗
              </span>
            </a>
            <LanguageSwitch />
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
              <ThemeSwitch />
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
