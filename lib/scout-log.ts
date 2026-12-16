// A compact ledger of public schedule observations. Contract IDs are the
// keys. Never persist names, application text, owners, or arbitrary links.
import type {MintTerms,RadarIntelEvent} from './radar-intelligence';
type Quote=[wei:string,startEnd:string,limit:number,fee?:number];
export type Moment=[kind:'schedule'|'mint-observed'|'configuration',checked:number,height:number,extra?:string,previous?:number,before?:Quote|null,after?:Quote|null];
export type RecordLog=Record<string,Moment[]>;
const prefix='https://robinhoodchain.blockscout.com/block/';
const native='/0x'+'0'.repeat(40);
const month=30*86400000;
const changes=['price','cap','time','fee'] as const;
const height=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>0&&Number(v)<1e15?Number(v):0;
function block(href?:string){
 if(!href?.startsWith(prefix))return 0;
 const value=height(Number(href.slice(prefix.length)));
 return href===prefix+value?value:0;
}
function quote(config:MintTerms|undefined,contract:string,at:number):Quote|null{
 if(!at||config?.contract!==contract||config.block!==at||typeof config.price!=='string'||
    !config.price.endsWith(native)||!/^\d{1,78}$/.test(config.price.split('/')[0])||config.price.split('/').length!==2||
    typeof config.time!=='string'||!/^\d{12,14}\/\d{12,14}$/.test(config.time)||
    !Number.isSafeInteger(config.cap)||config.cap<0)return null;
 const [start,end]=config.time.split('/').map(Number);
 if(end<=start)return null;
 const q:Quote=[config.price.split('/')[0],config.time,config.cap];
 if(config.fee!==undefined&&Number.isSafeInteger(config.fee)&&config.fee>=0&&config.fee<=10000)q.push(config.fee);
 return q;
}
function unpack(q:Quote|null|undefined,contract:string,block:number):MintTerms|undefined{
 if(!q||!block)return;
 return {contract,block,price:q[0]+native,time:q[1],cap:q[2],fee:q[3]};
}
export function decodeMoment(id:string,name:string,m:Moment):RadarIntelEvent{
 const [kind,at,n,info,previous,before,after]=m;
 const contract='0x'+id.slice(11);
 return {name,kind,at,projectId:id,id:id+':'+kind+':'+n,href:prefix+n,
  ...(kind==='mint-observed'&&info?{mintTx:info}:{}),
  ...(kind==='configuration'&&previous?{previousHref:prefix+previous,changes:changes.filter(k=>info?.split(',').includes(k)),
   before:unpack(before,contract,previous),after:unpack(after,contract,n)}:{})};
}
function encode(event:RadarIntelEvent):Moment|null{
 const n=block(event.href),c='0x'+event.projectId.slice(11);
 if(!n||!Number.isSafeInteger(event.at)||!/^chain-4663-[0-9a-f]{40}$/.test(event.projectId))return null;
 if(event.kind==='mint-observed'){
  const m:Moment=[event.kind,event.at,n];
  if(event.mintTx&&/^0x[a-f0-9]{64}$/.test(event.mintTx))m.push(event.mintTx);
  return m;
 }
 if(event.kind==='schedule')return [event.kind,event.at,n];
 if(event.kind!=='configuration')return null;
 const keys=changes.filter(k=>event.changes?.includes(k)),prev=block(event.previousHref);
 if(!prev||prev>=n||!keys.length)return null;
 return [event.kind,event.at,n,keys.join(','),prev,quote(event.before,c,prev),quote(event.after,c,n)];
}
export function retainHistory(old:RecordLog|undefined,events:RadarIntelEvent[],now:number){
 const entries=new Map<string,{id:string,m:Moment}>();
 function add(id:string,m:Moment){
  if(m[1]<=now-month||m[1]>now)return;
  const key=id+'/'+m[0]+'/'+m[2],last=entries.get(key);
  // Scans can revisit a block. Keep the first observation timestamp.
  if(!last||last.m[1]>m[1])entries.set(key,{id,m});
 }
 for(const [id,series] of Object.entries(old??{}))for(const m of series)add(id,m);
 for(const e of events){const m=encode(e);if(m)add(e.projectId,m)}
 const kept:RecordLog={};
 let remaining=6000;
 for(const {id,m} of [...entries.values()].sort((a,b)=>b.m[1]-a.m[1]||b.m[2]-a.m[2])){
  const list=kept[id]??=[];
  if(list.length>=36)continue;
  list.push(m);
  if(!--remaining)break;
 }
 return kept;
}
// Select by the current public roster on every request, including after
// hiding a listing. Never serialize the storage object or any raw evidence.
export function historyFor(log:RecordLog,id:string,now:number){
 if(!/^chain-4663-[a-f0-9]{40}$/.test(id))return [];
 return (log[id]??[]).slice(0,36).flatMap(row=>{
  if(!Array.isArray(row)||row[1]<=now-month||row[1]>now)return [];
  const m=encode(decodeMoment(id,'',row));
  return m?[m]:[];
 });
}
export type OwnerCheck={at:number;block:number;address?:string};
export type Sighting={id:string;at:number;name:string;owner?:OwnerCheck;history?:Moment[]};
