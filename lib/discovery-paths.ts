import type {Project} from './catalog';
import {orderedSpotlights,spotlightFor,spotlightImage} from './spotlight';
import {destinations,imageFor,safeArt,visible} from './nft-discovery';

export const pageRange=(length:number,size:number,index:number)=>{
 const last=Math.max(0,Math.ceil(length/size)-1);
 const current=Math.max(0,Math.min(last,index));
 return {last,current,start:current*size,end:Math.min(length,(current+1)*size)};
};
export function lineup(projects:Project[],ids:unknown){
 const catalog=visible(projects);
 const chosen=Array.isArray(ids)?[...new Set(ids)].flatMap(id=>catalog.filter(p=>p.id===id)).slice(0,6):[];
 return chosen.length?chosen:orderedSpotlights(catalog).slice(0,6);
}
export function poster(p:Project){
 const s=spotlightFor(p);
 const game=p.id==='vamps'&&!p.spotlight?destinations(p).find(l=>l.label==='Shadow Crypt'):undefined;
 return {
  image:game?imageFor(p,game.url):safeArt(spotlightImage(p,s.artwork))||imageFor(p),
  title:game?.label??p.spotlight?.headline??p.name,
  tint:/^#[0-9a-f]{6}$/i.test(p.spotlight?.accent??p.accent)?(p.spotlight?.accent??p.accent):'#c5ff45',
  game:!!game
 };
}
export const topics=['intro','play','make'] as const;
export type Topic=typeof topics[number];
export function tour(projects:Project[],topic:Topic,es:boolean){
 const t=(a:string,b:string)=>es?b:a;
 const steps={
 intro:[
 ['lammbs','Genesis collection',t('How do I recognize the right NFT?','¿Cómo identifico un NFT?'),t('Names can repeat. Open LAMMBs, find the full contract and compare it with Blockscout on Robinhood Chain, network 4663.','Los nombres pueden repetirse. Abre LAMMBs y compara el contrato completo con Blockscout en Robinhood Chain, red 4663.')],
 ['vamps','VTuber Studio',t('Which collection has an avatar studio?','¿Qué colección tiene un estudio de avatares?'),t('VAMPS lists a VTuber Studio alongside its game. Open the project to see both destinations and their domains.','VAMPS ofrece un estudio de avatares y un juego. Abre el proyecto para ver ambos destinos y sus dominios.')],
 ['hoodfi','Look up a name',t('Can I look up a name on the chain?','¿Puedo consultar un nombre en la red?'),t('HoodFi Names lists a name search and a site builder. Check the destination before leaving RMT. You can save this project without a wallet.','HoodFi Names incluye un buscador y un creador de sitios. Comprueba el destino antes de salir de RMT. Puedes guardar el proyecto sin cartera.')]],
 play:[
 ['cash-grab-rh','Vortex Run',t('Where can I try an arcade game?','¿Dónde hay un juego arcade?'),t('Cash Grab lists Vortex Run. Its listing has no access requirement. Check the game itself before signing in.','Cash Grab ofrece Vortex Run. Su ficha no indica requisitos. Comprueba el juego antes de iniciar sesión.')],
 ['suited-apes','Ape Fight Club',t('Which game asks for a wallet?','¿Qué juego pide una cartera?'),t('Ape Fight Club lists a wallet requirement. In Games, filter by access before you pick a game.','Ape Fight Club requiere cartera. Filtra por acceso en Juegos antes de elegir.')],
 ['rillaz-n-da-hood-apex-collection','Chess Club',t('Where else can I play chess?','¿Dónde puedo jugar al ajedrez?'),t('Rillaz lists Chess Club and other table games on one profile. Check each domain separately.','Rillaz reúne ajedrez y otros juegos de mesa en su perfil. Comprueba cada dominio por separado.')]],
 make:[
 ['vamps','Tenvek',t('Who builds creative software?','¿Quién crea software creativo?'),t('The VAMPS profile includes Tenvek, listed as alpha software. Check its tools before you install anything.','VAMPS incluye Tenvek, software en fase alfa. Revisa las herramientas antes de instalar nada.')],
 ['animal-pharm-71884901','Holder Trait Mixer',t('Can holders mix character traits?','¿Se pueden mezclar rasgos?'),t('Animal Pharm lists a trait mixer for holders. Look for the access requirement next to the tool.','Animal Pharm tiene un mezclador de rasgos para titulares. Consulta los requisitos junto a la herramienta.')],
 ['hoodfi','Build a website',t('What can I build with a name?','¿Qué puedo crear con un nombre?'),t('HoodFi lists a website builder that requires a name. When your project is ready, open Create to submit it for review.','HoodFi ofrece un creador de sitios que requiere un nombre. Cuando esté listo, envía tu proyecto en Crear.')]]
 };
 const pool=visible(projects);
 return steps[topic].flatMap(([id,label,question,answer])=>{
  const p=pool.find(p=>p.id===id);
  const link=p&&destinations(p).find(l=>l.label===label);
  return p&&link?[{p,link,question,answer,image:imageFor(p,link.url),key:id+'/'+label}]:[];
 });
}
export function readTour(raw:unknown){
 const empty={topic:'intro' as Topic,done:[] as string[]};
 if(!raw||typeof raw!=='object')return empty;
 const {topic,done}=raw as typeof empty;
 return topics.includes(topic)&&Array.isArray(done)?{topic,done:[...new Set(done.filter(v=>typeof v==='string'))].slice(0,3)}:empty;
}
export function pageSize(width:number,height:number,style:'list'|'grid'|'wide'|'tiles'|'notices'|'tracking'){
 if(style==='notices')return Math.max(1,Math.min(4,Math.floor((height-390)/185)))*(width>860?2:1);
 if(style==='tracking')return Math.max(1,Math.min(7,Math.floor((height-420)/81)))*(width>860?2:1);
 const rows=Math.max(2,Math.min(6,Math.floor((height-390)/81)));
 if(style==='list')return width>860?rows*2:rows;
 if(style==='tiles')return width>860?rows*2:rows;
 if(style==='wide')return width>900?6:width>680?4:Math.max(2,rows-1);
 return width>900?8:width>680?6:height<794?2:4;
}
