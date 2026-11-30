import type {Metadata} from 'next';
import type {PublicLanguage} from './public-locales';
export const outskirtsPath={en:'/outskirts',es:'/es/outskirts'} as const;
export const outskirtsVersion='wf004-v7';
export const outskirtsRuntime='/play/outskirts-'+outskirtsVersion+'/index.html';
export const outskirtsArtwork='/social/outskirts-playtest-v1.jpg';
export const outskirtsHomeArt='/social/outskirts-playtest-v1.webp';
export const outskirtsOrigin='https://rmtlaunch.fun';
export const outskirtsTitle='LAMMBs: The Outskirts';
export function outskirtsMetadata(lang:PublicLanguage):Metadata{
 const es=lang==='es',url=outskirtsOrigin+outskirtsPath[lang],title=outskirtsTitle+(es?' | Prueba de juego en RMT':' | RMT Playtest');
 const description=es?'Sal de Last Light, recupera suministros y regresa con vida. Juega gratis en el navegador y cuéntanos cómo fue.':'Leave Last Light, recover supplies, and make it back alive. Play the free browser playtest and tell us how your run went.';
 const alt=es?'Arte promocional de LAMMBs: The Outskirts con ruinas industriales y un sol naranja.':'LAMMBs: The Outskirts key art with industrial ruins and an orange sun.';
 const image={url:outskirtsOrigin+outskirtsArtwork,width:1200,height:600,type:'image/jpeg',alt};
 return {title,description,alternates:{canonical:url,languages:{en:outskirtsOrigin+outskirtsPath.en,es:outskirtsOrigin+outskirtsPath.es,'x-default':outskirtsOrigin+outskirtsPath.en}},openGraph:{type:'website',siteName:'RMT',locale:es?'es_ES':'en_US',url,title,description,images:[image]},twitter:{card:'summary_large_image',site:'@RMTLaunch',title,description,images:[image]}};
}
export const playtestCategories=['general','controls','performance','gameplay','visuals','bug'] as const;
export const playtestDevices=['iphone','android','desktop','other'] as const;
export const playtestOutcomes=['extracted','lost','not-finished','could-not-start'] as const;
