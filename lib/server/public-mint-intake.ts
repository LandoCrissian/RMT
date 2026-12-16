import {forwardAnchor} from './forward-anchor';
import {publicMintDrops,publicMintKeys} from '../public-mint-finder';
import {isAddress,txPattern} from './lammb-rpc';
import {replayDiscovery,type Evidence} from './nft-discovery';
import {readMintRadar} from './lammb-mint-radar';

const legacyKey='intelligence/public-mint-intake-v1.json';
const key='intelligence/public-mint-intake-forward-v1/'+forwardAnchor.hash+'.json';
const hold=7*24*60*60*1000, cap=160;
type Candidate={evidence:Evidence;seenAt:number;collectionSlug:string|null};
type Intake={version:1;processedThrough:number;deploymentThrough?:number;mintThrough?:number;candidates:Candidate[]};
const newer=(a:Evidence,b:Evidence)=>a.block>b.block||a.block===b.block&&a.index>b.index;
const valid=(e:Evidence)=>['schedule','mint','deployment'].includes(e?.kind)&&isAddress(e.contract)&&txPattern.test(e.tx)&&txPattern.test(e.blockHash)
 &&Number.isSafeInteger(e.block)&&e.block>0&&Number.isSafeInteger(e.index)&&e.index>=0;
export function sortMintIntake(prior:Candidate[],evidence:Evidence[],market:Map<string,string>,now:number,processedThrough=0){
 const approved=new Set<string>(publicMintKeys.map(slug=>publicMintDrops[slug].address));
 const rows=new Map(prior.filter(x=>valid(x.evidence)&&!approved.has(x.evidence.contract)&&x.seenAt>now-hold&&x.seenAt<=now).map(x=>[x.evidence.contract,x]));
 for(const observation of evidence){
  if(!valid(observation)||approved.has(observation.contract)||observation.block<=processedThrough)continue;
  const current=rows.get(observation.contract);
  if(!current||observation.kind==='schedule'&&current.evidence.kind!=='schedule'||observation.kind==='mint'&&current.evidence.kind==='deployment'||
    observation.kind===current.evidence.kind&&newer(observation,current.evidence)){
   // A finalized schedule is evidence of a contract event, not proof of
   // identity, eligibility, safety or permission to publish.
   rows.set(observation.contract,{evidence:observation,seenAt:now,collectionSlug:market.get(observation.contract)??null});
  }
 }
 const sorted=[...rows.values()].map(x=>({...x,collectionSlug:market.get(x.evidence.contract)??null}))
  .sort((a,b)=>Number(b.evidence.kind==='schedule')-Number(a.evidence.kind==='schedule')||b.evidence.block-a.evidence.block||b.evidence.index-a.evidence.index||a.evidence.contract.localeCompare(b.evidence.contract));
 const schedules=sorted.filter(x=>x.evidence.kind==='schedule');
 const mints=sorted.filter(x=>x.evidence.kind==='mint').slice(0,40);
 const deployments=sorted.filter(x=>x.evidence.kind==='deployment').slice(0,24);
 return [...schedules.slice(0,cap-mints.length-deployments.length),...mints,...deployments];
}
export async function refreshPublicMintIntake(bucket:R2Bucket,now=Date.now()){
 const prior=await bucket.get(key);
 const state=prior?await prior.json<Intake>():null;
 const retained=state??await (await bucket.get(legacyKey))?.json<Intake>();
 const previousHeight=state?.processedThrough??forwardAnchor.block,previousMint=state?.mintThrough??forwardAnchor.block;
 const previousDeployment=state?.deploymentThrough??forwardAnchor.block;
 const [recent,deployments,mints,radar]=await Promise.all([
  readNewEvidence(bucket,'phases',previousHeight),readNewEvidence(bucket,'deployments',previousDeployment),
  readNewEvidence(bucket,'mints',previousMint),readMintRadar(bucket,now).catch(()=>null),
 ]);
 const marketplace=new Map<string,string>(),ambiguous=new Set<string>();
 for(const d of (radar?.r.frames??[]).flatMap(f=>f.drops)){
  const id=d.contract.toLowerCase();
  if(marketplace.has(id)&&marketplace.get(id)!==d.slug)ambiguous.add(id);
  if(isAddress(id)&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(d.slug))marketplace.set(id,d.slug);
 }
 for(const id of ambiguous)marketplace.delete(id);
 const processedThrough=recent.through,deploymentThrough=deployments.through;
 const candidates=sortMintIntake(retained?.version===1?retained.candidates:[],[...deployments.evidence,...recent.evidence,...mints.evidence],marketplace,now);
 if(!state||previousHeight!==processedThrough||previousDeployment!==deploymentThrough||previousMint!==mints.through||JSON.stringify(state.candidates)!==JSON.stringify(candidates)){
  const saved=await bucket.put(key,JSON.stringify({version:1,processedThrough,deploymentThrough,mintThrough:mints.through,candidates}),{onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}});
  if(!saved)throw Error('intake checkpoint changed');

 }
 return candidates;
}

async function readNewEvidence(bucket:R2Bucket,lane:'phases'|'deployments'|'mints',previous:number){
 const kind=lane==='mints'?'mint':lane==='deployments'?'deployment':'schedule';
 let page=await replayDiscovery(bucket,lane);
 const through=page.through??previous;
 const evidence=page.rows.filter(row=>row.kind===kind&&row.block>previous);
 for(let i=1;i<8 && page.next && (!previous||page.next.through>previous);i++){
  page=await replayDiscovery(bucket,lane,page.next);
  evidence.push(...page.rows.filter(row=>row.kind===kind&&row.block>previous));
 }
 if(previous && page.next && page.next.through>previous)throw Error('intake checkpoint gap in '+lane);
 return {through,evidence};
}

export async function cachedDeploymentEvidence(bucket:R2Bucket){
 const state=await (await bucket.get(key))?.json<Intake>();
 return (state?.candidates??[]).map(c=>c.evidence).filter(e=>e.kind==='deployment'&&valid(e));
}
