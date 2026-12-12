import type {Project} from './catalog';
import {destinations,game,pinned,visible} from './nft-discovery';
import {forwardAnchor} from './server/forward-anchor';
import type {readForwardChainMarket} from './server/chain-market';
import type {History} from './server/briefing-index';
type Forward=NonNullable<Awaited<ReturnType<typeof readForwardChainMarket>>>;
export type Market=Forward&{asOf:number;lagBlocks:number;collections:Record<string,{sales:number}>};
export type Launches=NonNullable<History['launches']>&{at:number;from:number};
export type News={id:string;kind:string;project:{id:string};publishedAt:number;title:string;body:string;updateId:string|null};
export type Sources={catalog?:Project[];market?:Market;launches?:Launches;activity?:News[]};
export const fresh=(n:unknown,now:number,age=3600000):n is number=>Number.isSafeInteger(n)&&Number(n)>0&&Number(n)<=now&&now-Number(n)<age;
export function acceptMarket(f:Market|null,now:number){
 if(!f||f.anchor?.chainId!==4663||f.anchor?.hash!==forwardAnchor.hash||f.anchor?.block!==forwardAnchor.block||f.from!==forwardAnchor.block+1||
 f.status!=='observed'||!fresh(f.asOf,now)||!Number.isSafeInteger(f.through)||f.through<f.from||!Number.isSafeInteger(f.lagBlocks)||f.lagBlocks<0||!Array.isArray(f.latest)||!f.collections)return;
 return f;
}
export function acceptLaunches(v:Launches|undefined,now:number){
 if(!v||!fresh(v.checked,now,600000)||!fresh(v.at,now)||v.at>v.checked||!Number.isSafeInteger(v.through)||v.through<=forwardAnchor.block||v.from!==v.through-8191||!Array.isArray(v.recent))return;
 if(v.recent.every(x=>/^0x[a-f0-9]{40}$/.test(x?.address)&&x.facts?.length===1&&x.facts.every(f=>f.kind==='launch'&&/^0x[a-f0-9]{64}$/.test(f.tx)&&Number.isSafeInteger(f.block)&&f.block>=v.from&&f.block<=v.through&&Number.isSafeInteger(f.at)&&f.at<=v.at)))return v;
}
export function catalogRows(rows:Project[]){
 if(!Array.isArray(rows)||!rows.length||!rows.every(p=>p&&/^[a-z0-9-]{1,120}$/.test(p.id)&&typeof p.name==='string'&&typeof p.slug==='string'&&typeof p.tagline==='string'&&typeof p.description==='string'&&Array.isArray(p.links)&&p.links.every(l=>l&&typeof l.label==='string'&&typeof l.url==='string'))||new Set(rows.map(p=>p.id)).size!==rows.length)throw Error('Invalid directory');
 return visible(rows);
}
export const roles=['all','collector','tokens','player','builder','defi'] as const;
export type Role=typeof roles[number];
export const labels={all:['Explore','Explorar'],collector:['NFTs','NFTs'],tokens:['Tokens','Tokens'],player:['Games','Juegos'],builder:['Builders','Creadores'],defi:['DeFi','DeFi']};
export type EventKind='listing'|'edit'|'game'|'post'|'discovered'|'schedule'|'mint-observed'|'launch';
export type PulseEvent={id:string;pid:string;kind:EventKind;at:number;name:string;detail?:string;url?:string;contract?:string};
type State={at:number;items:Record<string,{signature:string;games:string[]}>};
export function snapshot(projects:Project[],at:number):State{
 const items=Object.fromEntries(projects.map(p=>{
  const links=destinations(p);
  const signature=JSON.stringify([p.name,p.tagline,p.description,p.cover,p.launchUrl,links.map(l=>[l.label,l.url,l.type]).sort()]);
  return [p.id,{signature,games:links.filter(l=>game(l.type)).map(l=>l.url)}];
 }));
 return {at,items};
}
export function readState(value:unknown,now:number):State|null{
 const s=value as State;
 if(!s||!Number.isSafeInteger(s.at)||s.at<=0||s.at>now||!s.items||!Object.keys(s.items).length||!Object.values(s.items).every(x=>typeof x?.signature==='string'&&Array.isArray(x?.games)&&x.games.every(g=>typeof g==='string')))return null;
 return s;
}
export function changes(projects:Project[],prev:State,at:number):PulseEvent[]{
 const current=snapshot(projects,at);
 return projects.flatMap(p=>{
  const before=Object.hasOwn(prev.items,p.id)?prev.items[p.id]:undefined,after=current.items[p.id];
  if(before?.signature===after.signature)return [];
  const added=destinations(p).filter(l=>game(l.type)&&!before?.games.includes(l.url));
  return [{id:'catalog-'+p.id,pid:p.id,at,kind:added.length?'game' as const:before?'edit' as const:'listing' as const,name:p.name,detail:added.map(l=>l.label).join(' · ')}];
 });
}
export function updates(s:Sources,timeline:unknown[],now:number){
 const rows:PulseEvent[]=[];
 const seen=new Set<string>();
 function add(row:PulseEvent){
  if(!seen.has(row.id)&&fresh(row.at,now,7*86400000)){seen.add(row.id);rows.push(row)}
 }
 for(const n of s.activity||[]){
  const p=s.catalog?.find(p=>p.id===n?.project?.id);
  if(p&&n.updateId&&typeof n.title==='string'&&['progress','announcement','release','event'].includes(n.kind))add({id:'post-'+n.id,pid:p.id,kind:'post',name:p.name,detail:n.title.slice(0,180),at:n.publishedAt});
 }
 for(const entry of timeline){
  const e=entry as {projectId:string;name:string;kind:EventKind;href:string;at:number};
  if(!e||!['discovered','schedule','mint-observed'].includes(e.kind)||!/^chain-4663-[a-f0-9]{40}$/.test(e.projectId)||typeof e.name!=='string'||!e.name.trim()||e.name.length>100||/sentinel|outskirts|\bspam\b|\btest\b|[\u0000-\u001f\u202a-\u202e]/i.test(e.name))continue;
  const contract='0x'+e.projectId.slice(11);
  if(e.kind==='discovered'?e.href!=='https://robinhoodchain.blockscout.com/address/'+contract:!/^https:\/\/robinhoodchain\.blockscout\.com\/block\/[1-9]\d*$/.test(e.href))continue;
  const pid=[...pinned.values()].find(p=>p.contract===contract)?.projectId||e.projectId;
  add({id:e.kind+contract+e.href,pid,kind:e.kind,at:e.at,name:e.name,contract,url:e.href});
 }
 for(const l of s.launches?.recent||[]){
  const f=l.facts[0];
  add({id:'launch-'+f.tx+l.address,pid:l.address,name:l.name||l.address.slice(0,12)+'…',kind:'launch',at:f.at,contract:l.address,url:'https://robinhoodchain.blockscout.com/tx/'+f.tx});
 }
 return rows.sort((a,b)=>b.at-a.at);
}
export function grouped(rows:PulseEvent[]){
 const seen=new Set<string>();
 return rows.filter(row=>{
  if(!row.contract||row.kind==='launch')return true;
  if(seen.has(row.contract))return false;
  seen.add(row.contract);return true;
 });
}
export function priority(r:PulseEvent,role:Role,saved:string[],watch:string[]){
 if(saved.includes(r.pid)||r.contract&&watch.includes(r.contract))return 3;
 if(role==='player'&&r.kind==='game'||role==='collector'&&['mint-observed','schedule','discovered'].includes(r.kind)||role==='tokens'&&r.kind==='launch'||role==='builder'&&['listing','edit','post'].includes(r.kind))return 2;
 return 0;
}
