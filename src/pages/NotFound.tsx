import { Link, useLocation } from 'react-router-dom';
import { usePageMeta } from '../lib/meta';

export default function NotFound() {
  usePageMeta('页面走丢了');
  const { pathname } = useLocation();

  return (
    <div className="wrap">
      <div className="notfound">
        <p className="eyebrow">404</p>
        <h1 className="page-title">这里没有东西</h1>
        <p className="page-lede">
          <code>{pathname}</code> 不存在，可能已经改名或删掉了。
        </p>
        <p>
          <Link className="button" to="/">
            回到首页
          </Link>
        </p>
      </div>
    </div>
  );
}
