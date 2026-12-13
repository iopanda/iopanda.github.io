import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Blog from './pages/Blog';
import Home from './pages/Home';
import NotFound from './pages/NotFound';
import Projects from './pages/Projects';

// 文章页才需要 markdown 渲染与代码高亮，单独切出去，避免拖慢首页。
const BlogPost = lazy(() => import('./pages/BlogPost'));

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="blog" element={<Blog />} />
        <Route
          path="blog/:slug"
          element={
            <Suspense fallback={<div className="wrap" style={{ padding: '80px 0' }} />}>
              <BlogPost />
            </Suspense>
          }
        />
        <Route path="projects" element={<Projects />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
