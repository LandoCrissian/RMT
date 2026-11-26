const key='intelligence/opensea-read-cooldown-v1.json';
const minimum=30*60_000,maximum=24*60*60_000;
export function openSeaRetryAfter(headers:Headers,now:number){
 const retry=headers.get('retry-after')?.trim()??'';
 const reset=headers.get('x-ratelimit-reset')?.trim()??'';
 const at=/^\d{1,10}$/.test(retry)?now+Number(retry)*1000:Date.parse(retry);
 const unix=/^\d{1,10}$/.test(reset)?Number(reset)*1000:0;
 return Math.min(now+maximum,Math.max(now+minimum,Number.isFinite(at)?at:0,unix));
}
export async function openSeaCooldown(bucket:R2Bucket,now:number){
 const row=await bucket.get(key),state=await row?.json<{until:number}>();
 return Number.isSafeInteger(state?.until)&&state!.until>now?state!.until:null;
}
export async function holdOpenSea(bucket:R2Bucket,until:number){
 for(let attempt=0;attempt<3;attempt++){
  const row=await bucket.get(key),old=await row?.json<{until:number}>();
  if(Number.isSafeInteger(old?.until)&&old!.until>=until)return;
  if(await bucket.put(key,JSON.stringify({until}),{onlyIf:row?{etagMatches:row.etag}:{etagDoesNotMatch:'*'}}))return;
 }
}
