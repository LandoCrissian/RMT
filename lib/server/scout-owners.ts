import {publicSightings} from './scout';
import {readScoutLog} from './radar-lifecycle';
import {isAddress,parseBlock,tag,vaultChain,type VaultRpc} from './lammb-rpc';
import {ROBINHOOD_RPC} from '../lammb-vault';
import type {OwnerCheck,RecordLog} from '../scout-log';

const interval=120_000, hour=3600_000;
const cacheKey='intelligence/scout-v1/address-checks.json';
const eligible=(id:string)=>/^chain-4663-[a-f0-9]{40}$/.test(id)&&isAddress('0x'+id.slice(11));
type State={next:number;checks:Record<string,OwnerCheck>;paused?:boolean};
export function ownerResult(value:unknown){
 if(typeof value!=='string'||!/^0x0{24}[0-9a-f]{40}$/i.test(value))return;
 const address='0x'+value.slice(26).toLowerCase();
 // Exclude zero, precompiles and conventional burn addresses from links.
 if(!isAddress(address)||/^0x0{36}[a-f\d]{4}$/.test(address)||/^0x0{32}deadbeef$/.test(address))return;
 return address;
}
// A contract can misrepresent owner(). This is a reported address only.
// It has no role in claims, visibility, permissions or transaction signing.
export async function readOwners(ids:string[],rpc:VaultRpc,head:ReturnType<typeof parseBlock>){
 if(!ids.length||ids.length>20||!ids.every(eligible))throw Error('invalid group');
 const pin=tag(head.number);
 const responses=await Promise.allSettled(ids.map(id=>rpc('eth_call',[
  {to:'0x'+id.slice(11),data:'0x8da5cb5b',gas:'0x186a0'},pin],true)));
 const again=parseBlock(await rpc('eth_getBlockByNumber',[pin,false]));
 if(again.hash!==head.hash||again.number!==head.number||again.timestamp!==head.timestamp||
    responses.every(r=>r.status==='rejected'))throw Error('unconfirmed readings');
 return Object.fromEntries(responses.flatMap((r,i)=>r.status==='fulfilled'?[[ids[i],
  {address:ownerResult(r.value),block:head.number,at:head.timestamp*1000}]]:[])) as State['checks'];
}
const probe=(ids:string[])=>vaultChain((rpc,head)=>readOwners(ids,rpc,head),false,
 {providerTimeout:8500,totalTimeout:15000,batch:true,providers:[ROBINHOOD_RPC,'https://robinhood.rpc.pinax.network']});
export async function readOwnerIndex(bucket:R2Bucket|undefined,visible:string[],now:number){
 const old=await bucket?.get(cacheKey);
 const prior=await old?.json<State>();
 const checks:State['checks']={};
 for(const id of visible){
  const x=prior?.checks?.[id];
  if(!x||!eligible(id)||!Number.isSafeInteger(x.at)||x.at>now||now-x.at>24*hour||
   !Number.isSafeInteger(x.block)||x.block<1)continue;
  checks[id]={at:x.at,block:x.block,address:isAddress(x.address)?ownerResult('0x'+'0'.repeat(24)+x.address.slice(2)):undefined};
 }
 return {checks,next:prior?.next??0,etag:old?.etag,paused:!!prior?.paused};
}
// At most one shared, bounded batch per interval. Neither a URL parameter
// nor a user's saved addresses can choose a target or request a refresh.
export async function refreshOwners(bucket:R2Bucket,ids:string[],log:RecordLog,now:number,
 current:Awaited<ReturnType<typeof readOwnerIndex>>,read=probe){
 if(current.next>now)return;
 const pending=ids.filter(id=>eligible(id)&&(!current.checks[id]||now-current.checks[id].at>=8*hour));
 const priority=(id:string)=>log[id]?.some(m=>m[0]==='configuration')?0:log[id]?.length?1:2;
 const ordered=pending.sort((a,b)=>(current.checks[a]?.at??0)-(current.checks[b]?.at??0)||priority(a)-priority(b));
 if(!ordered.length)return;
 const {checks,etag}=current;
 const lease=await bucket.put(cacheKey,JSON.stringify({checks,next:now+interval}),{onlyIf:etag?{etagMatches:etag}:{etagDoesNotMatch:'*'}});
 if(!lease)return;
 const chosen=ordered.slice(0,20);
 let state:State;
 try{
  const batch=await read(chosen);
  if(!Object.keys(batch).length)throw Error();
  state={checks:{...checks,...batch},next:now+interval};
 }catch{state={checks,next:now+10*60_000,paused:true}}
 await bucket.put(cacheKey,JSON.stringify(state),{onlyIf:{etagMatches:lease.etag}});
}

// The existing discovery clock and guest reads share a lease. Wake-ups
// supplement each other without running two scans of the same group.
export async function advancePublicOwners(bucket:R2Bucket,db:D1Database,now:number){
 const rows=await publicSightings(db,now);
 if(!rows.length)return;
 const ids=rows.map(r=>r.id);
 const index=await readOwnerIndex(bucket,ids,now);
 if(index.next>now)return;
 await refreshOwners(bucket,ids,await readScoutLog(bucket,now),now,index);
}
