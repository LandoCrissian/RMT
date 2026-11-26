import {type MintFinderRow,publicMintDrops,publicMintKeys,mintTermsMaxAge,isPublicMintDrop} from '../public-mint-finder';
import {mintReadAt} from './lammb-mint-wallet';
import {chainUnavailable,parseBlock,publicMintChain,tag} from './lammb-rpc';

const key='intelligence/public-mint-finder-v1.json';
type Snapshot={attempt:number;rows:MintFinderRow[]};

// The booked lease also limits cold visitors. Terms are replaced on every scan
// and never used to feed paper trading or update marketplace history.
export async function refreshPublicMintFinder(bucket:R2Bucket|undefined,now=Date.now(),observe=readPublicMintFinderOnChain){
 if(!bucket)return;
 const old=await bucket.get(key),prior=old?await old.json<Snapshot>():null;
 if(prior&&Number.isSafeInteger(prior.attempt)&&prior.attempt+60_000>now)return;
 const lease=await bucket.put(key,JSON.stringify({attempt:now,rows:prior?.rows??[]}),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}});
 if(!lease)return;
 const rows=await observe().catch(()=>[]);
 await bucket.put(key,JSON.stringify({attempt:now,rows}),{onlyIf:{etagMatches:lease.etag}});
}
export async function readPublicMintFinderOnChain(chain=publicMintChain):Promise<MintFinderRow[]>{
 const zero='0x'+'0'.repeat(40);
 return chain(async(rpc,head)=>{
  const results=await Promise.allSettled(publicMintKeys.map(slug=>mintReadAt(slug,zero,rpc,head)));
  if(results.every(r=>r.status==='rejected'))throw chainUnavailable();
  const rechecked=parseBlock(await rpc('eth_getBlockByNumber',[tag(head.number),false]));
  if(rechecked.number!==head.number||rechecked.hash!==head.hash)throw chainUnavailable();
  return results.map((r,i)=>{
   if(r.status==='rejected')return {key:publicMintKeys[i],terms:null};
   const {block,timestamp,nativePriceWei,open,close,walletCap,collectionRemaining}=r.value;
   return {key:publicMintKeys[i],terms:{block,timestamp,nativePriceWei,open,close,walletCap,collectionRemaining}};
  });
 });
}
export async function readPublicMintFinder(bucket:R2Bucket|undefined,db:D1Database|undefined,now:number){
 if(!bucket||!db)return [];
 const [object,hidden]=await Promise.all([
  bucket.get(key),
  db.prepare("SELECT project_id FROM project_controls WHERE project_id IN (SELECT value FROM json_each(?)) AND visibility<>'public'")
   .bind(JSON.stringify(publicMintKeys.map(key=>publicMintDrops[key].projectId))).all<{project_id:string}>(),
 ]);
 const snapshot=object?await object.json<Snapshot>():null;
 const excluded=new Set(hidden.results.map(v=>v.project_id));
 const byKey=new Map((snapshot?.rows??[]).slice(0,publicMintKeys.length).filter(row=>isPublicMintDrop(row.key)).map(row=>[row.key,row.terms]));
 return publicMintKeys.filter(key=>!excluded.has(publicMintDrops[key].projectId)).map(key=>{
  const terms=byKey.get(key)??null;
  return {key,terms:terms&&terms.timestamp*1000<=now+10_000&&now-terms.timestamp*1000<mintTermsMaxAge?terms:null};
 });
}
