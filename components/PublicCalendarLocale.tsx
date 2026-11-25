'use client';
import {PublicLocale} from './PublicLocaleContext';
import type {PublicLanguage} from '@/lib/public-locales';
export function PublicCalendarLocale({children,language}:{children:React.ReactNode;language:PublicLanguage}){
  return <PublicLocale.Provider value={language}>{children}</PublicLocale.Provider>;
}
