'use client';

import {useEffect, useState} from 'react';
import {languagePreference, localizedPublicPaths, localizedPath, suggestsSpanish, type PublicLanguage, type PublicSurface} from '@/lib/public-locales';

const preference = languagePreference;

export default function PublicLanguageLink({to, surface = 'directory', currentPath}: {to: PublicLanguage; surface?: PublicSurface; currentPath?: string}) {
  const [highlight, setHighlight] = useState(false);
  useEffect(() => {
    if (to !== 'es') return;
    try {setHighlight(suggestsSpanish(navigator.languages?.length ? navigator.languages : [navigator.language], localStorage.getItem(preference)));} catch {}
  }, [to]);
  return <a href={currentPath ? localizedPath(currentPath,to) : localizedPublicPaths[surface][to]} hrefLang={to} lang={to}
    className={'public-language-link' + (highlight ? ' public-language-suggested' : '')}
    onClick={event => {
      if(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      try { localStorage.setItem(preference, to); } catch {}
      try {document.cookie=preference+'='+to+'; Path=/; Max-Age=31536000; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');} catch {}
      if(!currentPath) return;
      const url=new URL(window.location.href);
      event.currentTarget.href=localizedPath(url.pathname,to)+url.search+url.hash;
    }}>
    <span aria-hidden="true" className="public-language-code">{to.toUpperCase()}</span>
    <span className="public-language-label">{to === 'es' ? 'Español' : 'English'}</span>
  </a>;
}
