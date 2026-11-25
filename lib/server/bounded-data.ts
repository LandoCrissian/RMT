import {InputError} from '../submission-validation';

export async function limitedBody(body:ReadableStream<Uint8Array>|null,max=32768){
  if(!body)throw new InputError('Missing response body.',503);
  const reader=body.getReader(), bytes=new Uint8Array(max);let offset=0;
  try{
    for(;;){const c=await reader.read();if(c.done)break;
      if(offset+c.value.length>max){await reader.cancel();throw new InputError('Body too large.',413);}
      bytes.set(c.value,offset);offset+=c.value.length;}
    return bytes.slice(0,offset);
  }finally{reader.releaseLock();}
}
export const object=(x:unknown):Record<string,unknown>=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
const encoder=new TextEncoder();
export async function signHmac(secret:string,message:string|Uint8Array){
  const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC',key,typeof message==='string'?encoder.encode(message):new Uint8Array(message)));
}
