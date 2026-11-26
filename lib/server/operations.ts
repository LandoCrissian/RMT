import {operationsKinds,type Observation,type OperationHistory,type OperationKind,type OperationsReport} from '../operations';
import {readMarketHealth} from './market-intelligence';
import {readDirectoryFloorSnapshot} from './directory-floors';
import {directoryFloorRequestBudget} from '../directory-floor-markets';
import {readDirectoryUsdSnapshot} from './directory-usd';
import {readChainHealth} from './chain-market';
import {readOpenSeaRotationHealth} from './opensea-rotation';
import {openSeaCooldown} from './opensea-cooldown';
import {boundedBody} from './bounded-market-body';

const day=86_400_000;
const key=(kind:OperationKind)=>'intelligence/operations-v1/'+kind+'.json';
const blank=():OperationHistory=>({samples:[],incidents:[]});
async function read(bucket:R2Bucket,kind:OperationKind){
 const object=await bucket.get(key(kind));
 return {object,history:object?await object.json<OperationHistory>():blank()};
}
export function operationSample(kind:OperationKind,result:unknown,at:number,run?:string):Observation|null {
 if(!result||typeof result!=='object')return null;
 const r=result as Record<string,unknown>,fail=r.failures as Record<string,unknown>|undefined;
 if(r.status==='recent'||r.status==='cooldown'||r.status==='unverified')return null;
 const limited=r.status==='limited'||Boolean(fail?.['http-429']||fail?.['rate-limit-hold']);
 const state=limited?'limited':r.status==='observed'&&(kind==='chain'||r.covered===r.tracked)?'ok':'error';
 const out:Observation={at,state,...(/^[0-9]{1,24}$/.test(run??'')?{run}:{})};
 for(const k of ['covered','tracked','eligible','requests','through','finalized','lagBlocks'] as const){
  const v=r[k];if(typeof v==='number'&&Number.isSafeInteger(v)&&v>=0)out[k]=v;
 }
 out.budget=kind==='sales'?96:kind==='floors'?directoryFloorRequestBudget:42;
 return out;
}
export function nextOperationHistory(history:OperationHistory,sample:Observation):OperationHistory{
 const latest=history.samples.at(-1);
 if(latest&&latest.at>=sample.at)return history;
 const cutoff=sample.at-30*day;
 const samples=[...history.samples.filter(s=>s.at>=cutoff),sample].slice(-96);
 const incidents=history.incidents.filter(i=>i.resolvedAt===null||i.resolvedAt>=cutoff).map(i=>({...i}));
 const current=incidents.at(-1);
 if(sample.state==='ok'){
  if(current?.resolvedAt===null){current.resolvedAt=sample.at;current.lastAt=sample.at;}
 }else if(sample.state!=='unknown'){
  if(current?.resolvedAt===null){current.lastAt=sample.at;current.state=sample.state;current.count++;}
  else incidents.push({openedAt:sample.at,lastAt:sample.at,resolvedAt:null,state:sample.state,count:1});
 }
 return {samples,incidents:incidents.slice(-32)};
}
export async function recordOperation(bucket:R2Bucket|undefined,kind:OperationKind,sample:Observation|null){
 if(!bucket||!sample)return;
 for(let n=0;n<3;n++){
  const {object,history}=await read(bucket,kind);
  const next=nextOperationHistory(history,sample);
  if(next===history)return;
  if(await bucket.put(key(kind),JSON.stringify(next),{onlyIf:object?{etagMatches:object.etag}:{etagDoesNotMatch:'*'}}))return;
 }
}
const probes={domain:'https://rmtlaunch.fun/api/site-settings',www:'https://www.rmtlaunch.fun/api/site-settings'} as const;
export async function observeOperationsDomains(bucket:R2Bucket|undefined,now=Date.now(),fetcher:typeof fetch=fetch){
 if(!bucket)return;
 await Promise.all((['domain','www'] as const).map(async kind=>{
  const last=await read(bucket,kind);
  if(now-(last.history.samples.at(-1)?.at??0)<55*60_000)return;
  // Existing authenticated workflow only, with an isolated lease per hostname.
  const lease=key(kind)+'.lease', prior=await bucket.get(lease);
  const data=await prior?.json<{at:number}>();
  if(data&&now-data.at<55*60_000)return;
  if(!await bucket.put(lease,JSON.stringify({at:now}),{onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}}))return;
  const start=Date.now();
  let sample:Observation={at:now,state:'error'};
  try{
   let response=await fetcher(probes[kind],{redirect:'manual',signal:AbortSignal.timeout(4000)});
   if(kind==='www'&&[301,302,307,308].includes(response.status)&&response.headers.get('location')===probes.domain){
    void response.body?.cancel().catch(()=>{});
    response=await fetcher(probes.domain,{redirect:'manual',signal:AbortSignal.timeout(4000)});
   }
   const http=response.status;
   sample={at:now,http,state:http===403?'unknown':'error'};
   if(http===200&&response.headers.get('content-type')?.includes('application/json')){
    const payload=JSON.parse(await boundedBody(response,32768));
    if(typeof payload?.settings?.maintenance?.enabled==='boolean')sample.state='ok';
   }else void response.body?.cancel().catch(()=>{});
  }catch{/* Transport or an invalid response from this probe is recorded, not inferred globally. */}
  sample.ms=Math.max(0,Date.now()-start);
  await recordOperation(bucket,kind,sample);
 }));
}
export async function operationsReport(env:{BUCKET?:R2Bucket;RMT_OPENSEA_ROTATION_KEY?:string},at=Date.now()):Promise<OperationsReport>{
 const b=env.BUCKET;
 const feeds=Object.fromEntries(await Promise.all(operationsKinds.map(async k=>[k,b?await read(b,k).then(r=>r.history).catch(()=>null):null]))) as OperationsReport['feeds'];
 const [market,f,rate,renewal,chain,cooldownUntil]=await Promise.all([
  readMarketHealth(b,at).catch(()=>null),
  b?readDirectoryFloorSnapshot(b,at).catch(()=>null):null,
  b?readDirectoryUsdSnapshot(b,at).catch(()=>null):null,
  readOpenSeaRotationHealth(b,env.RMT_OPENSEA_ROTATION_KEY,at).catch(()=>({state:'unavailable'} as const)),
  readChainHealth(b).catch(()=>null),
  b?openSeaCooldown(b,at).catch(()=>null):null,
 ]);
 return {at,storage:!!b,feeds,market,
  floors:f?{active:Object.keys(f.quotes).length,lastKnown:Object.keys(f.lastKnown).length,newestAt:Math.max(0,...Object.values(f.quotes).map(q=>q.observedAt))||null,backstopDue:f.backstopDue}:null,
  usd:rate?{at:rate.lastRate?.observedAt??null,expiresAt:rate.lastRate?.expiresAt??null,current:!!rate.rate}:null,renewal,chain,cooldownUntil};
}
