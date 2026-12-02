import type {Metadata} from 'next';
import type {PublicLanguage} from './public-locales';
export const outskirtsPath={en:'/outskirts',es:'/es/outskirts'} as const;
export const outskirtsVersion='wf007-v1';
export const outskirtsVersionLabel='WF007 v1';
export const outskirtsRuntime='/play/outskirts-'+outskirtsVersion+'/index.html';
export const outskirtsArtwork='/social/outskirts-wf007-v1.jpg';
export const outskirtsHomeArt='/social/outskirts-wf007-v1.webp';
export const outskirtsOrigin='https://rmtlaunch.fun';
export const outskirtsTitle='LAMMBs: The Outskirts';
export function outskirtsMetadata(lang:PublicLanguage):Metadata{
 const es=lang==='es',url=outskirtsOrigin+outskirtsPath[lang],title=outskirtsTitle+(es?' | Prueba de juego en RMT':' | RMT Playtest');
 const description=es?'Explora la frontera desde Last Light, recluta colonos y restaura el ferrocarril. Juega gratis a WF007 v1 en el navegador de tu móvil u ordenador.':'Explore the frontier from Last Light, recruit settlers and restore the railway. Play WF007 v1 free in a desktop or mobile browser.';
 const alt=es?'Captura de WF007 con un colono ovino junto a un banco de trabajo en Last Light.':'WF007 gameplay showing an ovine settler beside a workbench at Last Light.';
 const image={url:outskirtsOrigin+outskirtsArtwork,width:1200,height:600,type:'image/jpeg',alt};
 return {title,description,alternates:{canonical:url,languages:{en:outskirtsOrigin+outskirtsPath.en,es:outskirtsOrigin+outskirtsPath.es,'x-default':outskirtsOrigin+outskirtsPath.en}},openGraph:{type:'website',siteName:'RMT',locale:es?'es_ES':'en_US',url,title,description,images:[image]},twitter:{card:'summary_large_image',site:'@RMTLaunch',title,description,images:[image]}};
}
export const playtestCategories=['general','controls','performance','gameplay','visuals','bug'] as const;
export const playtestDevices=['iphone','android','desktop','other'] as const;
export const playtestOutcomes=['extracted','lost','not-finished','could-not-start'] as const;
export const communityTopics=['enjoyment','graphics','controls','performance','construction','exploration','bug-suggestion'] as const;
export const playtestBrowsers=['safari','chrome','edge','firefox','other'] as const;
export const archivedPlaytestVersion='wf004-v7';
