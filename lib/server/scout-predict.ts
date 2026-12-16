import {advance,empty,score,movement,type Store} from '../scout-predict';
import {scoutSource} from './scout';
import type {SourceReport} from '../scout-feed';
const key='intelligence/scout-v2/forecasts.json';
export async function runForecasts(bucket:R2Bucket,now:number,report?:SourceReport){
 const old=await bucket.get(key),state=await old?.json<Store>()??empty();
 if(state.next>now)return;
 const source=report??await scoutSource(bucket,'crius',now);
 const updated=advance(state,source,Math.max(now,Date.now()));
 await bucket.put(key,JSON.stringify(updated),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}});
}
export async function forecastReport(bucket:R2Bucket|undefined,report:SourceReport,now:number){
 const state=await (await bucket?.get(key))?.json<Store>()??empty();
 return {checked:state.checked,score:score(state.forecasts),forecasts:state.forecasts.slice(0,100),total:state.forecasts.length,
  movement:movement(report,now)};
}
