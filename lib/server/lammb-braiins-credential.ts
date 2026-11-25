import {InputError} from '@/lib/submission-validation';
import {miningStatus,readBraiinsProfile,validBraiinsAccount,validBraiinsToken,type BraiinsConfig} from './lammb-mining';

export type BraiinsCredentialConfig=BraiinsConfig&{RMT_LAMMB_BRAIINS_CREDENTIAL_KEY?:string};
type RecordRow={revision:string;nonce:string;ciphertext:string;verified_at:number};
type Metadata={state:'ready'|'managed'|'environment'|'unavailable';poolAccount:string|null;revision:string|null;verifiedAt:number|null};
const encode=new TextEncoder();
const toBase64=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes));
const fromBase64=(text:string)=>Uint8Array.from(atob(text),char=>char.charCodeAt(0));
const additionalData=(account:string,revision:string,verifiedAt:number)=>encode.encode(JSON.stringify(['rmt/lammb/braiins-pool/v1',account,revision,verifiedAt]));
const missingStorage=()=>new InputError('Encrypted credential storage is unavailable. No token was saved.',503);
const conflict=()=>new InputError('The credential changed. Reload its status before trying again.',409,'credential_changed');

async function credentialKey(config:BraiinsCredentialConfig){
  const encoded=config.RMT_LAMMB_BRAIINS_CREDENTIAL_KEY;
  if(!encoded||!(/^[A-Za-z0-9+/]{43}=$/.test(encoded)))throw missingStorage();
  const bytes=fromBase64(encoded);
  try{return await crypto.subtle.importKey('raw',bytes,{name:'AES-GCM'},false,['encrypt','decrypt']);}
  finally{bytes.fill(0);}
}
async function current(db:D1Database):Promise<RecordRow|null>{
  return db.prepare('SELECT revision,nonce,ciphertext,verified_at FROM lammb_braiins_credential WHERE id=1').first<RecordRow>();
}
async function open(row:RecordRow,key:CryptoKey,account:string):Promise<string>{
  const nonce=fromBase64(row.nonce),ciphertext=fromBase64(row.ciphertext);
  if(nonce.length!==12||ciphertext.length<26||ciphertext.length>528)throw missingStorage();
  const plaintext=new Uint8Array(await crypto.subtle.decrypt({
    name:'AES-GCM',iv:nonce,additionalData:additionalData(account,row.revision,row.verified_at),tagLength:128,
  },key,ciphertext));
  try{
    const token=new TextDecoder('utf-8',{fatal:true}).decode(plaintext);
    if(!validBraiinsToken(token))throw missingStorage();
    return token;
  }finally{plaintext.fill(0);}
}

export async function braiinsCredentialMetadata(db:D1Database,config:BraiinsCredentialConfig):Promise<Metadata>{
  const poolAccount=config.RMT_LAMMB_BRAIINS_ACCOUNT?.trim();
  if(!validBraiinsAccount(poolAccount))return {state:'unavailable',poolAccount:null,revision:null,verifiedAt:null};
  try{
    const key=await credentialKey(config),row=await current(db);
    if(row)await open(row,key,poolAccount);
    return {state:row?'managed':config.RMT_LAMMB_BRAIINS_READ_TOKEN?'environment':'ready',
      poolAccount,revision:row?.revision??null,verifiedAt:row?.verified_at??null};
  }catch{return {state:'unavailable',poolAccount,revision:null,verifiedAt:null};}
}

export async function rotateBraiinsCredential(
  db:D1Database,config:BraiinsCredentialConfig,body:unknown,limit:()=>Promise<void>,
):Promise<Metadata>{
  const poolAccount=config.RMT_LAMMB_BRAIINS_ACCOUNT?.trim();
  if(!validBraiinsAccount(poolAccount))throw missingStorage();
  let key:CryptoKey,row:RecordRow|null;
  try{
    key=await credentialKey(config);
    row=await current(db);
    if(row)await open(row,key,poolAccount);
  }catch{throw missingStorage();}
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==2||
    !Object.hasOwn(body,'token')||!Object.hasOwn(body,'revision'))throw new InputError('Enter a Braiins API token.');
  const input=body as {token:unknown;revision:unknown};
  const token=typeof input.token==='string'?input.token.trim():'';
  if(!validBraiinsToken(token))throw new InputError('Enter a valid Braiins web API token.');
  if(input.revision!==(row?.revision??null))throw conflict();

  await limit();
  const check=await readBraiinsProfile(poolAccount,token);
  if(check.status!=='reported')throw new InputError('Braiins could not verify this token for the configured pool account. Check the account and web API access, then try again.',422);
  const revision=crypto.randomUUID(),verifiedAt=check.checkedAt,nonce=crypto.getRandomValues(new Uint8Array(12));
  const plaintext=encode.encode(token);
  let ciphertext:ArrayBuffer;
  try{
    ciphertext=await crypto.subtle.encrypt({
      name:'AES-GCM',iv:nonce,additionalData:additionalData(poolAccount,revision,verifiedAt),tagLength:128,
    },key,plaintext);
  }catch{throw missingStorage();}finally{plaintext.fill(0);}
  const values=[revision,toBase64(nonce),toBase64(new Uint8Array(ciphertext)),verifiedAt] as const;
  // Compare-and-swap on the primary database. A failed candidate or stale tab cannot replace the current token.
  const write=row
    ?await db.prepare('UPDATE lammb_braiins_credential SET revision=?,nonce=?,ciphertext=?,verified_at=? WHERE id=1 AND revision=?')
      .bind(...values,row.revision).run()
    :await db.prepare('INSERT INTO lammb_braiins_credential (id,revision,nonce,ciphertext,verified_at) VALUES (1,?,?,?,?) ON CONFLICT(id) DO NOTHING')
      .bind(...values).run();
  if(write.meta.changes!==1)throw conflict();
  return {state:'managed',poolAccount,revision,verifiedAt};
}

export async function configuredMiningStatus(db:D1Database,config:BraiinsCredentialConfig){
  try{
    const row=await current(db);
    if(!row)return await miningStatus(config);
    const account=config.RMT_LAMMB_BRAIINS_ACCOUNT?.trim();
    if(!validBraiinsAccount(account))return {status:'unavailable'} as const;
    const token=await open(row,await credentialKey(config),account);
    return await miningStatus({...config,RMT_LAMMB_BRAIINS_READ_TOKEN:token});
  }catch{
    // Never silently resurrect an older environment token after a managed token has been set.
    return {status:'unavailable'} as const;
  }
}
