import {auditLegacy,replayNftPaper,sameAsset,strategy,stablePaperJson as json,type Frame,type LegacyAudit,type Paper} from '../lammb-nft-paper';

export const legacyKey='intelligence/lammb-nft-paper-v1.json';
export const paperKey='intelligence/lammb-nft-paper-41/head.json';
const prefix='intelligence/lammb-nft-paper-41/evidence/';
const hash=/^[a-f0-9]{64}$/;
type Entry={version:1;kind:'baseline';state:Paper;audit:LegacyAudit}|
 {version:1;kind:'decision';previous:string;frame:Frame;state:Paper;decisions:ReturnType<typeof replayNftPaper>['decisions']};
export type PaperHead={state:Paper;audit:LegacyAudit;tip:string|null;lease:number;retryAt:number;firstProfit?:string};
const digest=async(body:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body))),b=>b.toString(16).padStart(2,'0')).join('');
export async function saveEvidence(bucket:R2Bucket,entry:Entry){
 const body=json(entry),id=await digest(body),key=prefix+id+'.json';
 if(!await bucket.put(key,body,{onlyIf:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}})){
  const stored=await bucket.get(key);
  if(!stored||await stored.text()!==body)throw new Error('paper evidence conflict');
 }
 return id;
}
export const baseline=(state:Paper):Entry=>({version:1,kind:'baseline',state,audit:auditLegacy(state)});
async function readEvidence(bucket:R2Bucket,id:string){
 if(!hash.test(id))throw new Error('invalid paper evidence link');
 const item=await bucket.get(prefix+id+'.json');
 if(!item)throw new Error('missing paper evidence');
 const body=await item.text();
 if(await digest(body)!==id)throw new Error('paper evidence hash mismatch');
 const record=JSON.parse(body) as Entry;
 if(record.version!==1)throw new Error('unknown paper evidence version');
 return record;
}
type Result=ReturnType<typeof replayNftPaper>;
export function firstPositiveFrame(prior:Paper,result:Result){
 return prior.realized<=0&&result.state.realized>0&&result.decisions.some(d=>d.reason==='exited'&&(d.net??0)>0);
}
export type PaperProfitReceipt={at:number;slug:string;token:string;block:number;entryCost:number;gross:number;deductions:number;exitGas:number;net:number;portfolio:number;evidence:string};
// A bounded two-object proof. The production writer pins the first crossing in the same
// conditional write as the journal tip. Display fails closed if the evidence cannot be replayed.
export async function readPaperProfitReceipt(bucket:R2Bucket,head:PaperHead):Promise<PaperProfitReceipt|null>{
 if(head.audit==='unverifiable'||!head.firstProfit)return null;
 const record=await readEvidence(bucket,head.firstProfit);
 if(record.kind!=='decision'||record.frame.at>head.state.run)return null;
 const before=await readEvidence(bucket,record.previous);
 if(before.kind==='baseline'&&before.audit!==head.audit)return null;
 const replay=replayNftPaper(before.state,record.frame,head.audit);
 if(!firstPositiveFrame(before.state,replay)||json(replay.state)!==json(record.state)||json(replay.decisions)!==json(record.decisions))return null;
 const exit=replay.decisions.find(d=>d.reason==='exited'&&(d.net??0)>0);
 const lot=before.state.inventory.find(l=>l.id===exit?.lotId);
 const offers=record.frame.quotes.filter(q=>q.id===exit?.offer&&q.mode==='exit'&&q.lotId===exit?.lotId&&sameAsset(lot?.asset,q)&&q.gross-q.deductions-q.exitGas===(exit?.net??0)+(lot?.cost??0));
 if(!exit||!lot?.asset||offers.length!==1)return null;
 const [offer]=offers;
 return {at:exit.at,slug:lot.slug,token:BigInt(lot.asset.token).toString(),block:offer.block,
  entryCost:lot.cost,gross:offer.gross,deductions:offer.deductions,exitGas:offer.exitGas,net:exit.net!,
  portfolio:replay.state.realized,evidence:head.firstProfit};
}
// Server-side read-only replay. Only entries reachable from the committed tip are part of the ledger.
export async function replayEvidence(bucket:R2Bucket,tip:string,max=100_000){
 const entries:Extract<Entry,{kind:'decision'}>[]=[];
 for(let i=0;i<max;i++){
  const record=await readEvidence(bucket,tip);
  if(record.kind==='baseline'){
   if(record.audit!==auditLegacy(record.state))throw new Error('paper baseline audit mismatch');
   let state=record.state;
   for(const e of entries.reverse()){
    if(e.frame.strategy!==strategy)throw new Error('unknown paper strategy');
    const actual=replayNftPaper(state,e.frame,record.audit);
    if(actual.state===state||json(actual.state)!==json(e.state)||json(actual.decisions)!==json(e.decisions))throw new Error('paper replay mismatch');
    state=actual.state;
   }
   return {state,audit:record.audit,frames:entries.length};
  }
  if(record.kind!=='decision')throw new Error('unknown paper evidence entry');
  entries.push(record);tip=record.previous;
 }
 throw new Error('paper replay limit');
}
