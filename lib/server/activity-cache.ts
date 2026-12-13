import {forwardAnchor} from './forward-anchor';

type Snapshot={checked:number;through:number;at:number;from:number};
type Cache<T>={attempt:number;value?:T};
// A single refresh lease across isolates. No credentials, user IDs or request
// inputs enter this cache. Only the two independent consensus readers write it.
export async function verifiedActivityCache<T extends Snapshot>(bucket:R2Bucket|undefined,kind:'nfts'|'launches',read:()=>Promise<T>,now=Date.now()){
 if(!bucket)return read();
 const key='intelligence/activity-v1/'+forwardAnchor.hash+'/'+kind+'.json';
 const current=await bucket.get(key),state=await current?.json<Cache<T>>();
 const valid=(v:T|undefined,at:number):v is T=>!!v&&[v.from,v.through,v.at,v.checked].every(Number.isSafeInteger)&&
  v.from>forwardAnchor.block&&v.through-v.from===(kind==='nfts'?4095:8191)&&v.at<=v.checked&&v.checked<=at&&
  at-v.at<3_600_000&&at-v.checked<300_000;
 if(valid(state?.value,now))return state.value;
 if(state&&state.attempt<=now&&now-state.attempt<60_000)throw Error('Backing off');
 const claim=await bucket.put(key,JSON.stringify({attempt:now}),{onlyIf:current?{etagMatches:current.etag}:{etagDoesNotMatch:'*'}});
 if(!claim)throw Error('Backing off');
 const value=await read();
 if(!valid(value,Date.now()))throw Error('Expired activity');
 const saved=await bucket.put(key,JSON.stringify({attempt:now,value}),{onlyIf:{etagMatches:claim.etag}});
 if(!saved)throw Error('Concurrent refresh');
 return value;
}
