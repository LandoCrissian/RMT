const origin = 'https://rmtlaunch.fun';
export const routeLanguageHeader = 'x-rmt-render-language';
export const localizedPublicPaths = {
  directory: {en:'/', es:'/es'},
  guide: {en:'/guide', es:'/es/guia'},
  calendar: {en:'/calendar', es:'/es/calendar'},
  ecosystem: {en:'/ecosystem',es:'/es/ecosystem'},
  appCenter: {en:'/apps', es:'/es/apps'},
  outskirts: {en:'/outskirts', es:'/es/outskirts'},
  operations: {en:'/operations', es:'/es/operations'},
  signalRoom: {en:'/operations/signal-room', es:'/es/operations/signal-room'},
  mintRadar: {en:'/mint-radar', es:'/es/mint-radar'},
  nftPaper: {en:'/operations/nft-trading', es:'/es/operations/nft-trading'},
  mining: {en:'/bitcoin-mining', es:'/es/bitcoin-mining'},
  treasury: {en:'/treasury', es:'/es/treasury'},
  vaults: {en:'/vaults', es:'/es/vaults'},
} as const;

export type PublicSurface = keyof typeof localizedPublicPaths;
export type PublicLanguage = 'en' | 'es';

export function publicPageAlternates(page: PublicSurface, language: PublicLanguage) {
  const {en, es} = localizedPublicPaths[page];
  return {canonical: origin + localizedPublicPaths[page][language], languages: {en: origin + en, es: origin + es, 'x-default': origin + en}};
}

export function publicRouteLanguage(pathname: string): PublicLanguage {
  let path: string;
  try {path = decodeURIComponent(pathname).replace(/\/$/, '') || '/';} catch {return 'en';}
  if (path === '/es/lammb-vault/mint-desk' || /^\/es\/vaults\/(?:lammbs|studio|my|activity)$/.test(path)) return 'es';
  return Object.values(localizedPublicPaths).some(pair => pair.es === path) || /^\/es\/(?:projects|events|apps)\/[A-Za-z0-9_-]+$/.test(path) ? 'es' : 'en';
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

/** Only localize paired public URLs. Never change APIs, identity callbacks or official destinations. */
export function localizedPath(url: string, language: PublicLanguage): string {
  const path = url.split(/[?#]/,1)[0];
  const tail = url.slice(path.length);
  if (path === '/' || path === '/es') return localizedPublicPaths.directory[language] + tail;
  if (path === '/guide' || path === '/es/guia') return localizedPublicPaths.guide[language] + tail;
  if (path === '/calendar' || path === '/es/calendar') return localizedPublicPaths.calendar[language] + tail;
  if (path === '/outskirts' || path === '/es/outskirts') return localizedPublicPaths.outskirts[language] + tail;
  if (path === '/ecosystem' || path === '/es/ecosystem') return localizedPublicPaths.ecosystem[language] + tail;
  if (path === '/apps' || path === '/es/apps') return localizedPublicPaths.appCenter[language] + tail;
  if (path === '/operations' || path === '/es/operations') return localizedPublicPaths.operations[language] + tail;
  if (path === '/operations/signal-room' || path === '/es/operations/signal-room') return localizedPublicPaths.signalRoom[language] + tail;
  if (path === '/mint-radar' || path === '/es/mint-radar') return localizedPublicPaths.mintRadar[language] + tail;
  if (path === '/operations/nft-trading' || path === '/es/operations/nft-trading') return localizedPublicPaths.nftPaper[language] + tail;
  if (path === '/bitcoin-mining' || path === '/es/bitcoin-mining') return localizedPublicPaths.mining[language] + tail;
  if (path === '/treasury' || path === '/es/treasury') return localizedPublicPaths.treasury[language] + tail;
  const vault = path.match(/^\/(?:es\/)?vaults(\/(?:lammbs|studio|my|activity))?\/?$/);
  if (vault) return localizedPublicPaths.vaults[language] + (vault[1]??'') + tail;
  const project = path.match(/^\/(?:es\/)?(projects|events|apps)\/([A-Za-z0-9_%.-]+)\/?$/);
  return project ? (language === 'es' ? '/es' : '') + '/' + project[1] + '/' + project[2] + tail : url;
}
export function appPageAlternates(language:PublicLanguage,slug?:string){
  if (!slug) return publicPageAlternates('appCenter',language);
  const en=origin+'/apps/'+encodeURIComponent(slug),es=origin+'/es/apps/'+encodeURIComponent(slug);
  return {canonical:language==='es'?es:en,languages:{en,es,'x-default':en}};
}
export function projectAlternates(slug: string, language: PublicLanguage) {
  const en = origin + '/projects/' + encodeURIComponent(slug);
  const es = origin + '/es/projects/' + encodeURIComponent(slug);
  return {canonical:language === 'es' ? es : en, languages:{en,es,'x-default':en}};
}

export const languagePreference = 'rmt_public_language';

/** Restore an explicitly chosen language on a fresh home visit, never for crawlers without a preference. */
export function preferredPublicHome(request: Request): Response | null {
  const url=new URL(request.url);
  if (request.method!=='GET' || url.pathname!=='/' || url.search || !request.headers.get('accept')?.includes('text/html')) return null;
  const cookie=request.headers.get('cookie')??'';
  if(!cookie.split(';').some(pair=>pair.trim()===languagePreference+'=es')) return null;
  return new Response(null,{status:307,headers:{location:'/es','cache-control':'private, no-store',vary:'Cookie, Accept'}});
}

export function directoryTitle(language: PublicLanguage) {
  return language === 'es' ? 'RMT — Proyectos, juegos y aplicaciones de Robinhood Chain' : 'RMT — Robinhood Chain Projects, Games & Apps';
}
