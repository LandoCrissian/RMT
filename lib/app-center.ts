import type {PublicLanguage} from './public-locales';

export const appCategories = {
 marketplaces:{en:'Marketplaces',es:'Mercados'},
 games:{en:'Games',es:'Videojuegos'},
 tools:{en:'Tools',es:'Herramientas'},
} as const;
export type AppCategory=keyof typeof appCategories;
type Localized=Record<PublicLanguage,string>;
type EditorialApp=Readonly<{
 slug:string; name:string; category:AppCategory; status:'listed'|'disabled'; mode:'external';
 origin:string; launchUrl:string; referral?:{code:string;url:string};
 subtitle:Localized; about:Localized; features:readonly Localized[];
 /** A binding is reviewed separately. Null never creates a synthetic project. */
 binding:{projectId:string; state:'approved'|'pending'|'revoked'}|null;
}>;
const catalog:readonly EditorialApp[]=[{
 slug:'multisea',name:'MultiSea',category:'marketplaces',status:'listed',mode:'external',
 origin:'https://multisea.io',launchUrl:'https://multisea.io/',referral:{code:'bude',url:'https://multisea.io/?ref=bude'},
 subtitle:{en:'Discover NFT collections across networks, including Robinhood Chain.',es:'Descubre colecciones NFT en varias redes, incluida Robinhood Chain.'},
 about:{en:'MultiSea is an independent NFT marketplace. Its collection browser has a Robinhood Chain filter, and its Launchpad lists mints. Explore the site directly without sharing your RMT account.',es:'MultiSea es un mercado de NFT independiente. Su explorador de colecciones incluye un filtro de Robinhood Chain y su Launchpad muestra acuñaciones. Explora el sitio directamente sin compartir tu cuenta de RMT.'},
 features:[{en:'Browse multichain collections',es:'Explorar colecciones multicadena'},{en:'Filter by Robinhood Chain',es:'Filtrar por Robinhood Chain'},{en:'Explore the MultiSea Launchpad',es:'Explorar el Launchpad de MultiSea'}],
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
