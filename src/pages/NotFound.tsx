import { Link } from 'react-router-dom';
import { usePageMeta } from '../lib/meta';

export default function NotFound() {
  usePageMeta('404', '这一页不存在。');

  return (
    <div className="frame">
      <div className="col">
        <div className="notfound">
          <p className="kicker">error</p>
          <p className="notfound-code">404</p>
          <h1 className="page-title">这一页不存在</h1>
          <p className="page-lede">地址可能打错了，或者内容已经搬走。</p>
          <div className="filters">
            <Link className="filter" to="/">
              回首页
            </Link>
            <Link className="filter" to="/blog">
              看手记
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
