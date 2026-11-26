import {publicMintDrops,publicMintKeys} from '../public-mint-finder';
import {isAddress,txPattern} from './lammb-rpc';
import {replayDiscovery,type Evidence} from './nft-discovery';
import {readMintRadar} from './lammb-mint-radar';

const key='intelligence/public-mint-intake-v1.json';
const hold=7*24*60*60*1000, cap=160;
type Schedule=Extract<Evidence,{kind:'schedule'}>;
type Candidate={evidence:Schedule;seenAt:number;collectionSlug:string|null};
type Intake={version:1;processedThrough:number;archiveThrough?:number;candidates:Candidate[]};
const newer=(a:Schedule,b:Schedule)=>a.block>b.block||a.block===b.block&&a.index>b.index;
const valid=(e:Evidence):e is Schedule=>e?.kind==='schedule'&&isAddress(e.contract)&&txPattern.test(e.tx)&&txPattern.test(e.blockHash)
 &&Number.isSafeInteger(e.block)&&e.block>0&&Number.isSafeInteger(e.index)&&e.index>=0;
export function sortMintIntake(prior:Candidate[],evidence:Evidence[],market:Map<string,string>,now:number,processedThrough=0){
 const approved=new Set<string>(publicMintKeys.map(slug=>publicMintDrops[slug].address));
 const rows=new Map(prior.filter(x=>valid(x.evidence)&&!approved.has(x.evidence.contract)&&x.seenAt>now-hold&&x.seenAt<=now).map(x=>[x.evidence.contract,x]));
 for(const observation of evidence){
  if(!valid(observation)||approved.has(observation.contract)||observation.block<=processedThrough)continue;
  const current=rows.get(observation.contract);
  if(!current||newer(observation,current.evidence)){
   // A finalized schedule is evidence of a contract event, not proof of
   // identity, eligibility, safety or permission to publish.
   rows.set(observation.contract,{evidence:observation,seenAt:now,collectionSlug:market.get(observation.contract)??null});
  }
 }
 return [...rows.values()].map(x=>({...x,collectionSlug:market.get(x.evidence.contract)??null}))
  .sort((a,b)=>b.evidence.block-a.evidence.block||b.evidence.index-a.evidence.index||a.evidence.contract.localeCompare(b.evidence.contract)).slice(0,cap);
}
export async function refreshPublicMintIntake(bucket:R2Bucket,now=Date.now()){
 const prior=await bucket.get(key);
 const state=prior?await prior.json<Intake>():null;
 const previousHeight=state?.version===1&&Number.isSafeInteger(state.processedThrough)?state.processedThrough:0;
 const previousArchive=state?.version===1&&Number.isSafeInteger(state.archiveThrough)?state.archiveThrough!:0;
 const [recent,archive,radar]=await Promise.all([
  readNewSchedules(bucket,'phases',previousHeight),readNewSchedules(bucket,'backfill',previousArchive),readMintRadar(bucket,now).catch(()=>null),
 ]);
 const marketplace=new Map<string,string>(),ambiguous=new Set<string>();
 for(const d of (radar?.r.frames??[]).flatMap(f=>f.drops)){
  const id=d.contract.toLowerCase();
  if(marketplace.has(id)&&marketplace.get(id)!==d.slug)ambiguous.add(id);
  if(isAddress(id)&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(d.slug))marketplace.set(id,d.slug);
 }
 for(const id of ambiguous)marketplace.delete(id);
 const processedThrough=recent.through,archiveThrough=archive.through;
 const candidates=sortMintIntake(state?.version===1?state.candidates:[],[...archive.evidence,...recent.evidence],marketplace,now);
 if(!state||previousHeight!==processedThrough||previousArchive!==archiveThrough||JSON.stringify(state.candidates)!==JSON.stringify(candidates)){
  const saved=await bucket.put(key,JSON.stringify({version:1,processedThrough,archiveThrough,candidates}),{onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}});
  if(!saved)throw Error('intake checkpoint changed');

 }
 return candidates;
}

async function readNewSchedules(bucket:R2Bucket,lane:'phases'|'backfill',previous:number){
 let page=await replayDiscovery(bucket,lane);
 const through=page.through??previous;
 const evidence=page.rows.filter(row=>row.kind==='schedule'&&row.block>previous);
 for(let i=1;i<8 && page.next && (!previous||page.next.through>previous);i++){
  page=await replayDiscovery(bucket,lane,page.next);
  evidence.push(...page.rows.filter(row=>row.kind==='schedule'&&row.block>previous));
 }
 if(previous && page.next && page.next.through>previous)throw Error('intake checkpoint gap in '+lane);
 return {through,evidence};
}
