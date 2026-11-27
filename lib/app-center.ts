import type {PublicLanguage} from './public-locales';

export const appCategories = {
 marketplaces:{en:'Marketplaces',es:'Mercados'},
 games:{en:'Games',es:'Videojuegos'},
 tools:{en:'Tools',es:'Herramientas'},
} as const;
export type AppCategory=keyof typeof appCategories;
type Localized=Record<PublicLanguage,string>;
export type AppStop=Readonly<{id:'collections'|'launchpad'; title:Localized; teaser:Localized; description:Localized}>;
type AppBrand=Readonly<{
 icon:`/app-center/${string}.webp`; banner:`/app-center/${string}.webp`; width:number; height:number; alt:Localized;
}>;
type EditorialApp=Readonly<{
 slug:string; name:string; category:AppCategory; status:'listed'|'disabled'; mode:'external';
 origin:string; launchUrl:string; referral?:{code:string;url:string};
 subtitle:Localized; about:Localized; stops:readonly AppStop[]; brand?:AppBrand;
 /** A binding is reviewed separately. Null never creates a synthetic project. */
 binding:{projectId:string; state:'approved'|'pending'|'revoked'}|null;
}>;
const catalog:readonly EditorialApp[]=[{
 slug:'multisea',name:'MultiSea',category:'marketplaces',status:'listed',mode:'external',
 origin:'https://multisea.io',launchUrl:'https://multisea.io/',referral:{code:'bude',url:'https://multisea.io/?ref=bude'},
 // First-party provider artwork. Provenance is recorded in docs/app-center-v1.md.
 brand:{icon:'/app-center/multisea/icon-f544b893.webp',banner:'/app-center/multisea/banner-124c1128.webp',width:1500,height:502,
  alt:{en:'MultiSea’s silver wordmark above a dark ocean horizon',es:'Marca plateada de MultiSea sobre el horizonte de un océano oscuro'}},
 subtitle:{en:'Browse NFT collections across chains, then narrow the view to Robinhood.',es:'Explora colecciones NFT de distintas redes y filtra por Robinhood.'},
 about:{en:'Collections is where you look for an existing project. Launchpad is where you check the schedule for new mints. MultiSea keeps those views separate, so you can look around before deciding whether to connect a wallet.',es:'En Colecciones puedes buscar proyectos existentes. En Launchpad puedes consultar el calendario de nuevas acuñaciones. MultiSea separa esas vistas para que puedas explorar antes de decidir si conectas una cartera.'},
 stops:[
  {id:'collections',title:{en:'Collections',es:'Colecciones'},teaser:{en:'Browse by chain. Start with the Robinhood filter.',es:'Busca por red. Empieza con el filtro Robinhood.'},description:{en:'Choose Robinhood in the chain filters to narrow the catalog. Change the sort to see what’s newest or compare by floor.',es:'Elige Robinhood en el filtro de redes. Cambia el orden para ver las novedades o comparar por precio mínimo.'}},
  {id:'launchpad',title:{en:'Launchpad',es:'Launchpad'},teaser:{en:'Find upcoming mints and spot demo listings.',es:'Consulta próximas acuñaciones y distingue las fichas Demo.'},description:{en:'Find the Live, Upcoming and Ended tabs. A listing marked Demo is an example, even if it appears under Live.',es:'Consulta las pestañas Live, Upcoming y Ended. Una ficha marcada Demo es un ejemplo, aunque aparezca en Live.'}},
 ],
 binding:null,
}];

export function reviewedExternalHref(value:string,approvedOrigin:string,referralCode?:string){
 try{
  const u=new URL(value),o=new URL(approvedOrigin);
  if(o.protocol!=='https:'||o.origin!==approvedOrigin||u.origin!==approvedOrigin||u.username||u.password||u.hash||u.port||u.pathname!=='/')return null;
  if(referralCode===undefined)return u.search?null:u.href;
  if(!/^[a-zA-Z0-9_-]{1,40}$/.test(referralCode)||u.search!=='?ref='+referralCode)return null;
  return u.href;
 }catch{return null;}
}

/** Exact first-party public entry points reviewed for this provider only. */
const multiSeaStops={collections:'https://multisea.io/#collections',launchpad:'https://multisea.io/launchpad/'} as const;
export function reviewedAppStopHref(app:Pick<EditorialApp,'slug'|'origin'|'status'|'stops'>,id:unknown){
 if(app.status!=='listed'||app.slug!=='multisea'||app.origin!=='https://multisea.io'||(id!=='collections'&&id!=='launchpad'))return null;
 return app.stops.some(stop=>stop.id===id)?multiSeaStops[id]:null;
}

export function listApps(category?:AppCategory){
 return catalog.filter(app=>app.status==='listed'&&(!category||app.category===category)&&reviewedExternalHref(app.launchUrl,app.origin)!==null);
}
export function findApp(slug:string){return listApps().find(a=>a.slug===slug);}
export function parseAppCategory(value:unknown):AppCategory|undefined{
 return typeof value==='string'&&Object.hasOwn(appCategories,value)?value as AppCategory:undefined;
}
export function appCenterPath(language:PublicLanguage,slug?:string){
 return (language==='es'?'/es':'')+'/apps'+(slug?'/'+encodeURIComponent(slug):'');
}

/** Contract for existing server projections. Never take owner/visibility from request data. */
export function appProjectAccess(app:Pick<EditorialApp,'status'|'binding'>,project?:{id:string;visible:boolean;storefrontReady:boolean;viewerIsVerifiedOwner:boolean}){
 const linked=app.status==='listed'&&app.binding?.state==='approved'&&project?.id===app.binding.projectId&&project.visible&&project.storefrontReady;
 return {canUseProjectBookmark:linked===true,canOpenManagement:linked===true&&project?.viewerIsVerifiedOwner===true};
}
