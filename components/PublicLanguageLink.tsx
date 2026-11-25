'use client';

import {useEffect, useState} from 'react';
import {localizedPublicPaths, suggestsSpanish, type PublicLanguage, type PublicSurface} from '@/lib/public-locales';

const preference = 'rmt_public_language';

export default function PublicLanguageLink({to, surface = 'directory'}: {to: PublicLanguage; surface?: PublicSurface}) {
  const [highlight, setHighlight] = useState(false);
  useEffect(() => {
    if (to !== 'es') return;
    try {setHighlight(suggestsSpanish(navigator.languages?.length ? navigator.languages : [navigator.language], localStorage.getItem(preference)));} catch {}
  }, [to]);
  return <a href={localizedPublicPaths[surface][to]} hrefLang={to} lang={to}
    className={'public-language-link' + (highlight ? ' public-language-suggested' : '')}
    onClick={() => {try { localStorage.setItem(preference, to); } catch {}}}>
    <span aria-hidden="true" className="public-language-code">{to.toUpperCase()}</span>
    <span className="public-language-label">{to === 'es' ? 'Español' : 'English'}</span>
  </a>;
}
