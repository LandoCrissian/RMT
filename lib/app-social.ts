import type {Metadata} from 'next';
import {appPageAlternates,type PublicLanguage} from './public-locales';

const imageOrigin='https://rmt-hub.wise-elf-8473.chatgpt.site';
export const multiSeaCardRevision='1';
const text={
 en:{title:'MultiSea on RMT App Center',description:'Explore MultiSea’s multichain NFT collections and find the Robinhood Chain collections in one place.',alt:'MultiSea’s silver logo over a dark ocean horizon, featured on RMT App Center.',locale:'en_US'},
 es:{title:'MultiSea en el Centro de apps de RMT',description:'Explora las colecciones NFT multicadena de MultiSea y encuentra las de Robinhood Chain en un solo lugar.',alt:'El logotipo plateado de MultiSea sobre el horizonte del océano, destacado en el Centro de apps de RMT.',locale:'es_ES'},
} as const;

export function appSocialMetadata(slug:string|undefined,language:PublicLanguage):Pick<Metadata,'openGraph'|'twitter'>{
 if(slug!=='multisea')return {};
 const {title,description,alt,locale}=text[language];
 const image = {url:imageOrigin+'/social/multisea-app-center-v'+multiSeaCardRevision+'-'+language+'.jpg',width:1200,height:630,type:'image/jpeg',alt};
 return {
  openGraph:{type:'website',siteName:'RMT',title,description,url:appPageAlternates(language,slug).canonical,locale,alternateLocale:text[language==='en'?'es':'en'].locale,images:[image]},
  twitter:{card:'summary_large_image',title,description,images:[{url:image.url,alt}]},
 };
}
