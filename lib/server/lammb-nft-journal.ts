import {auditLegacy,replayNftPaper,strategy,stablePaperJson as json,type Frame,type LegacyAudit,type Paper} from '../lammb-nft-paper';

export const legacyKey='intelligence/lammb-nft-paper-v1.json';
export const paperKey='intelligence/lammb-nft-paper-41/head.json';
const prefix='intelligence/lammb-nft-paper-41/evidence/';
const hash=/^[a-f0-9]{64}$/;
type Entry={version:1;kind:'baseline';state:Paper;audit:LegacyAudit}|
 {version:1;kind:'decision';previous:string;frame:Frame;state:Paper;decisions:ReturnType<typeof replayNftPaper>['decisions']};
export type PaperHead={state:Paper;audit:LegacyAudit;tip:string|null;lease:number;retryAt:number};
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
// Server-side read-only replay. Only entries reachable from the committed tip are part of the ledger.
export async function replayEvidence(bucket:R2Bucket,tip:string,max=100_000){
 const entries:Extract<Entry,{kind:'decision'}>[]=[];
 for(let i=0;i<max;i++){
  if(!hash.test(tip))throw new Error('invalid paper evidence link');
  const item=await bucket.get(prefix+tip+'.json');
  if(!item)throw new Error('missing paper evidence');
  const body=await item.text();
  if(await digest(body)!==tip)throw new Error('paper evidence hash mismatch');
  const record=JSON.parse(body) as Entry;
  if(record.version!==1)throw new Error('unknown paper evidence version');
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
