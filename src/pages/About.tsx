import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { localize, useLocale, useStrings, type AboutPart, type Locale } from '../i18n';
import { usePageMeta } from '../lib/meta';

function Parts({ parts, locale }: { parts: AboutPart[]; locale: Locale }) {
  return (
    <>
      {parts.map((part, index) =>
        typeof part === 'string' ? (
          <Fragment key={index}>{part}</Fragment>
        ) : (
          <Link key={index} to={localize(part.to, locale)}>
            {part.label}
          </Link>
        ),
      )}
    </>
  );
}

export default function About() {
  const locale = useLocale();
  const t = useStrings();
  usePageMeta(t.about.title, t.about.description);

  return (
    <div className="frame">
      <div className="col">
        <header className="page-head">
          <p className="kicker">{t.about.kicker}</p>
          <h1 className="page-title">{t.about.title}</h1>
        </header>

        <div className="prose">
          {t.about.blocks.map((block, index) => {
            if (block.kind === 'h2') {
              return <h2 key={index}>{block.text}</h2>;
            }
            if (block.kind === 'list') {
              return (
                <ul key={index}>
                  {block.items.map((item, itemIndex) => (
                    <li key={itemIndex}>
                      <strong>{item.lead}</strong>
                      <Parts parts={item.parts} locale={locale} />
                    </li>
                  ))}
                </ul>
              );
            }
            return (
              <p key={index}>
                <Parts parts={block.parts} locale={locale} />
              </p>
            );
          })}
        </div>
      </div>
    </div>
  );
}
