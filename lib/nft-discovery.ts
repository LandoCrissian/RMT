import type {Project} from './catalog';
import type {WindowData} from './server/nft-window';
import {directoryFloorMarkets} from './directory-floor-markets';
import {collectionSlug} from './radar-directory';
import {storefrontReady} from './storefront-readiness';
import artwork from './experience-artwork.json';
export const pinned=new Map(directoryFloorMarkets.map(p=>[p.projectId,p]));
export const target=(raw:string)=>{
 try{const url=new URL(raw);return url.protocol==='https:'&&!url.username&&!url.password&&!url.port?url:null;}catch{return null;}
};
export const safeArt=(raw:string|undefined)=>{
 if(!raw||typeof raw!=='string')return '';
 if(/^\/(?:projects|media|experiences|app-center|app-art|discovery-icons)\/[\w/.-]+$/.test(raw)&&!raw.includes('..'))return raw;
 const u=target(raw);
 return u&&['i2c.seadn.io','i.seadn.io'].includes(u.hostname)?u.href:'';
};
export const game=(type?:string)=>/^games?\b/i.test(type??'');
export const destinations=(p:Project)=>p.links.filter(l=>target(l.url)&&!/(?:outskirts|sentinel)/i.test(l.url+' '+l.label));
export const imageFor=(p:Project,url?:string)=>safeArt(url?artwork.find(a=>a.project===p.id&&a.destination===url)?.image:'')||safeArt(p.artwork?.banner?.url)||safeArt(p.cover)||safeArt(p.logo);
export const visible=(all:Project[])=>all.filter(p=>p&&typeof p.name==='string'&&typeof p.slug==='string'&&/^[a-z0-9-]+$/.test(p.slug)&&Array.isArray(p.links)&&!/(?:sentinel|outskirts)/i.test(p.slug+' '+p.name)&&storefrontReady(p));
export function validWindow(w:WindowData|null,now:number):w is WindowData{
 return !!w&&Number.isSafeInteger(w.from)&&w.from>130438240&&w.through===w.from+4095&&
 [w.at,w.start,w.checked].every(Number.isSafeInteger)&&w.start>0&&w.start<w.at&&w.at<=w.checked&&w.checked<=now&&now-w.at<3600000&&
 Array.isArray(w.rows)&&new Set(w.rows.map(r=>r?.contract)).size===w.rows.length&&w.rows.every(r=>r&&/^0x[a-f0-9]{40}$/.test(r.contract)&&/^0x[a-f0-9]{64}$/.test(r.tx)&&
 [r.transactions,r.recipients,r.mints,r.transfers,r.last].every(v=>Number.isSafeInteger(v)&&v>=0)&&r.transactions>0&&r.recipients>0&&r.transactions<=r.mints+r.transfers&&r.recipients<=r.mints+r.transfers&&r.last>=w.from&&r.last<=w.through);
}
export function rankNfts(projects:Project[],w:WindowData|null,now:number){
 const rows=validWindow(w,now)?w.rows:[];
 return projects.filter(p=>pinned.has(p.id)||p.classification?.primary==='nft'||p.classification?.secondary?.includes('nft')).map(p=>({p,r:rows.find(r=>r.contract===pinned.get(p.id)?.contract)}))
  .sort((a,b)=>(b.r?.transactions??0)-(a.r?.transactions??0)||(b.r?.recipients??0)-(a.r?.recipients??0)||(b.r?.last??0)-(a.r?.last??0));
}
type RadarRow={projectId:string;name:string;marketplace:string;slug:string;image?:string;checkedAt:number};
type Event={projectId:string;kind:string;at:number;name:string;href:string};
export type RadarData={collector?:{at:number;state:string};status:string;data:RadarRow[];timeline:Event[]};
export function discoveries(data:RadarData|null,now:number){
 if(data?.status!=='ok'||!Array.isArray(data.timeline)||!Array.isArray(data.data))return [];
 const seen=new Set<string>();
 for(const p of directoryFloorMarkets)seen.add(p.contract);
 return [...data.timeline].filter(e=>e?.kind==='discovered'&&Number.isSafeInteger(e.at)&&e.at<=now&&now-e.at<7*86400000).sort((a,b)=>b.at-a.at).flatMap(e=>{
  if(typeof e.projectId!=='string'||!/^chain-4663-[a-f0-9]{40}$/.test(e.projectId))return [];
  const contract='0x'+e.projectId.slice(11);
  if(seen.has(contract)||e.href!=='https://robinhoodchain.blockscout.com/address/'+contract)return [];
  const matches=data.data.filter(v=>v?.projectId===e.projectId);
  const d=matches[0];
  if(matches.length!==1||!d?.slug||typeof d.slug!=='string'||collectionSlug(d.marketplace)!==d.slug||!Number.isSafeInteger(d.checkedAt)||d.checkedAt>now||now-d.checkedAt>48*3600000||
   typeof d.name!=='string'||!d.name.trim()||d.name.length>100||/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]|\b(test|spam|sentinel|outskirts)\b/i.test(d.name)||!safeArt(d.image))return [];
  seen.add(contract);
  const minted=data.timeline.some(m=>m?.projectId===e.projectId&&m.kind==='mint-observed'&&Number.isSafeInteger(m.at)&&m.at>=e.at&&m.at<=now);
  return [{...d,marketplace:'https://opensea.io/collection/'+d.slug,contract,at:e.at,minted}];
 }).sort((a,b)=>b.at-a.at||Number(b.minted)-Number(a.minted));
}

export function newCollections(data:RadarData|null,w:WindowData|null,now:number){
 const rows=validWindow(w,now)?w.rows:[];
 return discoveries(data,now).map(d=>({...d,recent:rows.find(r=>r.contract===d.contract)}))
 .sort((a,b)=>(b.recent?.transactions??0)-(a.recent?.transactions??0)||Number(b.minted)-Number(a.minted)||b.at-a.at);
}
