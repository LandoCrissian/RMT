import type {Metadata} from 'next';
import {publicPageAlternates, localizedPath,type PublicLanguage} from '@/lib/public-locales';
import PublicLanguageLink from '@/components/PublicLanguageLink';
import {RMT_PUBLIC_ORIGIN} from '@/lib/project-sharing';
import {getDiscoveryConfig} from '@/lib/server/discovery-config';
import {translateLesson} from '@/lib/spanish-lessons';
import {database} from '@/lib/server/runtime';

export function guideMetadata(language: PublicLanguage): Metadata {
const title = language==='es'?'Guía para principiantes de Robinhood Chain | RMT': 'Robinhood Chain Beginner Guide | RMT';
const description = language==='es'?'Aprende a explorar proyectos en Robinhood Chain y a usar una billetera con seguridad.': 'Learn how to explore Robinhood Chain apps, games and NFT projects with RMT, the independent community directory.';
const url = RMT_PUBLIC_ORIGIN + localizedPath('/guide',language);
return {
  title, description, alternates: publicPageAlternates('guide',language),
  openGraph: {type: 'website', siteName: 'RMT', title, description, url, images: ['/social/home-flagship-v1.jpg']},
  twitter: {card: 'summary_large_image', title, description, images: ['/social/home-flagship-v1.jpg']},
};
}

export async function renderGuide(language: PublicLanguage) {
  const {lessons} = await getDiscoveryConfig(database());
  const es=language==='es';
  return <main className="public-guide">
    <div className="public-guide-nav"><a href={localizedPath('/',language)} className="showcase-back">← {es?'Explorar RMT':'Explore RMT'}</a><PublicLanguageLink to={es?'en':'es'} surface="guide" /></div>
    <p className="eyebrow">{es?'Empieza aquí':'Start here'}</p>
    <h1>{es?'Guía para principiantes de Robinhood Chain':'Robinhood Chain beginner guide'}</h1>
    <p>{es?'RMT es un directorio independiente, no un producto de Robinhood. Puedes explorar sin una billetera ni una cuenta.':'RMT is an independent project directory, not a Robinhood product. You can explore the directory without a wallet or an account.'}</p>
    <ol>{lessons.map((lesson,index)=>{const l=es?translateLesson(lesson):{...lesson,original:false};return <li key={index} lang={l.original?'en':undefined}><h2>{l.title}</h2><p>{l.body}</p></li>;})}</ol>
    <a className="button button-lime" href={localizedPath('/',language)}>{es?'Explorar el directorio':'Browse the project directory'}</a>
    <a className="public-guide-calendar" href={localizedPath('/calendar',language)}>{es?'Ver el calendario del ecosistema':'See the ecosystem calendar'}</a>
  </main>;
}
