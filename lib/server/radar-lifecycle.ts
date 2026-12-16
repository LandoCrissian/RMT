import {retainHistory,type RecordLog} from '../scout-log';
import type {Drop} from '../lammb-mint-radar';
import type {RadarIntelEvent} from '../radar-intelligence';

const key='intelligence/radar-lifecycle-v5.json';
const blockLink=(block:number)=>'https://robinhoodchain.blockscout.com/block/'+block;
const validBlock=(block:unknown):block is number=>Number.isSafeInteger(block)&&Number(block)>0;
type PublicRow={drop:Drop;projectId:string};
type Config={block:number;contract:string;price:string;time:string;cap:number;fee?:number};
type State={history?:RecordLog;all:RadarIntelEvent[];config?:Record<string,Config>};
export function configurationChanges(before:Config,after:Config){
 return (['price','time','cap','fee'] as const).filter(key=>before[key]!==undefined&&after[key]!==undefined&&before[key]!==after[key]);
}
export function observedConfiguration(rows:PublicRow[],previous:Record<string,Config>,at:number){
 const configs={...previous},events:RadarIntelEvent[]=[];
 for(const {drop,projectId} of rows){
  const p=drop.phases.find(p=>p.kind==='public'), block=drop.discoveryBlock;
  if(!p||!validBlock(block)||!validBlock(drop.chainIdentityBlock)||p.wei===null||p.limit===null)continue;
  const key=projectId+':'+drop.contract;
  const before=configs[key],next={block,contract:drop.contract,price:p.wei+'/'+p.currency,time:p.start+'/'+p.end,cap:p.limit,fee:drop.scheduleFeeBps};
  if(before&&block<=before.block)continue;
  configs[key]=next;
  const changes=before?configurationChanges(before,next):[];
  if(changes.length)events.push({id:key+':config:'+block,projectId,name:drop.name,at,kind:'configuration',href:blockLink(block),previousHref:blockLink(before.block),before,after:next,changes});
 }
 return {config:Object.fromEntries(Object.entries(configs).sort((a,b)=>b[1].block-a[1].block).slice(0,350)),events};
}

export function observedLifecycle(rows:PublicRow[],at:number,market:Drop[]=[]){
 const items:RadarIntelEvent[]=[];
 for(const {drop,projectId} of rows){
  const {name,contract,discoveryBlock,chainIdentityBlock,mintActivity}=drop;
  if(!/^0x[0-9a-f]{40}$/.test(contract)||!validBlock(chainIdentityBlock))continue;
  if(validBlock(discoveryBlock)&&drop.phases.some(p=>p.kind==='public'&&p.start<p.end)){
   items.push({id:projectId+':schedule:'+contract+':'+discoveryBlock,projectId,name,at,kind:'schedule',href:blockLink(discoveryBlock)});
  }
  const matched=market.find(m=>m.contract===contract&&m.slug===drop.marketplaceSlug&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(m.slug)&&m.at<=at&&m.at>at-3_600_000);
  if(matched&&validBlock(discoveryBlock)){
   const publicPhase=drop.phases.find(p=>p.kind==='public'&&matched.phases.some(m=>m.kind==='public'&&m.id===matched.active&&m.start===p.start&&m.end===p.end&&m.wei===p.wei&&m.currency===p.currency&&m.limit===p.limit));
   if(publicPhase&&matched.at>=publicPhase.start&&matched.at<publicPhase.end&&matched.remaining!==0)
    items.push({id:projectId+':mint-open:'+contract+':'+discoveryBlock,projectId,name,at:matched.at,kind:'mint-open',href:'https://opensea.io/collection/'+matched.slug});
   if(matched.remaining===0)
    items.push({id:projectId+':mint-exhausted:'+contract,projectId,name,at:matched.at,kind:'mint-exhausted',href:'https://opensea.io/collection/'+matched.slug});
  }
  if(mintActivity&&validBlock(mintActivity.from)&&validBlock(mintActivity.through)&&mintActivity.through>=mintActivity.from&&mintActivity.count>0){
   items.push({id:projectId+':mint-observed:'+contract,projectId,name,at,kind:'mint-observed',href:blockLink(mintActivity.through),...(mintActivity.sampleTx?{mintTx:mintActivity.sampleTx}:{})});
  }
 }
 return items;
}
export function mergeLifecycle(stored:RadarIntelEvent[],observed:RadarIntelEvent[]){
 const byId=new Map(stored.map(event=>[event.id,event]));
 for(const event of observed)if(!byId.has(event.id))byId.set(event.id,event);
 const count=new Map<string,number>();
 return [...byId.values()].sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id)).filter(e=>{
  const id=e.projectId+':'+e.kind,n=count.get(id)??0;count.set(id,n+1);return n<4;
 }).slice(0,900);
}
export async function recordRadarLifecycle(bucket:R2Bucket,rows:PublicRow[],at:number,market:Drop[]=[]){
 const events=observedLifecycle(rows,at,market);
 if(!events.length)return true;
 for(let tries=0;tries<3;tries++){
  const prior=await bucket.get(key);
  const old=await prior?.json<State>();
  const changes=observedConfiguration(rows,old?.config??{},at);
  const all=mergeLifecycle(old?.all??[],[...events,...changes.events]);
  if(old&&all.length===old.all.length&&all.every((e,i)=>e.id===old.all[i].id)&&JSON.stringify(changes.config)===JSON.stringify(old.config??{}))return true;
  // Persist the longer record atomically with the same successful checkpoint.
  const history=retainHistory(old?.history,[...(old?.all??[]),...events,...changes.events],at);
  if(await bucket.put(key,JSON.stringify({all,config:changes.config,history}),{onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}}))return true;
 }
 return false;
}
export async function readScoutLog(bucket:R2Bucket|undefined,now:number){
 const state=await (await bucket?.get(key))?.json<State>();
 return state?.history??retainHistory(undefined,state?.all??[],now);
}
export async function readRadarLifecycle(bucket:R2Bucket|undefined){
 const state=await (await bucket?.get(key))?.json<State>();
 // Older records store change flags only. A value is attributable to an
 // event only when its contract and exact observation block match.
 const configs=state?.config;
 return (state?.all??[]).map(e=>{
  if(e.after||!configs||!['configuration','schedule'].includes(e.kind)||!/^chain-4663-[a-f0-9]{40}$/.test(e.projectId))return e;
  const contract='0x'+e.projectId.slice(11),value=configs[e.projectId+':'+contract];
  return value?.contract===contract&&validBlock(value.block)&&e.href===blockLink(value.block)?{...e,after:value}:e;
 });
}
