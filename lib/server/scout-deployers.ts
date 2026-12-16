import {vaultChain,tag,isAddress,parseBlock,quantity,txPattern} from './lammb-rpc';
import {ROBINHOOD_RPC} from '../lammb-vault';
import {replayDiscovery,type Evidence} from './nft-discovery';
import {cachedDeploymentEvidence} from './public-mint-intake';
import {publicSightings} from './scout';
const key='intelligence/scout-v2/deployers.json';
type Creation=Extract<Evidence,{kind:'deployment'}>;
export type Deployer={contract:string;sender:string;tx:string;block:number;source:Creation['source'];at:number};
type State={next:number;rows:Record<string,Deployer>};
export function receiptDeployer(e:Creation,r:any,at:number):Deployer|undefined{
 if(!r||!['direct-receipt','factory-create','factory-create2'].includes(e.source)||!Number.isSafeInteger(e.block)||e.block<1||!isAddress(e.contract)||!txPattern.test(e.tx)||r.transactionHash!==e.tx||r.blockHash!==e.blockHash||
   r.status!=='0x1'||!isAddress(r.from)||Number(quantity(r.blockNumber))!==e.block)return;
 if(e.source==='direct-receipt'&&(r.to!==null||r.contractAddress?.toLowerCase()!==e.contract))return;
 return {contract:e.contract,sender:r.from.toLowerCase(),tx:e.tx,block:e.block,source:e.source,at};
}
async function probe(entries:Creation[],now:number){
 return vaultChain(async(rpc,head)=>{
  const results=await Promise.allSettled(entries.map(async e=>{
   const r=await rpc('eth_getTransactionReceipt',[e.tx]);
   return receiptDeployer(e,r,now);
  }));
  if(parseBlock(await rpc('eth_getBlockByNumber',[tag(head.number),false])).hash!==head.hash)throw Error('head changed');
  return results.flatMap(r=>r.status==='fulfilled'&&r.value?[r.value]:[]);
 },false,{providerTimeout:8500,totalTimeout:15000,batch:true,providers:[ROBINHOOD_RPC,'https://robinhood.rpc.pinax.network']});
}
export async function advanceDeployers(bucket:R2Bucket,db:D1Database,now:number,read=probe){
 const old=await bucket.get(key),state=await old?.json<State>()??{next:0,rows:{}};
 if(state.next>now)return;
 const visible=new Set((await publicSightings(db,now)).map(r=>'0x'+r.id.slice(11)));
 const events:Evidence[]=await cachedDeploymentEvidence(bucket).catch(()=>[]);
 let page=await replayDiscovery(bucket,'deployments');
 for(let i=0;i<3;i++){events.push(...page.rows);if(!page.next)break;page=await replayDiscovery(bucket,'deployments',page.next);}
 const rows=Object.fromEntries(Object.entries(state.rows).filter(([c])=>visible.has(c)));
 const todo=[...new Map(events.filter(e=>e.kind==='deployment').map(e=>[e.contract,e])).values()].filter((e):e is Creation=>e.kind==='deployment'&&visible.has(e.contract)&&!rows[e.contract]).slice(0,6);
 const lease=await bucket.put(key,JSON.stringify({rows,next:now+10*60000}),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}});
 if(!lease||!todo.length)return;
 try{for(const r of await read(todo,now))rows[r.contract]=r;}catch{/* leave unverified */}
 await bucket.put(key,JSON.stringify({rows,next:now+10*60000}),{onlyIf:{etagMatches:lease.etag}});
}
export async function publicDeployers(bucket:R2Bucket|undefined,ids:string[]){
 const state=await (await bucket?.get(key))?.json<State>();
 return Object.fromEntries(ids.flatMap(id=>{const c='0x'+id.slice(11),r=state?.rows[c];return r?[[c,r]]:[]}));
}
