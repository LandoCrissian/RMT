import {InputError} from '@/lib/submission-validation';

const operations=new Set(['sales','chain-shadow','nft-radar-enrichment','nft-discovery-shadow','directory-floors','directory-offers','index-recovery']);
const encoder=new TextEncoder();

export async function admitForwardClock(request:Request,bucket:R2Bucket|undefined,secret:string|undefined,now:number){
  const op=request.headers.get('x-rmt-market-operation')??'';
  const slotText=request.headers.get('x-rmt-clock-slot')??'';
  const signature=request.headers.get('x-rmt-clock-signature')??'';
  const slot=Number(slotText);
  const interval=op==='index-recovery'?60:op==='nft-discovery-shadow'?300:900;
  if(op==='index-recovery'&&(slot%300===120||now-slot*1000>55000))throw new InputError('Invalid recovery slot.',401);
  if(!secret||!/^[a-f0-9]{64}$/.test(secret)||!operations.has(op)||!/^\d{10}$/.test(slotText)||
    slot%interval!==0||slot*1000>now+5000||now-slot*1000>(interval+60)*1000||!/^[a-f0-9]{64}$/.test(signature)){
    throw new InputError('Invalid collector clock.',401);
  }
  const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const bytes=Uint8Array.from(signature.match(/../g)!,x=>parseInt(x,16));
  const message=encoder.encode(['rmt-forward-clock-v1',slotText,op].join('\n'));
  if(!await crypto.subtle.verify('HMAC',key,bytes,message))throw new InputError('Invalid collector signature.',401);
  if(!bucket)throw new InputError('Collector storage unavailable.',503);
  const name='intelligence/forward-clock-v1/'+op+'.json';
  for(let attempt=0;attempt<2;attempt++){
    const old=await bucket.get(name);
    if(old){
      const receipt=await old.json<{slot:number}>();
      if(!Number.isSafeInteger(receipt.slot))throw new InputError('Collector clock state unavailable.',503);
      if(receipt.slot>=slot)return {admitted:false,slot:slotText};
    }
    const written=await bucket.put(name,JSON.stringify({slot}),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}});
    if(written)return {admitted:true,slot:slotText};
  }
  throw new InputError('Concurrent collector clock update.',503);
}
