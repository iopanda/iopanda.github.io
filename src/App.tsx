import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { LocaleProvider, type Locale } from './i18n';
import { ThemeProvider } from './theme';

const Home = lazy(() => import('./pages/Home'));
const Blog = lazy(() => import('./pages/Blog'));
const BlogRoute = lazy(() => import('./pages/BlogRoute'));
const Projects = lazy(() => import('./pages/Projects'));
const Graph = lazy(() => import('./pages/Graph'));
const About = lazy(() => import('./pages/About'));
const NotFound = lazy(() => import('./pages/NotFound'));

function Shell({ locale }: { locale: Locale }) {
  return (
    <LocaleProvider locale={locale}>
      <Layout />
    </LocaleProvider>
  );
}

/**
 * 两种语言是两套平行的静态路由：/ 与 /en。
 * 文案在构建时就已确定，切换语言只是换一条路径，不做运行时翻译。
 */
const pages = (
  <>
    <Route index element={<Home />} />
    <Route path="blog" element={<Blog />} />
    <Route path="blog/*" element={<BlogRoute />} />
    <Route path="projects" element={<Projects />} />
    <Route path="graph" element={<Graph />} />
    <Route path="about" element={<About />} />
    <Route path="*" element={<NotFound />} />
  </>
);

/**
 * 单页应用需要服务器把未知路径回落到 index.html。
 * GitHub Pages 没有 rewrite，靠 public/404.html + index.html 里的恢复脚本处理，
 * 详情见 README 的「部署与跳转」。
 */
export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Suspense
          fallback={
            <div className="frame">
              <div className="col">
                <p className="kicker">loading</p>
              </div>
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<Shell locale="zh" />}>
              {pages}
            </Route>
            <Route path="/en" element={<Shell locale="en" />}>
              {pages}
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ThemeProvider>
  );
}
