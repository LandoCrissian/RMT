import type {Metadata} from 'next';
import type {PublicLanguage} from './public-locales';
export const outskirtsPath={en:'/outskirts',es:'/es/outskirts'} as const;
export const outskirtsVersion='wf008-1';
export const outskirtsVersionLabel='WF008.1';
export const outskirtsRuntime='/play/outskirts-wf008-v1/index.html';
export const outskirtsArtwork='/social/outskirts-wf008-1.jpg';
export const outskirtsHomeArt='/social/outskirts-wf008-1-field.webp';
export const outskirtsOrigin='https://rmtlaunch.fun';
export const outskirtsTitle='LAMMBs: The Outskirts';
export function outskirtsMetadata(lang:PublicLanguage):Metadata{
 const es=lang==='es',url=outskirtsOrigin+outskirtsPath[lang],title=outskirtsTitle+(es?' | Prueba de juego en RMT':' | RMT Playtest');
 const description=es?'Sal de Last Light con Lark y recupera piezas para tu asentamiento. Prueba gratis WF008.1, una versión en fase inicial de desarrollo para móvil y ordenador.':'Leave Last Light with Lark and recover supplies for your settlement. Play WF008.1, an early development build for desktop and mobile browsers.';
 const alt=es?'Captura de WF008.1 con Lark en una ladera junto a la vía en Outer Reach.':'WF008.1 gameplay showing Lark on a slope beside the railway in the Outer Reach.';
 const image={url:outskirtsOrigin+outskirtsArtwork,width:1200,height:600,type:'image/jpeg',alt};
 return {title,description,alternates:{canonical:url,languages:{en:outskirtsOrigin+outskirtsPath.en,es:outskirtsOrigin+outskirtsPath.es,'x-default':outskirtsOrigin+outskirtsPath.en}},openGraph:{type:'website',siteName:'RMT',locale:es?'es_ES':'en_US',url,title,description,images:[image]},twitter:{card:'summary_large_image',site:'@RMTLaunch',title,description,images:[image]}};
}
export const playtestCategories=['general','controls','performance','gameplay','visuals','bug'] as const;
export const playtestDevices=['iphone','android','desktop','other'] as const;
export const playtestOutcomes=['extracted','lost','not-finished','could-not-start'] as const;
export const communityTopics=['enjoyment','graphics','controls','performance','construction','exploration','bug-suggestion'] as const;
export const playtestBrowsers=['safari','chrome','edge','firefox','other'] as const;
export const previousCommunityVersion='wf008-v1';
export const priorCommunityVersion='wf007-v1';
export const archivedPlaytestVersion='wf004-v7';
