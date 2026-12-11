import type {PublicLanguage} from './public-locales';

export const appCategories = {
 explorers:{en:'Explorers',es:'Exploradores'},
 analytics:{en:'Analytics',es:'Analítica'},
 launchpads:{en:'Launchpads',es:'Lanzamientos'},
 markets:{en:'Markets',es:'Mercados'},
 marketplaces:{en:'NFTs',es:'NFTs'},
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
 color?:string; slug:string; name:string; category:AppCategory; status:'listed'|'disabled'; mode:'external';
 origin:string; launchUrl:string; referral?:{code:string;url:string};
 subtitle:Localized; about:Localized; stops:readonly AppStop[]; brand?:AppBrand;
 /** A binding is reviewed separately. Null never creates a synthetic project. */
 binding:{projectId:string; state:'approved'|'pending'|'revoked'}|null;
}>;
type Entry=[string,string,AppCategory,string,string,string,string,string,string];
const additions:Entry[]=[
 ['blockscout','Blockscout','explorers','https://robinhoodchain.blockscout.com/','#72c6ff',
 'Trace a transaction or inspect a contract.','Rastrea una transacción o consulta un contrato.',
 'Paste a public transaction hash into search. Check the status and block, then compare the recipient and token transfers with what you expected. A successful transaction alone does not verify the recipient.',
 'Pega el hash público en el buscador. Comprueba el estado y el bloque. Compara el destino y los tokens transferidos con lo esperado. El éxito de la operación no verifica al destinatario.'],
 ['defillama','DeFiLlama','analytics','https://defillama.com/chain/robinhood-chain','#a69aff',
 'Compare protocols by deposits and trading volume.','Compara depósitos y volumen entre protocolos.',
 'Start with the Robinhood Chain protocol table. Compare two protocols in the same category over the same period. TVL describes the value currently locked, while volume measures trades over time.',
 'En la tabla de Robinhood Chain, compara dos protocolos de la misma categoría y periodo. El TVL mide el valor bloqueado y el volumen mide las operaciones durante un intervalo.'],
 ['pons','Pons','launchpads','https://ponsfamily.com/launchpad','#ff995e',
 'Follow new tokens from launch to trading.','Sigue nuevos tokens desde su lanzamiento.',
 'Search by contract address. Check the launch version before interpreting progress. V2 uses a bonding curve and can graduate to a pool. V3 starts with a pool, so there is no graduation step.',
 'Busca por dirección de contrato y comprueba la versión. En V2 el precio sigue una curva y el token puede pasar a un fondo de liquidez. V3 empieza directamente en un fondo.'],
 ['hoodscan','HoodScan','explorers','https://hoodscan.co/','#59e3bb',
 'Explore wallet activity and recent swaps.','Explora la actividad de carteras y los intercambios recientes.',
 'Search for a public address or transaction hash. Open a trade and compare both sides of the swap. A transfer between wallets alone does not establish a sale.',
 'Busca una dirección pública o el hash de una transacción. Abre una operación y compara los dos lados del intercambio. Una transferencia entre carteras no prueba una venta.'],
 ['growthepie','growthepie','analytics','https://www.growthepie.com/chains/robinhood','#ef94dd',
 'See how network activity changes over time.','Observa cómo cambia la actividad de la red.',
 'Choose a time range on the chain dashboard. Compare transaction counts with active addresses over that same period. One person can use multiple addresses, so avoid treating them as a user count.',
 'Selecciona un periodo y compara transacciones y direcciones activas en el mismo intervalo. Una persona puede usar varias direcciones. No equivalen a usuarios únicos.'],
 ['chainlist','ChainList','tools','https://chainlist.org/chain/4663','#ffcc55',
 'Check the network ID and RPC endpoints.','Consulta el ID de red y los puntos de conexión RPC.',
 'Look for chain ID 4663 and ETH. Compare the endpoint with the network documentation before changing any wallet settings. The test network uses 46630.',
 'Busca el ID 4663 y ETH. Compara el RPC con la documentación de la red antes de cambiar tu cartera. La red de pruebas usa el ID 46630.'],
 ['noxa','NOXA Fun','launchpads','https://fun.noxa.fi/','#ff827f',
 'Browse launches and the launchpad’s activity.','Explora lanzamientos y estadísticas de la plataforma.',
 'Open the token list and compare it with the Stats view. Check the network and full contract address before matching a listing to a project. Names and symbols can repeat.',
 'Compara la lista de tokens con la sección Stats. Comprueba la red y la dirección completa del contrato antes de atribuirlo a un proyecto. Los nombres y símbolos pueden repetirse.'],
 ['geckoterminal','GeckoTerminal','markets','https://www.geckoterminal.com/robinhood/pools','#b2ed73',
 'Compare liquidity across trading pools.','Compara la liquidez de los fondos.',
 'Pick a pair and check the pool address, exchange and quote token. Two pools can use the same token but have very different liquidity. Compare the same time window.',
 'Selecciona un par y comprueba la dirección del fondo, el mercado y el activo de cotización. Dos fondos del mismo token pueden tener liquidez muy distinta. Usa el mismo periodo.'],
 ['dexscreener','DEX Screener','markets','https://dexscreener.com/robinhood','#80aaff',
 'Read pair charts and recent trades.','Consulta gráficos de pares y operaciones recientes.',
 'Open a pair on the Robinhood network. Check the chart interval and compare volume with the individual trades below it. A trending listing is a discovery signal, not an endorsement.',
 'Abre un par de la red Robinhood. Revisa el intervalo del gráfico y compara el volumen con las operaciones individuales. Las tendencias no son recomendaciones.']
];
const extraApps=additions.map(([slug,name,category,launchUrl,color,en,es,english,spanish]):EditorialApp=>({
 slug,name,category,launchUrl,color,origin:new URL(launchUrl).origin,status:'listed',mode:'external',
 subtitle:{en,es},about:{en:english,es:spanish},stops:[],binding:null
}));
export function reviewedLaunch(app:EditorialApp){
 if(app.status!=='listed')return null;
 const entry=additions.find(([slug])=>slug===app.slug);
 if(!entry)return app.slug==='multisea'&&app.origin==='https://multisea.io'?reviewedExternalHref(app.launchUrl,app.origin):null;
 const url=new URL(entry[3]);
 return url.protocol==='https:'&&!url.username&&!url.password&&!url.search&&!url.hash&&url.origin===app.origin&&app.launchUrl===entry[3]?entry[3]:null;
}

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
},...extraApps];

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
 return catalog.filter(app=>app.status==='listed'&&(!category||app.category===category)&&reviewedLaunch(app)!==null);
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
