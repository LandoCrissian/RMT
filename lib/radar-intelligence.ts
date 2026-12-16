export type RadarField<T>= {value:T; at:number; source:string; provider:'opensea'|'opensea-drop'|'blockscout'|'chain'};
export type RadarMetrics={minted?:RadarField<number>; maximum?:RadarField<number>; indexedSupply?:RadarField<number>; onChainSupply?:RadarField<number>; holders?:RadarField<number>; floor?:RadarField<string>; volume?:RadarField<string>; sales?:RadarField<number>};
export type RadarEvidence={projectId:string; name?:string; slug:string; marketplace:string; image:string|null; website:string|null; x:string|null; checkedAt:number; fields?:{artwork?:RadarField<string>; banner?:RadarField<string>; description?:RadarField<string>; website?:RadarField<string>; x?:RadarField<string>}; metrics?:RadarMetrics; statsAt?:number};
export type MintTerms={block:number;contract:string;price:string;time:string;cap:number;fee?:number};
export type RadarIntelEvent={mintTx?:string;before?:MintTerms;after?:MintTerms;id:string;projectId:string;name:string;kind:'marketplace'|'artwork'|'website'|'x'|'announcement'|'calendar'|'discovered'|'schedule'|'mint-observed'|'mint-open'|'mint-exhausted'|'configuration';at:number;href:string;title?:string;changes?:('price'|'time'|'cap'|'fee')[];previousHref?:string};

const id=/^chain-4663-([0-9a-f]{40})$/;
export const radarSlug=/^[a-z0-9][a-z0-9-]{0,79}$/;
export function radarAddress(projectId:string){const m=id.exec(projectId);return m?'0x'+m[1]:null;}
const asRecord=(x:unknown):Record<string,unknown>=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
function https(value:unknown){
 if(typeof value!=='string'||value.length>700)return null;
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;}catch{return null;}
}
export function contractCollection(body:unknown,address:string){
 const r=asRecord(body);
 return typeof r.address==='string'&&r.address.toLowerCase()===address&&typeof r.collection==='string'&&radarSlug.test(r.collection)
  &&typeof r.contract_standard==='string'&&['erc721','erc1155'].includes(r.contract_standard.toLowerCase())?r.collection:null;
}
export function collectionEvidence(body:unknown,projectId:string,collection:string,reviewed:{website?:string;x?:string},now:number):RadarEvidence|null{
 const r=asRecord(body), address=radarAddress(projectId);
 if(!address||!radarSlug.test(collection)||r.collection!==collection||r.is_disabled===true||r.is_nsfw===true||
  !Array.isArray(r.contracts)||!r.contracts.some(v=>{const c=asRecord(v);return c.chain==='robinhood'&&typeof c.address==='string'&&c.address.toLowerCase()===address;}))return null;
 const artwork=radarArtworkUrl(r.image_url),banner=radarArtworkUrl(r.banner_image_url),image=artwork??banner;
 const listedSite=https(r.project_url), approvedSite=https(reviewed.website);
 const site=listedSite&&/^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/i.test(listedSite.hostname)&&!/(?:^|\.)(?:localhost|local|internal)$/.test(listedSite.hostname)?listedSite:null;
 const website=site&&approvedSite&&site.origin===approvedSite.origin?approvedSite.href:null;
 const handle=typeof r.twitter_username==='string'&&/^[A-Za-z0-9_]{1,15}$/.test(r.twitter_username)?r.twitter_username:null;
 const reviewedX=https(reviewed.x);
 const x=handle&&reviewedX&&reviewedX.hostname==='x.com'&&reviewedX.pathname.replace(/\/$/,'').toLowerCase()==='/'+handle.toLowerCase()?'https://x.com/'+handle:null;
 const marketplace='https://opensea.io/collection/'+collection;
 const field=(value:string):RadarField<string>=>({value,at:now,source:marketplace,provider:'opensea'});
 const description=typeof r.description==='string'?r.description.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,600):'';
 return {projectId,slug:collection,marketplace,image,website,x,checkedAt:now,fields:{
  artwork:artwork?field(artwork):undefined,banner:banner?field(banner):undefined,description:description?field(description):undefined,
  website:site?field(site.href):undefined,x:handle?field('https://x.com/'+handle):undefined}};

}
export function radarEvidenceEvents(previous:RadarEvidence|undefined,next:RadarEvidence,name:string):RadarIntelEvent[]{
 return (['marketplace','artwork','website','x'] as const).flatMap(kind=>{
  const field=kind==='artwork'?'image':kind, value=next[field];
  if(!value||previous?.[field]===value)return [];
  return [{id:next.projectId+':'+kind+':'+next.checkedAt,projectId:next.projectId,name,kind,at:next.checkedAt,href:kind==='artwork'?next.marketplace:value}];
 });
}

export function radarArtworkUrl(value:unknown){
 const u=https(value);
 return u&&['i.seadn.io','i2c.seadn.io'].includes(u.hostname)&&/^\/[^\s]+$/.test(u.pathname)&&!/(?:[<>]|\.svg(?:$|\/)|%)/i.test(u.pathname)?u.href:null;
}
export function radarCount(value:unknown){
 const n=typeof value==='string'&&/^\d{1,15}$/.test(value)?Number(value):value;
 return typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:undefined;
}
export function radarMarketStats(raw:unknown,slug:string,at:number):RadarMetrics{
 const total=asRecord(asRecord(raw).total);
 const source='https://opensea.io/collection/'+slug+'/activity';
 const field=<T>(value:T):RadarField<T>=>({value,at,source,provider:'opensea'});
 const amount=(value:unknown,symbol:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&typeof symbol==='string'&&/^[A-Z0-9]{2,12}$/.test(symbol)?field(value+' '+symbol):undefined;
 const sales=radarCount(total.sales),owners=radarCount(total.num_owners);
 return {floor:amount(total.floor_price,total.floor_price_symbol),volume:amount(total.volume,total.volume_symbol),
  ...(sales===undefined?{}:{sales:field(sales)}),...(owners===undefined?{}:{holders:field(owners)})};
}

// Metadata alone is a nomination for the existing review, not authorization
// to replace moderated copy/artwork or change the first publication date.
export function radarGraduationReady(evidence:RadarEvidence){
 return Boolean(evidence.fields?.artwork&&evidence.fields.description&&evidence.fields.description.value.length>=30&&evidence.marketplace);
}
