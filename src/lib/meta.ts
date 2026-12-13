import { useEffect } from 'react';
import { localeHtmlLang, useLocale } from '../i18n';

const SUFFIX = ' · iopanda';

function setMeta(description: string) {
  let tag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (!tag) {
    tag = document.createElement('meta');
    tag.name = 'description';
    document.head.appendChild(tag);
  }
  tag.content = description;
}

/** 给当前路由设置浏览器标题、描述与 <html lang>，方便收藏、分享与历史记录。 */
export function usePageMeta(title?: string, description?: string) {
  const locale = useLocale();

  useEffect(() => {
    document.title = title ? `${title}${SUFFIX}` : 'iopanda';
    if (description) setMeta(description);
    document.documentElement.lang = localeHtmlLang[locale];
  }, [title, description, locale]);
}
