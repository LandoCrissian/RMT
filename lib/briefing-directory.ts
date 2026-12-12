import {listApps} from './app-center';
import registry from './briefing-assets.json';
import roles from './briefing-roles.json';
import type {Brief,Builder} from './briefing';

export const sections={
 launch:['Launch hub','Lanzamientos'],defi:['DeFi','DeFi'],stocks:['Stock tokens','Tokens bursátiles'],
 builders:['Projects','Proyectos'],tools:['Tools','Herramientas'],
} as const;
export type Section=keyof typeof sections;
export type Item={
 id:string;group:Section;name:string;label:string;about:string;address?:string;
 ticker?:string;source?:string;route?:string;record?:Brief;artwork?:string;role?:string;
};
export const asOf=registry.checked;
export const byAddress=new Map(registry.records.map(r=>[r.address,r]));
const descriptions:Record<string,[string,string,string,string]>={
 pons:['V2 launch factory','Fábrica de lanzamientos V2','This factory records Pons V2 launches. A later pool registration needs separate evidence. Open a launch below to inspect its transaction.','Esta fábrica registra los lanzamientos de Pons V2. El registro posterior de un fondo requiere pruebas independientes. Consulta la operación de cada lanzamiento.'],
 noxa:['Launch factory','Fábrica de lanzamientos','NOXA documents this contract as its factory on chain 4663. A token name alone cannot establish that it launched here. RMT has no NOXA launch feed yet.','NOXA identifica este contrato como su fábrica en la red 4663. El nombre por sí solo no demuestra el origen del token. RMT aún no indexa sus lanzamientos.'],
 locker:['Launch locker','Contrato de bloqueo','NOXA lists this locker separately from the factory. A locker address alone does not establish how much liquidity a specific project has locked or for how long.','NOXA distingue este contrato de la fábrica. Su dirección no indica cuánta liquidez ha bloqueado un proyecto ni por cuánto tiempo.'],
 uniswap:['Pool manager','Gestor de fondos','One contract manages many v4 pools. Compare the pool ID and both assets before assuming two trades used the same pool.','Un contrato gestiona varios fondos v4. Compara el ID de fondo y ambos activos antes de concluir que dos operaciones usaron el mismo fondo.'],
 morpho:['Lending protocol','Protocolo de préstamos','Morpho Blue hosts separate lending markets. Check the loan asset, collateral, oracle and liquidation threshold for the particular market. This address identifies the protocol only.','Morpho Blue aloja mercados de préstamos separados. Comprueba el activo prestado, la garantía, el oráculo y el umbral de liquidación de cada mercado. Esta dirección solo identifica el protocolo.'],
 weth:['WETH · Wrapped ETH','WETH · ETH envuelto','WETH is the token representation of ETH. Check the contract when a pool or listing asks for WETH. Network fees use native ETH.','WETH es la representación de ETH como token. Verifica el contrato si un fondo o una oferta requiere WETH. Las comisiones de la red usan ETH nativo.'],
 usdg:['USDG · Stablecoin','USDG · Moneda estable','Robinhood lists this USDG address on chain 4663. Compare the full contract before matching a balance or pool by symbol.','Robinhood publica esta dirección de USDG en la red 4663. Compara el contrato completo antes de identificar un saldo o fondo por su símbolo.']
};
export function directory(records:Brief[],builders:Builder[],es:boolean):Item[]{
 const lang=es?'es':'en',i=es?1:0;
 const items:Item[]=roles.map(r=>{
  const info=descriptions[r.id];
  return {id:r.id,role:r.id,group:['pons','noxa','locker'].includes(r.id)?'launch':'defi',address:r.address,
   name:r.name,label:info[i],about:info[2+i],source:r.source,route:['pons','noxa'].includes(r.id)?'/apps/'+r.id:undefined};
 });
 items.push({id:'hood-dev',group:'launch',name:'hood.dev',label:es?'Guía de lanzamiento':'Launch guide',
  about:es?'Según sus documentos, hood.dev crea un fondo de Uniswap v3 desde el inicio. No hay una fase de graduación. RMT no indexa sus lanzamientos.':'The platform describes a Uniswap v3 pool at launch, with no later graduation step. RMT does not index these launches.',source:'https://hood.dev/docs'});
 for(const app of listApps())if(app.category!=='launchpads')items.push({id:'app-'+app.slug,group:'tools',name:app.name,
  label:app.subtitle[lang],about:app.about[lang],route:'/apps/'+app.slug});
 for(const b of builders)items.push({id:'project-'+b.slug,artwork:b.artwork,group:'builders',name:b.name,label:b.community?(es?'Proyecto de la comunidad':'Community project'):(es?'Directorio de RMT':'RMT directory'),about:b.tagline,route:'/projects/'+b.slug});
 for(const r of records){
  const label=r.project?(es?'Colección de RMT':'RMT collection'):r.facts.length?(r.facts.some(f=>f.pool)?'Pons V2 · Uniswap v4':es?'Lanzamiento de Pons V2':'Pons V2 launch'):(es?'Solo nombre y símbolo':'Name and symbol only');
  items.push({id:r.address,group:r.project?'builders':'launch',name:r.name,label,about:'',address:r.address,record:r});
 }
 for(const a of registry.records)items.push({id:a.address,group:'stocks',name:a.ticker,label:a.name,ticker:a.ticker,address:a.address,source:'https://docs.robinhood.com/chain/contracts/',about:es?
  'Este token ofrece exposición económica al activo subyacente. Su titular no adquiere acciones ni derechos de voto. La disponibilidad depende del país y del servicio.':
  'This token provides economic exposure to the underlying security. It confers no share ownership or voting rights. Access depends on location and provider.'});
 return items;
}
export function matchDirectory(items:Item[],q:string,group?:Section){
 const raw=q.trim().toLowerCase(),needle=raw.replace(/^\$/,'');
 if(raw.startsWith('0x')||/^[0-9a-f]{40}$/.test(raw))
  return /^0x[0-9a-f]{40}$/.test(raw)?items.filter(item=>item.address===raw):[];
 const rows=items.filter(item=>!group||group===item.group);
 if(!needle)return rows;
 const score=(item:Item)=>{
  const name=item.name.toLowerCase(),label=item.label.toLowerCase();
  if(name===needle)return 4;
  if(name.startsWith(needle))return 3;
  if(name.includes(needle)||label.startsWith(needle))return 2;
  return [label,item.record?.alias,item.record?.symbol,item.role, ...sections[item.group]].some(v=>v?.toLowerCase().includes(needle))?1:0;
 };
 return rows.map(item=>({item,rank:score(item)})).filter(r=>r.rank>0).sort((a,b)=>b.rank-a.rank).map(r=>r.item);
}
export function compareAddress(expected:string,input:string){
 const a=input.trim().toLowerCase();
 if(!/^0x[0-9a-f]{40}$/.test(a))return 'invalid';
 return a===expected.toLowerCase()?'match':'different';
}
export function connected(item:Item,items:Item[]){
 return items.filter(other=>{
  if(other.id===item.id)return false;
  const record=other.record;
  if(item.ticker)return !!record?.facts.some(f=>f.kind==='launch')&&record.quote===item.address;
  if(item.id==='pons')return !!record?.facts.some(f=>f.kind==='launch');
  if(item.id==='uniswap')return !!record?.facts.some(f=>f.kind==='pool'&&f.pool);
  if(item.id==='noxa'||item.id==='locker')return other.id===(item.id==='noxa'?'locker':'noxa');
  if(item.record)return !!other.ticker&&item.record.quote===other.address&&item.record.facts.some(f=>f.kind==='launch');
  return false;
 });
}
