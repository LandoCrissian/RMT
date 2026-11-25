import type {Metadata} from 'next';

const origin = 'https://rmtlaunch.fun';
export const routeLanguageHeader = 'x-rmt-render-language';
export const localizedPublicPaths = {
  directory: {en:'/', es:'/es'},
  guide: {en:'/guide', es:'/es/guia'},
} as const;

export type PublicSurface = keyof typeof localizedPublicPaths;
export type PublicLanguage = 'en' | 'es';

export function publicPageAlternates(page: PublicSurface, language: PublicLanguage): NonNullable<Metadata['alternates']> {
  const {en, es} = localizedPublicPaths[page];
  return {canonical: origin + localizedPublicPaths[page][language], languages: {en: origin + en, es: origin + es, 'x-default': origin + en}};
}

export function publicRouteLanguage(pathname: string): PublicLanguage {
  let path: string;
  try {path = decodeURIComponent(pathname).replace(/\/$/, '') || '/';} catch {return 'en';}
  return Object.values(localizedPublicPaths).some(pair => pair.es === path) ? 'es' : 'en';
}

/** Browser language only suggests an available translation. It never changes the route. */
export function suggestsSpanish(languages: readonly string[], choice: string | null): boolean {
  return choice !== 'en' && choice !== 'es' && /^es(?:-|$)/i.test(languages[0] ?? '');
}

export function withPublicRouteLanguage(request: Request): Request {
  const language = publicRouteLanguage(new URL(request.url).pathname);
  if (language === 'en' && !request.headers.has(routeLanguageHeader)) return request;
  const copy = new Request(request);
  copy.headers.set(routeLanguageHeader, language);
  return copy;
}
