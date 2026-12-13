// Only the market collector consumes these keys. No plaintext goes to KV/R2 or to callers.
import type {MarketSnapshot} from '../market-intelligence';
import {boundedBody} from './bounded-market-body';

const hour=3_600_000;
const renewBefore=48*hour;
const retryFloor=6*hour;
const objectKey='intelligence/opensea-credential-v1.json';
const issuer='https://api.opensea.io/api/v2/auth/keys';
const encoder=new TextEncoder();
const keyPattern=/^[A-Za-z0-9_-]{12,256}$/;
type Cipher={expiresAt:number;nonce:string;data:string};
type State={version:1;retryAt:number;failures:number;active?:Cipher};
type Report={status:'current'|'rotated'|'deferred'|'failed';expiresAt?:number;nextAttemptAt?:number};
type Collect=(token:string)=>Promise<MarketSnapshot>;
const base64=(v:Uint8Array)=>btoa(String.fromCharCode(...v));
const bytes=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const aad=(expiresAt:number)=>encoder.encode('rmt:opensea:market:v1:'+expiresAt);
const dateOk=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const isState=(s:State)=>s&&s.version===1&&dateOk(s.retryAt)&&Number.isSafeInteger(s.failures)&&s.failures>=0&&s.failures<=4&&
  (s.active===undefined||(s.active&&dateOk(s.active.expiresAt)&&typeof s.active.nonce==='string'&&s.active.nonce.length===16&&
    typeof s.active.data==='string'&&s.active.data.length<=368));
function notBefore(response:Response,now:number) {
  const retry=response.headers.get('retry-after')?.trim()??'';
  const reset=response.headers.get('x-ratelimit-reset')?.trim()??'';
  const time=/^\d{1,10}$/.test(retry)?now+Number(retry)*1000:Date.parse(retry);
  const unix=/^\d{1,10}$/.test(reset)?Number(reset)*1000:0;
  return Math.max(now,Number.isFinite(time)?time:0,unix);
}
async function mint(now:number,request:typeof fetch){
  const response=await request(issuer,{method:'POST',headers:{accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(10_000)});
  if(response.status!==201){const retryAt=notBefore(response,now);void response.body?.cancel().catch(()=>{});return {retryAt};}
  if(!/^application\/json\b/i.test(response.headers.get('content-type')??'')){void response.body?.cancel().catch(()=>{});return {};}
  const body=JSON.parse(await boundedBody(response,8192));
  const token=body?.api_key,raw=body?.expires_at;
  const expiresAt=typeof raw==='string'&&/^\d{4}-\d{2}-\d{2}T\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|\+00:00)$/.test(raw)?Date.parse(raw):0;
  if(typeof token!=='string'||!keyPattern.test(token)||!dateOk(expiresAt)||expiresAt<now+72*hour||expiresAt>now+8*24*hour)return {};
  return {token,expiresAt};
}
async function seal(key:CryptoKey,token:string,expiresAt:number):Promise<Cipher>{
  const nonce=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce,additionalData:aad(expiresAt)},key,encoder.encode(token));
  return {nonce:base64(nonce),data:base64(new Uint8Array(data)),expiresAt};
}
async function open(key:CryptoKey,state:Cipher){
  const decoded=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(state.nonce),additionalData:aad(state.expiresAt)},key,bytes(state.data));
  const token=new TextDecoder('utf-8',{fatal:true}).decode(decoded);
  if(!keyPattern.test(token))throw Error('Invalid stored market credential');
  return token;
}
// Issuance metadata is supplied with the bootstrap by the operator. Binding it to
// the exact token prevents a secret replacement from inheriting a predecessor's expiry.
export async function bootstrapExpiry(metadata:string|undefined,token:string,now:number){
  if(!metadata||metadata.length>512)return undefined;
  try{
    const record=JSON.parse(metadata);
    if(typeof record?.expires_at!=='string'||!/^[a-f0-9]{64}$/.test(record.sha256))return undefined;
    const expiresAt=Date.parse(record.expires_at);
    if(!dateOk(expiresAt)||expiresAt<=now||expiresAt>now+8*24*hour)return undefined;
    const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(token)));
    const fingerprint=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
    return fingerprint===record.sha256?expiresAt:undefined;
  }catch{return undefined;}
}
const verifiedRead=(snapshot:MarketSnapshot)=>snapshot.covered>0&&!snapshot.failures?.['http-401']&&
  !snapshot.failures?.['http-403']&&!snapshot.failures?.['http-429'];
export async function collectWithOpenSeaRotation(bucket:R2Bucket,bootstrap:string,secret:string|undefined,now:number,collect:Collect,
  read:typeof fetch=fetch,bootstrapMetadata?:string):Promise<{snapshot:MarketSnapshot;rotation?:Report}>{
  const fallback=(rotation?:Report)=>collect(bootstrap).then(snapshot=>({snapshot,...(rotation?{rotation}:{})}));
  if(!secret)return fallback();
  if(!/^[0-9a-f]{64}$/i.test(secret))return fallback({status:'failed'});
  let key:CryptoKey,current:R2ObjectBody|null,state:State,active:string|undefined;
  try {
    const rawKey=Uint8Array.from(secret.match(/../g)!,part=>Number.parseInt(part,16));
    try{key=await crypto.subtle.importKey('raw',rawKey,{name:'AES-GCM'},false,['encrypt','decrypt']);}finally{rawKey.fill(0);}
    current=await bucket.get(objectKey);
    state=current?await current.json<State>():{version:1,retryAt:0,failures:0};
    if(!isState(state))throw Error('Invalid market credential state');
    if(state.active)active=await open(key,state.active);
  }catch{return fallback({status:'failed'});}
  const expiry=active&&state.active!.expiresAt>now?state.active!.expiresAt:undefined;
  const existing=expiry?active!:bootstrap;
  let stateEtag=current?.etag;
  const usingExisting=async(status:Report['status'],nextAttemptAt?:number)=>{
    let snapshot=await collect(existing);
    const revoked=Boolean(expiry&&snapshot.covered===0&&snapshot.failures?.['http-401']&&!snapshot.failures?.['http-429']);
    if(revoked&&existing!==bootstrap)snapshot=await collect(bootstrap);
    if(!expiry||revoked){
      const supplied=verifiedRead(snapshot)?await bootstrapExpiry(bootstrapMetadata,bootstrap,now):undefined;
      // A verified bootstrap can be adopted during backoff without another issuance.
      // A conclusive revocation drops the old credential even if its replacement fails.
      if(supplied||revoked){
        const retry=Math.max(state.retryAt,nextAttemptAt??0,revoked?now+retryFloor:0);
        const sealed=supplied?await seal(key,bootstrap,supplied):undefined;
        const saved=await bucket.put(objectKey,JSON.stringify({version:1,failures:state.failures,retryAt:retry,active:sealed}),
          {onlyIf:stateEtag?{etagMatches:stateEtag}:{etagDoesNotMatch:'*'}});
        return {snapshot,rotation:{status:saved&&verifiedRead(snapshot)?'deferred' as const:'failed' as const,
          ...(saved&&supplied?{expiresAt:supplied}:{}),...(retry?{nextAttemptAt:retry}:{})}};
      }
    }
    return {snapshot,rotation:{status,...(expiry?{expiresAt:expiry}:{}),...(nextAttemptAt?{nextAttemptAt}:{})}};
  };
  if(expiry&&expiry-now>renewBefore)return usingExisting('current');
  if(now<state.retryAt)return usingExisting('deferred',state.retryAt);

  const failures=Math.min(state.failures+1,4);
  const retryAt=now+Math.min(retryFloor*2**(failures-1),24*hour);
  const pending={...state,failures,retryAt};
  // Persist an attempt before issuing. A crash leaves a retry deadline, not a stuck lock.
  let lock;
  try{lock=await bucket.put(objectKey,JSON.stringify(pending),{onlyIf:current?{etagMatches:current.etag}:{etagDoesNotMatch:'*'}});}
  catch{return usingExisting('failed');}
  if(!lock)return usingExisting('deferred',retryAt);
  stateEtag=lock.etag;

  let proposed:MarketSnapshot|undefined,wait=retryAt;
  try {
    const candidate=await mint(now,read);
    if(candidate.retryAt)wait=Math.max(wait,candidate.retryAt);
    if(candidate.token&&candidate.expiresAt&&candidate.token!==existing){
      proposed=await collect(candidate.token);
      // A verified read proves credential health. Market completeness is validated separately on publication.
      if(verifiedRead(proposed)){
        const sealed=await seal(key,candidate.token,candidate.expiresAt);
        const confirmed=await bucket.put(objectKey,JSON.stringify({version:1,retryAt:0,failures:0,active:sealed}),
          {onlyIf:{etagMatches:lock.etag}});
        if(confirmed)return {snapshot:proposed,rotation:{status:'rotated',expiresAt:candidate.expiresAt}};
      }
    }
  }catch{/* Preserve the current credential. Provider and storage errors never leave this boundary. */}
  if(wait>retryAt){
    try{const updated=await bucket.put(objectKey,JSON.stringify({...pending,retryAt:wait}),{onlyIf:{etagMatches:lock.etag}});if(updated)stateEtag=updated.etag;}catch{/* The original retry remains recorded. */}
  }
  // A refresh that hit a read limit must not immediately switch credentials to retry it.
  if(proposed?.failures?.['http-429'])return {snapshot:proposed,rotation:{status:'failed',...(expiry?{expiresAt:expiry}:{}),nextAttemptAt:wait}};
  return usingExisting('failed',wait);
}

// A secondary, read-only consumer of the same credential. Never issues or rotates a key.
export async function readOpenSeaCredential(bucket:R2Bucket,bootstrap:string|undefined,secret:string|undefined,now:number){
 const fallback=bootstrap&&keyPattern.test(bootstrap)?bootstrap:undefined;
 if(!secret||!(/^[0-9a-f]{64}$/i.test(secret)))return fallback;
 try{
  const object=await bucket.get(objectKey),state=await object?.json<State>();
  if(!state||!isState(state)||!state.active||state.active.expiresAt<=now)return fallback;
  const raw=Uint8Array.from(secret.match(/../g)!,part=>Number.parseInt(part,16));
  try{return await open(await crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['decrypt']),state.active);}
  finally{raw.fill(0);}
 }catch{return fallback;}
}

export async function readOpenSeaRotationHealth(bucket:R2Bucket|undefined,secret:string|undefined,now:number):Promise<import('../operations').OperationsReport['renewal']>{
 if(!bucket||!/^[0-9a-f]{64}$/i.test(secret??''))return {state:'not-configured'};
 const object=await bucket.get(objectKey),value=await object?.json<State>();
 if(!value)return {state:'unverified'};
 if(!isState(value))return {state:'unavailable'};
 const expiresAt=value.active?.expiresAt;
 return {state:!expiresAt?'unverified':expiresAt<=now?'expired':expiresAt-now<=renewBefore?'due':'active',
  expiresAt,retryAt:value.retryAt||undefined,failures:value.failures};
}
