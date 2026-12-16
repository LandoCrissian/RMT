import {decodeMoment,type OwnerCheck,type Sighting} from './scout-log';
import type {Project} from './catalog';
import type {RadarData} from './nft-discovery';
import {discoveries,visible,pinned} from './nft-discovery';
import {updates,type Sources} from './discovery-pulse';
import {radarCount, type RadarMetrics,type MintTerms,type RadarIntelEvent} from './radar-intelligence';

export const day=86_400_000;
const scan='https://robinhoodchain.blockscout.com/';
export const scoutAddress=(v:unknown)=>typeof v==='string'&&/^0x[0-9a-f]{40}$/i.test(v)&&!/^0x0{40}$/i.test(v)?v.toLowerCase():undefined;
export function scoutName(v:unknown){
 if(typeof v!=='string'||v.length>85||!v.trim()||!/\p{L}/u.test(v)||
  /[\p{C}<>\\/@]|(?:www\.|https?:|\.com\b|\.xyz\b|\.io\b|sentinel|outskirts)|\b(?:test|spam|airdrop|connect wallet|claim now|free mint|seed phrase)\b/iu.test(v))return;
 return v.trim();
}
export type SourceName='crius'|'hood';
type Sample={at:number;liquidity:number;holders?:number;traders?:number};
export type SourceItem={key:string;kind:'external'|'revised'|'token';at:number;name:string;href:string;contract?:string;category?:string;sample?:Sample;first?:Sample};
export type SourceReport={reason?:string;checked:number;items:SourceItem[];status:'ok'|'unavailable'|'delayed'};
export type ScoutReport=Record<SourceName,SourceReport>&{sightings?:Sighting[];owners?:'starting'|'partial'|'delayed';intelligence?:import('../components/ScoutForecasts').Intelligence|null;deployers?:Record<string,import('./server/scout-deployers').Deployer>};
export type Milestone={mintTx?:string;address?:string;previousHref?:string;before?:MintTerms;after?:MintTerms;at:number;kind:SourceItem['kind']|'directory'|'post'|'discovered'|'schedule'|'mint-observed'|'configuration'|'marketplace'|'launch';href:string;detail?:string};
export type Metric={kind:'holders'|'minted'|'traders'|'liquidity';at:number;value:number;href:string};
export type RecordItem={owner?:OwnerCheck;key:string;name:string;group:'apps'|'nfts'|'tokens'|'directory';steps:Milestone[];at:number;
 project?:Project;art?:string;contract?:string;category?:string;metrics:Metric[];first?:Sample};
export type Watch={key:string;since:number;baseline:Metric[]};
export type WatchState={watches:Watch[];seen:number};
export function localScout(raw:string|null,now:number):WatchState{
 const blank={watches:[],seen:0};
 if(!raw||raw.length>80000)return blank;
 try{
  const v=JSON.parse(raw) as WatchState;
  const seen=Number.isSafeInteger(v?.seen)&&v.seen>0&&v.seen<=now?v.seen:0;
  const watches=Array.isArray(v?.watches)?v.watches.filter(w=>typeof w?.key==='string'&&/^[a-z0-9-]{1,140}$/.test(w.key)&&
    Number.isSafeInteger(w.since)&&w.since>0&&w.since<=now&&Array.isArray(w.baseline)&&w.baseline.length<=4&&
    w.baseline.every(m=>m&&Number.isSafeInteger(m.value)&&m.value>=0&&Number.isSafeInteger(m.at)&&m.at<=w.since)).slice(0,60):[];
  return {seen,watches};
 }catch{return blank}
}
export function delta(item:RecordItem,w:Watch|undefined,metric:Metric){
 if(w&&w.key!==item.key)return;
 const start=w?.baseline.find(m=>m.kind===metric.kind&&m.href===metric.href);
 if(start&&start.at<metric.at)return metric.value-start.value;
 const first=item.first;
 if(!w&&first&&first.at<metric.at&&metric.kind!=='minted'){
  const value=first[metric.kind];
  if(value!==undefined)return metric.value-value;
 }
}
export function changedSince(item:RecordItem,w:Watch){
 return item.key===w.key&&(item.at>w.since||item.metrics.some(m=>!!delta(item,w,m)));
}
export function scoutFeed(projects:Project[],intel:RadarData|null,live:Sources,report:ScoutReport|null,now:number){
 const map=new Map<string,RecordItem>();
 const directory=visible(projects);
 function add(input:Omit<RecordItem,'steps'|'at'|'metrics'>&{metrics?:Metric[]},step:Milestone){
  if(!Number.isSafeInteger(step.at)||step.at>now||step.at<=now-30*day)return;
  const item=map.get(input.key)??{...input,metrics:input.metrics??[],steps:[] as Milestone[],at:0};
  const duplicate=item.steps.find(s=>s.kind===step.kind&&s.href===step.href&&(s.at===step.at||step.address));
  if(duplicate){
   duplicate.before??=step.before;duplicate.after??=step.after;duplicate.mintTx??=step.mintTx;
   if(step.address&&step.at<duplicate.at){
    duplicate.at=step.at;item.at=Math.max(...item.steps.map(s=>s.at));
   }
  }else{
   item.steps.push(step);item.at=Math.max(item.at,step.at);
  }
  map.set(item.key,item);
 }
 const projectKey=(p:Project)=>'rmt-'+p.id;
 for(const p of directory){
  const at=Date.parse(p.listedAt||'');
  add({key:projectKey(p),name:p.name,group:'directory',project:p},{at,kind:'directory',href:'/projects/'+p.slug});
 }
 for(const post of updates({...live,catalog:directory},[],now)){
  if(post.kind==='post'){
   const p=directory.find(p=>p.id===post.pid);
   if(p)add({key:projectKey(p),name:p.name,group:'directory',project:p},{at:post.at,kind:'post',href:'/projects/'+p.slug+'#updates',detail:post.detail});
  }else if(post.kind==='launch'&&scoutAddress(post.contract)&&post.url&&scoutName(post.name)){
   add({key:'token-'+post.contract,name:post.name,group:'tokens',contract:post.contract,category:'Pons'},{at:post.at,kind:'launch',href:post.url});
  }
 }
 const owners=new Map<string,OwnerCheck>();
 const sightings:RadarIntelEvent[]=[];
 if(Array.isArray(report?.sightings))for(const row of report.sightings.slice(0,3100)){
  const name=scoutName(row?.name),id=row?.id;
  if(!name||typeof id!=='string'||!/^chain-4663-[a-f0-9]{40}$/.test(id)||
     !Number.isSafeInteger(row.at)||row.at<=now-30*day||row.at>now)continue;
  sightings.push({name,id,at:row.at,projectId:id,kind:'discovered',href:scan+'address/0x'+id.slice(11)});
  const o=row.owner;
  if(o&&Number.isSafeInteger(o.at)&&o.at<=now&&now-o.at<day&&Number.isSafeInteger(o.block)&&o.block>0){
   owners.set(id,{at:o.at,block:o.block,address:scoutAddress(o.address)});
  }
  if(Array.isArray(row.history))for(const moment of row.history.slice(0,36)){
   if(Array.isArray(moment)&&['mint-observed','configuration','schedule'].includes(moment[0])&&
      typeof moment[3]!=='object'&&(moment[3]===undefined||typeof moment[3]==='string')&&Number.isSafeInteger(moment[2]))
    sightings.push(decodeMoment(id,name,moment));
  }
 }
 const recent=intel?.status==='ok'&&Array.isArray(intel.timeline)?intel.timeline:[];
 const timeline=[...sightings,...recent];
 const matches=discoveries(intel,now);
 const byAddress=new Map([...pinned.values()].map(p=>[p.contract,p.projectId]));
 const byId=new Map(directory.map(p=>[p.id,p]));
 const metrics=(intel as (RadarData&{monitoring?:{projectId:string;metrics:RadarMetrics}[]})|null)?.monitoring;
 const ids=new Set<string>();
 for(const event of timeline){
  const name=scoutName(event?.name),id=event?.projectId;
  if(!name||typeof id!=='string'||!/^chain-4663-[a-f0-9]{40}$/.test(id))continue;
  const contract=scoutAddress('0x'+id.slice(11));
  if(!contract)continue;
  const kind=event.kind;
  const match=matches.find(d=>d.contract===contract);
  if(kind==='discovered'){if(event.href!==scan+'address/'+contract)continue;}
  else if(kind==='marketplace'){if(!match||event.href!==match.marketplace)continue;}
  else if(kind==='schedule'||kind==='mint-observed'||kind==='configuration'){
   if(!/^https:\/\/robinhoodchain\.blockscout\.com\/block\/[1-9]\d{0,14}$/.test(event.href))continue;
  }else continue;
  const pid=byAddress.get(contract)??id;
  const project=byId.get(pid);
  const key=project?projectKey(project):id;
  const changes=(event as {changes?:unknown}).changes;
  const detail=kind==='configuration'&&Array.isArray(changes)?changes.filter(v=>['cap','price','time','fee'].includes(v)).join(','):undefined;
  const config=event as RadarIntelEvent;
  const prev=config.previousHref;
  const previousHref=kind==='configuration'&&typeof prev==='string'&&/^https:\/\/robinhoodchain\.blockscout\.com\/block\/[1-9]\d{0,14}$/.test(prev)&&Number(prev.split('/').pop())<Number(event.href.split('/').pop())?prev:undefined;
  const before=previousHref?checkTerms(config.before,contract,previousHref):undefined;
  const after=['schedule','configuration'].includes(kind)?checkTerms(config.after,contract,event.href):undefined;
  const mintTx=kind==='mint-observed'&&typeof config.mintTx==='string'&&/^0x[a-f0-9]{64}$/.test(config.mintTx)?config.mintTx:undefined;
  add({key,group:'nfts',owner:owners.get(id),name:project?.name||name,contract,project,art:match?.image},{address:contract,mintTx,at:event.at,kind,href:event.href,detail,previousHref,before,after});
  const item=map.get(key);
  if(!item||ids.has(key))continue;
  ids.add(key);item.contract=contract;item.group='nfts';item.owner=owners.get(id);
  const row=Array.isArray(metrics)?metrics.find(r=>r?.projectId===id)?.metrics:undefined;
  for(const k of ['holders','minted'] as const){
   const m=row?.[k],value=radarCount(m?.value);
   if(!m||value===undefined||!Number.isSafeInteger(m.at)||m.at>now||now-m.at>2*day||
      !(m.source===scan+'token/'+contract||(match&&(m.source===match.marketplace||m.source===match.marketplace+'/activity'))))continue;
   item.metrics.push({kind:k,value,at:m.at,href:m.source});
  }
 }
 for(const source of ['hood','crius'] as const){
  const r=report?.[source];
  if(!r||!Array.isArray(r.items)||!Number.isSafeInteger(r.checked)||r.checked>now||now-r.checked>day||r.status==='unavailable')continue;
  for(const row of r.items){
   if(!scoutName(row?.name)||typeof row.key!=='string'||typeof row.href!=='string')continue;
   if(source==='hood'){
    if(!['revised','external'].includes(row.kind)||!/^hood-[a-z0-9][a-z0-9-]{0,95}$/.test(row.key)||row.href!=='https://hoodl2.com/entity/'+row.key.slice(5))continue;
    const p=directory.find(p=>p.slug===row.key.slice(5)&&p.name.toLowerCase()===row.name.toLowerCase());
    add({key:p?projectKey(p):row.key,name:row.name,group:p?'directory':'apps',project:p,category:row.category},
      {kind:row.kind,at:row.at,href:row.href});
   }else{
    const contract=scoutAddress(row.contract),m=row.sample;
    if(!contract||row.key!=='token-'+contract||row.kind!=='token'||row.href!==scan+'address/'+contract||
     !m||!Number.isSafeInteger(m.at)||m.at>now||m.at<row.at||now-m.at>7*day)continue;
    add({key:row.key,name:row.name,group:'tokens',contract,category:row.category},{at:row.at,kind:'token',href:row.href});
    const item=map.get(row.key);
    if(!item)continue;
    item.first=row.first;
    for(const k of ['liquidity','holders','traders'] as const){
     const value=radarCount(m[k]);
     if(value!==undefined)item.metrics.push({kind:k,at:m.at,value,href:'https://docs.crius.sh/reference/discovery/token-lists/'});
    }
   }
  }
 }
 const rows=[...map.values()];
 for(const item of rows)item.steps.sort((a,b)=>b.at-a.at);
 return rows.sort((a,b)=>b.at-a.at||a.key.localeCompare(b.key));
}
// Avoid letting a burst of tokens bury all other discoveries on the home page.
export function sampleFeed(items:RecordItem[]){
 const groups=new Set<string>();
 const chosen=items.filter(row=>!groups.has(row.group)&&!!groups.add(row.group));
 return [...chosen,...items.filter(row=>!chosen.includes(row))].slice(0,4);
}

function checkTerms(v:MintTerms|undefined,address:string,url:string){
 if(!v||v.contract!==address||!Number.isSafeInteger(v.block)||v.block<=0||url!==scan+'block/'+v.block||
  typeof v.time!=='string'||!/^\d{12,14}\/\d{12,14}$/.test(v.time)||typeof v.price!=='string'||!/^\d{1,78}\/0x0{40}$/.test(v.price)||
  !Number.isSafeInteger(v.cap)||v.cap<0||v.fee!==undefined&&(!Number.isSafeInteger(v.fee)||v.fee<0||v.fee>10000))return;
 const [start,end]=v.time.split('/').map(Number);
 if(end>start&&end<8640000000000000)return v;
}
export function exactEth(terms:MintTerms){
 const raw=terms.price.split('/')[0].padStart(19,'0');
 const digits=raw.slice(-18).replace(/0+$/,'');
 return raw.slice(0,-18)+(digits?'.'+digits:'')+' ETH';
}
// Mint evidence is the end of the observed scan range. Require both orders
// to agree. This cannot identify a paid sale or the first mint on the chain.
export function afterMint(item:RecordItem,step:Milestone){
 if(step.kind!=='configuration'||!step.detail||!step.previousHref||!item.contract||step.address!==item.contract)return;
 const height=(url:string)=>Number(url.split('/').at(-1));
 return item.steps.find(m=>m.kind==='mint-observed'&&m.address===step.address&&
  m.at<step.at&&height(m.href)<height(step.href));
}
export function scoutFocus(rows:RecordItem[],group:string){
 if(group==='all')return rows;
 if(group==='early')return rows.filter(r=>r.group==='nfts'&&r.steps.some(s=>s.kind==='discovered')&&!r.steps.some(s=>s.kind==='mint-observed')).map(r=>{const first=r.steps.find(s=>s.kind==='discovered')!;return {...r,at:first.at,steps:[first,...r.steps.filter(s=>s!==first)]}}).sort((a,b)=>b.at-a.at);
 if(['apps','directory','nfts','tokens'].includes(group))return rows.filter(r=>r.group===group);
 return rows.flatMap(row=>{
  const step=row.steps.find(s=>group==='after-mint'?!!afterMint(row,s):(group==='new'?s.kind==='directory':s.kind===group)||s.kind==='configuration'&&s.detail?.split(',').includes(group));
  return step?[{...row,at:step.at,steps:[step,...row.steps.filter(s=>s!==step)]}]:[];
 }).sort((a,b)=>b.at-a.at);
}

export type AddressWatch={address:string;since:number;known:string[]};
export function addressWatches(raw:string|null,now:number):AddressWatch[]{
 if(!raw||raw.length>500000)return [];
 try{
  const rows=JSON.parse(raw);
  const keys=new Set<string>();
  return !Array.isArray(rows)?[]:rows.slice(0,40).flatMap((item):AddressWatch[]=>{
   const address=scoutAddress(item?.address);
   if(!address||keys.has(address)||!Number.isSafeInteger(item.since)||item.since>now||item.since<1||
      !Array.isArray(item.known)||item.known.length>3100)return [];
   keys.add(address);
   return [{address,since:item.since,known:item.known.flatMap((raw:unknown)=>scoutAddress(raw)??[])}];
  });
 }catch{return []}
}

export function relatedCollections(rows:RecordItem[],watches:AddressWatch[]){
 const groups=new Map<string,RecordItem[]>();
 const seen=new Set<string>();
 for(const row of rows){
  const address=scoutAddress(row.owner?.address);
  if(!address||!row.contract||seen.has(row.contract)||row.group!=='nfts')continue;
  seen.add(row.contract);
  const members=groups.get(address)??[];
  members.push(row);
  groups.set(address,members);
 }
 for(const watch of watches)if(!groups.has(watch.address))groups.set(watch.address,[]);
 return [...groups].map(([address,members])=>{
  const watch=watches.find(w=>w.address===address);
  const known=new Set(watch?.known);
  const fresh=watch?members.filter(m=>!known.has(m.contract!)&&m.owner!.at>watch.since):[];
  const mints=members.filter(m=>m.steps.some(s=>s.kind==='mint-observed')).length;
  const revisions=members.filter(m=>m.steps.some(s=>afterMint(m,s))).length;
  return {address,members,watch,fresh,mints,revisions};
 }).sort((a,b)=>b.fresh.length-a.fresh.length||(b.members[0]?.at??0)-(a.members[0]?.at??0));
}
