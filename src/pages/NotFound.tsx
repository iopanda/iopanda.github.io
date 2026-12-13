import { Link } from 'react-router-dom';
import { localize, useLocale, useStrings } from '../i18n';
import { usePageMeta } from '../lib/meta';

export default function NotFound() {
  const locale = useLocale();
  const t = useStrings();
  usePageMeta('404', t.notFound.lede);

  return (
    <div className="frame">
      <div className="col">
        <div className="notfound">
          <p className="kicker">{t.notFound.kicker}</p>
          <p className="notfound-code">404</p>
          <h1 className="page-title">{t.notFound.title}</h1>
          <p className="page-lede">{t.notFound.lede}</p>
          <div className="filters">
            <Link className="filter" to={localize('/', locale)}>
              {t.notFound.home}
            </Link>
            <Link className="filter" to={localize('/blog', locale)}>
              {t.notFound.blog}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
