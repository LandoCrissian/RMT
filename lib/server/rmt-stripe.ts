import {InputError} from '../submission-validation';

export type AdStripeConfig={RMT_AD_MODE?:string;RMT_AD_STRIPE_KEY?:string;RMT_AD_STRIPE_WEBHOOK_SECRET?:string;RMT_AD_METRICS_SECRET?:string};
export const STRIPE_BASE='https://api.stripe.com/v1';
export const STRIPE_SESSION=/^cs_(?:test|live)_[a-zA-Z0-9]+$/;
export const STRIPE_INTENT=/^pi_[a-zA-Z0-9]+$/;
export const STRIPE_CHARGE=/^ch_[a-zA-Z0-9]+$/;
export const checkoutMode=(c:AdStripeConfig)=>{
  const m=c.RMT_AD_MODE;
  return (m==='test'||m==='live')&&new RegExp('^(sk|rk)_'+m+'_[A-Za-z0-9]+$').test(c.RMT_AD_STRIPE_KEY??'')&&
    /^whsec_[A-Za-z0-9_]+$/.test(c.RMT_AD_STRIPE_WEBHOOK_SECRET??'')&&
    (m==='test'||(c.RMT_AD_METRICS_SECRET??'').length>=32)?m:null;
};
export const storageOrigins=new Set(['https://rmtlaunch.fun','https://www.rmtlaunch.fun','https://rmt-hub.wise-elf-8473.chatgpt.site']);
export const unavailable=()=>new InputError('The payment provider is temporarily unavailable.',503);
export async function limitedBody(body:ReadableStream<Uint8Array>|null,max=32768){
  if(!body)throw unavailable();
  const reader=body.getReader(), bytes=new Uint8Array(max);let offset=0;
  try{
    for(;;){const c=await reader.read();if(c.done)break;
      if(offset+c.value.length>max){await reader.cancel();throw new InputError('Body too large.',413);}
      bytes.set(c.value,offset);offset+=c.value.length;}
    return bytes.slice(0,offset);
  }finally{reader.releaseLock();}
}
export const object=(x:unknown):Record<string,unknown>=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
export const isMoney=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=1_000_000;
export async function stripe(c:AdStripeConfig,path:string,form?:URLSearchParams,idempotency?:string){
  const key=c.RMT_AD_STRIPE_KEY;
  if(!key||!/^((sk|rk)_(test|live)_)[a-zA-Z0-9]+$/.test(key))throw unavailable();
  try{
    const r=await fetch(STRIPE_BASE+path,{method:form?'POST':'GET',redirect:'manual',signal:AbortSignal.timeout(9000),headers:{
      authorization:'Bearer '+key,...(form?{'content-type':'application/x-www-form-urlencoded'}:{}),
      ...(idempotency?{'idempotency-key':idempotency}:{})},body:form?.toString()});
    if(!r.ok)throw unavailable();
    return object(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await limitedBody(r.body,180_000))));
  }catch{throw unavailable();}
}
export const sessionPath=(session:string,expand=false)=>{
  if(!STRIPE_SESSION.test(session))throw new InputError('Invalid checkout session.',400);
  return '/checkout/sessions/'+session+(expand?'?expand%5B%5D=payment_intent.latest_charge.balance_transaction':'');
};
const encoder=new TextEncoder();
export async function signHmac(secret:string,message:string|Uint8Array){
  const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC',key,typeof message==='string'?encoder.encode(message):new Uint8Array(message)));
}
export async function verifyStripeEvent(request:Request,secret:string,now=Date.now()){
  const header=request.headers.get('stripe-signature')??'',pieces=header.split(',');
  const ts=pieces.filter(p=>/^t=\d{1,12}$/.test(p));const signatures=pieces.filter(p=>/^v1=[0-9a-f]{64}$/.test(p));
  if(!/^whsec_[A-Za-z0-9_]+$/.test(secret)||header.length>2048||ts.length!==1||!signatures.length||
    Math.abs(now/1000-Number(ts[0].slice(2)))>300)throw new InputError('Invalid Stripe signature.',400);
  const bytes=await limitedBody(request.body,250_000);
  const prefix=encoder.encode(ts[0].slice(2)+'.'),payload=new Uint8Array(prefix.length+bytes.length);
  payload.set(prefix);payload.set(bytes,prefix.length);
  const actual=await signHmac(secret,payload);
  const matches=signatures.some(s=>{let d=0;for(let i=0;i<actual.length;i++)d|=actual[i]^parseInt(s.slice(3+i*2,5+i*2),16);return d===0;});
  if(!matches)throw new InputError('Invalid Stripe signature.',400);
  try{return object(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));}catch{throw new InputError('Invalid Stripe event.',400);}
}
