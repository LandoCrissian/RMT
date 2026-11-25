'use client';

import {createContext, useContext} from 'react';
import {spanishText} from '@/lib/spanish-ui';
import {localizedPath, type PublicLanguage} from '@/lib/public-locales';

export const PublicLocale = createContext<PublicLanguage>('en');
export function usePublicLocale() {
  const language = useContext(PublicLocale);
  return {language, t: (text: string) => language === 'es' ? spanishText(text) : text,
    path: (url: string) => localizedPath(url, language)};
}
