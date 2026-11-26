import {floorUsdMaxAge,validFloorUsdRate,validLastFloorUsdRate,type FloorUsdRate} from '../directory-floor-label';
import {readEthPrice} from './rmt-eth';

const key='intelligence/directory-usd-rate-v1.json';
const interval=3*60_000;
type Cache={attempt:number;rate?:FloorUsdRate};
export async function readDirectoryUsdSnapshot(bucket:R2Bucket,now:number){
 const object=await bucket.get(key),saved=await object?.json<Cache>();
 return {rate:validFloorUsdRate(saved?.rate,now)?saved!.rate!:null,lastRate:validLastFloorUsdRate(saved?.rate,now)?saved!.rate!:null,due:!saved||!Number.isSafeInteger(saved.attempt)||now-saved.attempt>=interval};
}
export async function refreshDirectoryUsd(bucket:R2Bucket,now=Date.now(),price=readEthPrice){
 const current=await bucket.get(key),prior=await current?.json<Cache>();
 const previous=validFloorUsdRate(prior?.rate,now)?prior!.rate!:null;
 if(prior&&now-prior.attempt<interval)return previous;
 const lock=await bucket.put(key,JSON.stringify({attempt:now,rate:validLastFloorUsdRate(prior?.rate,now)?prior?.rate:undefined}),{onlyIf:current?{etagMatches:current.etag}:{etagDoesNotMatch:'*'}});
 if(!lock)return previous;
 try{
  const quote=await price();
  const rate={centsPerEth:Number(quote.cents),observedAt:now,expiresAt:now+floorUsdMaxAge};
  if(!validFloorUsdRate(rate,now))return previous;
  return await bucket.put(key,JSON.stringify({attempt:now,rate}),{onlyIf:{etagMatches:lock.etag}})?rate:previous;
 }catch{return previous;}
}
