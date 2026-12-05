import {chainProviders,type ChainProvider} from './chain-market';
import {isAddress,parseBlock,quantity,safeNumber,tag,txPattern} from './lammb-rpc';

export const SEADROP='0x00005ea00ac477b1030ce78506496e8c2de24bf5';
export const topics={
 erc721:'0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
 single:'0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62',
 batch:'0x4a39dc06d4c0dbc64b70af90fd698a233a518aa5d07e595d983b8c0526c8f7fb',
 consecutive:'0xdeaa91b6123d068f5821d0fb0678463d1a8a6079fe8af5de3ce5e896dcf9133d',
 publicDrop:'0x3e30d8e1f739ea4795c481b21c23f905e938b80339305f3508e43c558e5dead3',
} as const;
const zero='0x'+'0'.repeat(64), chain='0x1237', chainId=4663;
const knownNoise=new Set(['0x58daec3116aae6d93017baaea7749052e8a04fa7']);
const pos=(v:unknown)=>safeNumber(quantity(v));
const hash=(v:unknown)=>typeof v==='string'&&txPattern.test(v)?v.toLowerCase():null;
const addr=(v:string)=>/^0x0{24}[a-f0-9]{40}$/.test(v)&&v!==zero?'0x'+v.slice(26):null;
const word=(v:string)=>BigInt('0x'+v);
type Filter='phases'|'mints';
type Lane=Filter|'backfill';
type Point={number:number;hash:string};
type Log={id:string;block:number;blockHash:string;tx:string;index:number;contract:string};
type Schedule={priceWei:string;starts:number;ends:number;walletCap:number;feeBps:number;restrictedFeeRecipient:boolean};
export type Evidence=Log & ({kind:'schedule';schedule:Schedule|null}|{kind:'mint';standard:'erc721'|'erc1155'|'erc2309';units:string;tokens:[string,string][]});
const byPosition=(a:Log,b:Log)=>a.block-b.block||a.index-b.index||a.id.localeCompare(b.id);
function parseBatch(words:string[]):[string,string][]|null {
 if(words.length<6||word(words[0])!==BigInt(64))return null;
 const n=word(words[2]);
 if(n<BigInt(1)||n>BigInt(256)||word(words[1])!==BigInt(96)+BigInt(32)*n||words.length!==4+2*Number(n)||word(words[3+Number(n)])!==n)return null;
 return words.slice(3,3+Number(n)).flatMap((id,i)=>{
  const amount=word(words[4+Number(n)+i]);
  return amount?[[word(id).toString(),amount.toString()]]:[];
 });
}
function decode(raw:unknown,shape:'phases'|'erc721'|'other',from:number,through:number):Evidence|null {
 if(!raw||typeof raw!=='object')throw Error('invalid log');
 const l=raw as Record<string,unknown>, tx=hash(l.transactionHash),blockHash=hash(l.blockHash),
  index=pos(l.logIndex),block=pos(l.blockNumber);
 if(!tx||!blockHash||block<from||block>through||l.removed!==false&&l.removed!==undefined||!isAddress(l.address)||
   !Array.isArray(l.topics)||l.topics.length>4||!l.topics.every(v=>hash(v))||
   typeof l.data!=='string'||!/^0x(?:[\da-f]{2})*$/i.test(l.data))throw Error('invalid log');
 const t=l.topics.map(v=>v.toLowerCase()) as string[];
 // Wrong ABI shapes can be emitted by any contract. Quarantine by omitting those
 // individual events, rather than letting a lookalike stop an entire mint scan.
 if((l.data.length-2)%64!==0||l.data.length>2+516*64){
  if(shape==='phases')throw Error('invalid schedule data');
  return null;
 }
 const w=l.data.slice(2).toLowerCase().match(/.{64}/g)??[];
 const contract=l.address.toLowerCase(), base={id:[blockHash,tx,index].join(':'),tx,blockHash,block,index,contract};
 if(shape==='phases'){
  const collection=t[1]&&addr(t[1]);
  if(contract!==SEADROP||t[0]!==topics.publicDrop||t.length!==2||!collection||w.length!==6)throw Error('invalid schedule log');
  const [price,start,end,cap,fee,restricted]=w.map(word);
  if(price>=BigInt(2)**BigInt(80)||start>=BigInt(2)**BigInt(48)||end>=BigInt(2)**BigInt(48)||cap>BigInt(65535)||fee>BigInt(10000)||restricted>BigInt(1))throw Error('invalid schedule words');
  return { ...base, contract:collection, kind:'schedule',schedule:end>start&&cap>BigInt(0)?{
    priceWei:price.toString(),starts:Number(start),ends:Number(end),walletCap:Number(cap),feeBps:Number(fee),restrictedFeeRecipient:restricted===BigInt(1),
   }:null};
 }
 if(shape==='erc721'){
  if(t[0]!==topics.erc721||t[1]!==zero)throw Error('unexpected signature');
  // ERC-20 emits the same signature, but its value is not indexed.
  if(t.length!==4||w.length||!addr(t[2])||knownNoise.has(contract))return null;
  return {...base,kind:'mint',standard:'erc721',units:'1',tokens:[[BigInt(t[3]).toString(),'1']]};
 }
 if(t[2]!==zero||![topics.single,topics.batch,topics.consecutive].some(sig=>sig===t[0]))throw Error('unexpected signature');
 if(t.length!==4||!addr(t[3])||knownNoise.has(contract))return null;
 if(t[0]===topics.consecutive){
  if(w.length!==1||word(w[0])<BigInt(t[1]))return null;
  return {...base,kind:'mint',standard:'erc2309',units:(word(w[0])-BigInt(t[1])+BigInt(1)).toString(),tokens:[[BigInt(t[1]).toString(),word(w[0]).toString()]]};
 }
 const tokens:[string,string][]|null=t[0]===topics.single?
   w.length===2&&word(w[1])>BigInt(0)?[[word(w[0]).toString(),word(w[1]).toString()]]:null:parseBatch(w);
 if(!tokens?.length)return null;
 return {...base,kind:'mint',standard:'erc1155',units:tokens.reduce((sum,item)=>sum+BigInt(item[1]),BigInt(0)).toString(),tokens};
}
const filters={
 phases:{address:SEADROP,topics:[topics.publicDrop]},
 erc721:{topics:[topics.erc721,zero,null,null]},
 other:{topics:[[topics.single,topics.batch,topics.consecutive],null,zero,null]},
};
export async function scanDiscovery(provider:ChainProvider,filter:Filter|'all',from:number,through:number) {
 const keys=filter==='all'?['phases','erc721','other'] as const:filter==='mints'?['erc721','other'] as const:['phases'] as const;
 const batches=await Promise.all(keys.map(async key=>{
  const result=await provider.rpc('eth_getLogs',[{...filters[key],fromBlock:tag(from),toBlock:tag(through)}]);
  if(!Array.isArray(result)||result.length>=1000)throw Error('uncertain log coverage');
  return result.flatMap(raw=>{const row=decode(raw,key,from,through);return row?[row]:[];});
 }));
 const logs=new Map<string,Evidence>(), seenBlocks=new Map<number,string>();
 for(const row of batches.flat()){
  const prior=logs.get(row.block+':'+row.index), h=seenBlocks.get(row.block);
  if(h&&h!==row.blockHash||prior&&JSON.stringify(prior)!==JSON.stringify(row))throw Error('conflicting evidence');
  logs.set(row.block+':'+row.index,row);
  seenBlocks.set(row.block,row.blockHash);
 }
 return [...logs.values()].sort(byPosition);
}
// Only a single finalized mint block may use the block-receipts fallback.
 // Verify transaction coverage and the canonical log sequence before decoding.
export async function scanMintReceiptsBlock(p:ChainProvider,n:number){
 const header=await p.rpc('eth_getBlockByNumber',[tag(n),false]) as Record<string,unknown>;
 const block=parseBlock(header),txs=header.transactions;
 if(block.number!==n||!Array.isArray(txs)||txs.length>256||!txs.every(tx=>hash(tx)))throw Error('uncertain receipt header');
 const txHashes=txs.map(tx=>hash(tx)!);
 if(new Set(txHashes).size!==txHashes.length)throw Error('duplicate block transaction');
 const receipts=await p.rpc('eth_getBlockReceipts',[tag(n)]);
 if(!Array.isArray(receipts)||receipts.length!==txs.length)throw Error('incomplete block receipts');
 const rows:Evidence[]=[];
 let nextLog=0;
 for(const [index,r] of receipts.entries()){
  if(!r||typeof r!=='object'||hash(r.blockHash)!==block.hash||pos(r.blockNumber)!==n||
     hash(r.transactionHash)!==txHashes[index]||pos(r.transactionIndex)!==index||!Array.isArray(r.logs))throw Error('wrong block receipt');
  for(const l of r.logs){
   if(!l||typeof l!=='object'||hash(l.blockHash)!==block.hash||pos(l.blockNumber)!==n||
      hash(l.transactionHash)!==txHashes[index]||pos(l.logIndex)!==nextLog++||
      nextLog>12000||!Array.isArray(l.topics)||l.removed===true)throw Error('uncertain receipt logs');
   const signature=hash(l.topics[0]);
   const shape=signature===topics.erc721&&hash(l.topics[1])===zero?'erc721':
     (signature===topics.single||signature===topics.batch||signature===topics.consecutive)&&hash(l.topics[2])===zero?'other':null;
   if(shape){const row=decode(l,shape,n,n);if(row)rows.push(row);}
  }
 }
 return rows;
}
export function discoveryCandidates(rows:Evidence[]) {
 const candidates=new Map<string,{key:string;contract:string;firstMint?:Evidence&{kind:'mint'};schedule?:Evidence&{kind:'schedule'};status:'unverified'}>();
 for(const row of [...rows].sort(byPosition)){
  const key=chainId+':'+row.contract;
  const entry=candidates.get(key)??{key,contract:row.contract,status:'unverified' as const};
  if(row.kind==='mint')entry.firstMint??=row;
  else entry.schedule=row;
  candidates.set(key,entry);
 }
 return [...candidates.values()];
}

const prefix='intelligence/nft-discovery-shadow-v1/';
const historicalBlocks=65_536, initialLiveBlocks=768, maxSegmentBytes=2_000_000;
// A single fully verified mint block can produce more retained evidence than a
// normal scan page. Keep the exception below the RPC body budget and never
// extend it to arbitrary log ranges or multi-block joins.
const maxReceiptSegmentBytes=2_500_000;
type Cursor={anchor:number;floor:number;point:Point;segment:string|null;span?:number};
type State={version:1;floor:number;split:number;lanes:Record<Lane,Cursor>};
type Segment={version:1;lane:Lane;from:number;to:Point;prior:string|null;rows:Evidence[];receiptBlocks?:number};
type Store={
 get(key:string):Promise<{etag:string;text():Promise<string>}|null>;
 put(key:string,value:string,options:{onlyIf:{etagMatches?:string;etagDoesNotMatch?:string}}):Promise<unknown>;
};
const lanes=['phases','mints','backfill'] as const;
class Divergence extends Error{}
async function blockAt(p:ChainProvider,n:number){
 const block=parseBlock(await p.rpc('eth_getBlockByNumber',[tag(n),false]));
 if(block.number!==n)throw Error('wrong block');
 return block;
}
async function head(p:ChainProvider){
 const [id,tip]=await Promise.all([p.rpc('eth_chainId',[]),p.rpc('eth_getBlockByNumber',['finalized',false])]);
 if(id!==chain)throw Error('wrong chain');
 return parseBlock(tip);
}
async function initialState(providers:ChainProvider[],now:number,historicalFloor:number|null):Promise<State|null>{
 for(const p of providers){
  try{
   const tip=await head(p);
   if(tip.number<initialLiveBlocks+2||tip.timestamp>now/1000+60||tip.timestamp<now/1000-1800)continue;
   const split=tip.number-initialLiveBlocks+1, floor=historicalFloor??Math.max(1,split-historicalBlocks);
   if(floor<1||floor>=split||split-floor>1_000_000)continue;
   const [live,past]=await Promise.all([blockAt(p,split-1),blockAt(p,floor-1)]);
   return {version:1,floor,split,lanes:{
    phases:{anchor:live.number,floor:split,point:live,segment:null},
    mints:{anchor:live.number,floor:split,point:live,segment:null},
    backfill:{anchor:past.number,floor,point:past,segment:null},
   }};
  }catch{/* try the next provider without writing state */}
 }
 return null;
}
function readState(text:string):State {
 const s=JSON.parse(text) as State;
 if(s.version!==1||!Number.isSafeInteger(s.split)||!Number.isSafeInteger(s.floor)||s.floor<1||s.split<s.floor||
  !lanes.every(lane=>{
   const cursor=s.lanes?.[lane],floor=lane==='backfill'?s.floor:s.split;
   return cursor&&cursor.floor===floor&&cursor.anchor===floor-1&&Number.isSafeInteger(cursor.point?.number)&&
    cursor.point.number>=cursor.anchor&&hash(cursor.point.hash)&&
    (lane!=='backfill'||cursor.point.number<s.split)&&
    (cursor.segment===null?cursor.point.number===cursor.anchor:
      typeof cursor.segment==='string'&&cursor.segment.startsWith(prefix+lane+'/')&&/^([a-f0-9]{64})\.json$/.test(cursor.segment.split('/').at(-1)??''));
  }))throw Error('invalid discovery state');
 return s;
}
// Target well below the RPC truncation limit and adapt across invocations.
export function nextMintSpan(span:number,rows:number){
 const width=Math.max(16,Math.min(8192,span));
 if(!rows)return Math.min(8192,width*2);
 return Math.floor(Math.max(16,width/2,Math.min(8192,width*2,width*650/rows)));
}
async function prepare(p:ChainProvider,lane:Lane,cursor:Cursor,split:number,tip:Point,preferredSpan=8192,verifiedSeam?:Point,allowDenseReceipts=true) {
 const prior=verifiedSeam??await blockAt(p,cursor.point.number);
 if(prior.hash!==cursor.point.hash)throw new Divergence();
 const from=prior.number+1,stop=lane==='backfill'?Math.min(tip.number,split-1):tip.number;
 if(from>stop)return null;
 const widths=[...new Set([preferredSpan,4096,2048,1024,256,128,64,16,1].map(n=>Math.min(n,preferredSpan,p.logCap,stop-from+1)))];
 for(const width of widths){
  if(!Number.isSafeInteger(width)||width<1)throw Error('invalid provider range');
  const to=from+width-1;
  try{
   // Do not spend block-header requests on a range the provider could not scan.
   let rows:Evidence[], usedReceipts=false;
   try{rows=await scanDiscovery(p,lane==='backfill'?'all':lane,from,to);}
   catch(e){
    if(lane!=='mints'||width!==1||!(e instanceof Error)||!['uncertain log coverage','invalid RPC response','Source exceeds size limit','RPC response too large'].includes(e.message))throw e;
    rows=await scanMintReceiptsBlock(p,from);usedReceipts=true;
   }
   const [end,seam]=await Promise.all([blockAt(p,to),blockAt(p,prior.number)]);
   if(seam.hash!==prior.hash||rows.some(row=>row.block===to&&row.blockHash!==end.hash))throw new Divergence();
   const segment:Segment={version:1,lane,from,to:{number:end.number,hash:end.hash},prior:cursor.segment,rows,...(usedReceipts?{receiptBlocks:1}:{})};
   const size=segmentSize(segment);
   if(!fitsSegment(segment,size)||!allowDenseReceipts&&size>maxSegmentBytes)throw Error('segment too large');
   return segment;
  }catch(e){if(e instanceof Divergence)throw e;}
 }
 throw Error('provider range unavailable');
}
const segmentSize=(segment:Segment)=>new TextEncoder().encode(JSON.stringify(segment)).length;
function fitsSegment(segment:Segment,size=segmentSize(segment)){
 if(size<=maxSegmentBytes)return true;
 return size<=maxReceiptSegmentBytes&&segment.lane==='mints'&&segment.receiptBlocks===1&&
  segment.from===segment.to.number&&segment.rows.length<=12_000&&
  segment.rows.every(row=>row.kind==='mint'&&row.block===segment.from&&row.blockHash===segment.to.hash);
}
async function contentDigest(body:string){
 const bytes=new TextEncoder().encode(body);
 if(bytes.length>maxReceiptSegmentBytes)throw Error('segment exceeds storage budget');
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
async function storeSegment(store:Store,segment:Segment){
 const body=JSON.stringify(segment);
 if(!fitsSegment(segment,new TextEncoder().encode(body).length))throw Error('segment exceeds storage budget');
 const key=prefix+segment.lane+'/'+await contentDigest(body)+'.json';
 const written=await store.put(key,body,{onlyIf:{etagDoesNotMatch:'*'}});
 if(!written&&(await (await store.get(key))?.text())!==body)throw Error('segment unavailable');
 return key;
}
// Internal replay only. Pass the response cursor back to fetch the next bounded page.
export async function replayDiscovery(store:Pick<Store,'get'>,lane:Lane,page?:{key:string;through:number;hash?:string}){
 const stateObject=await store.get(prefix+'state.json');
 if(!stateObject)return {rows:[] as Evidence[],next:null,from:null,through:null};
 const cursor=readState(await stateObject.text()).lanes[lane];
 let key=page?page.key:cursor.segment, through=page?.through??cursor.point.number, expectedHash=page?page.hash:cursor.point.hash;
 const pageEnd=through;
 const rows:Evidence[]=[];
 for(let steps=0;key&&steps<4;steps++){
  const name=key.split('/').at(-1);
  if(!name||!/^[a-f0-9]{64}\.json$/.test(name)||key!==prefix+lane+'/'+name)throw Error('invalid replay path');
  const body=await (await store.get(key))?.text();
  if(!body||await contentDigest(body)+'.json'!==name)throw Error('missing or changed evidence');
  const segment=JSON.parse(body) as Segment;
  if(segment.version!==1||segment.lane!==lane||segment.to.number!==through||
   expectedHash&&segment.to.hash!==expectedHash||!Number.isSafeInteger(segment.from)||segment.from<cursor.floor||
   segment.from>through||!Array.isArray(segment.rows)||segment.rows.some(row=>row.block<segment.from||row.block>through)||
   !fitsSegment(segment,new TextEncoder().encode(body).length)||
   (segment.from===cursor.floor?segment.prior!==null:typeof segment.prior!=='string'))throw Error('invalid evidence chain');
  rows.push(...segment.rows);
  through=segment.from-1;
  expectedHash=undefined;
  key=segment.prior;
 }
 return {rows:rows.sort(byPosition),next:key?{key,through}:null,from:through+1,through:pageEnd};
}
export async function discoveryWatermarks(store:Store){
 const object=await store.get(prefix+'state.json');
 if(!object)return null;
 const {lanes}=readState(await object.text());
 return {phases:lanes.phases.point.number,mints:lanes.mints.point.number};
}

export async function advanceDiscovery(store:Store|undefined,providers:ChainProvider[]=chainProviders(),now=Date.now(),fromBlock?:string,mode:'normal'|'catchup'='normal',allowDenseReceipts=true){
 if(!store)return {status:'not-configured' as const};
 const key=prefix+'state.json',current=await store.get(key);
 const historicalFloor=fromBlock===undefined?null:/^[1-9][0-9]{0,14}$/.test(fromBlock)?Number(fromBlock):NaN;
 if(Number.isNaN(historicalFloor))return {status:'invalid-backfill-floor' as const};
 const previous=current?readState(await current.text()):await initialState(providers,now,historicalFloor);
 if(current&&previous&&historicalFloor!==null&&previous.floor!==historicalFloor)return {status:'backfill-floor-locked' as const};
 if(!previous)return {status:'unavailable' as const};
 if(mode==='catchup'&&!current)return {status:'unavailable' as const};
 const next=structuredClone(previous);
 const stats:Partial<Record<Lane,{through:number;observations:number;status:'advanced'|'caught-up'|'unavailable';remaining:number|null;finalizedAgeSeconds:number|null;receiptBlocks?:number}>>={};
 // Share identity verification and head lookups across lanes, but keep their checkpoints independent.
 const heads=new Map<ChainProvider,Promise<ReturnType<typeof parseBlock>>>();
 const deficit=previous.lanes.phases.point.number-previous.lanes.mints.point.number;
 const collect=async(lane:Lane)=>{
  const cursor=previous.lanes[lane];
  // Once the bounded history is complete, live catch-up must not make an
  // unnecessary archival state read or mark a completed lane unavailable.
  if(lane==='backfill'&&cursor.point.number===previous.split-1){
   return {lane,segment:null,diverged:false,available:true,finalized:previous.split-1,finalizedAt:undefined};
  }
  let latestFinalizedAt:number|undefined;
  const order=lane==='phases'&&deficit>8192&&providers.length>1?[providers[1],providers[0],...providers.slice(2)]:providers;
  for(const p of order){
   try{
    if(!heads.has(p))heads.set(p,head(p));
    const tip=await heads.get(p)!;
    if(tip.timestamp<=now/1000+60)latestFinalizedAt=Math.max(latestFinalizedAt??0,tip.timestamp);
    if(tip.number<cursor.point.number||tip.timestamp<now/1000-1800||tip.timestamp>now/1000+60)continue;
    const preferred=lane==='mints'?(Number.isSafeInteger(cursor.span)&&cursor.span!>=16&&cursor.span!<=8192?cursor.span!:deficit>32_768?1024:8192):lane==='phases'&&deficit>8192?4096:8192;
    const segment=await prepare(p,lane,cursor,previous.split,tip,preferred,undefined,allowDenseReceipts);
    // Use contiguous slices for either live lane. A busy interval may shrink each
    // mint query below the number of blocks arriving in one scheduled tick.
    // The backfill remains bounded to one slice so history cannot dominate the budget.
    let learned=segment&&lane==='mints'?nextMintSpan(segment.to.number-segment.from+1,segment.rows.length):undefined;
    if(lane!=='backfill'&&segment&&segmentSize(segment)<=maxSegmentBytes&&p.logCap>=4096){
     let span=segment.to.number-segment.from+1;
     for(let slices=1;slices<(lane==='mints'?(mode==='catchup'?5:4):deficit>8192?2:3)&&segment.to.number<tip.number;slices++){
      try{
       const width=learned??span;
       const extension=await prepare(p,lane,{...cursor,point:segment.to},previous.split,tip,Math.max(16,width),segment.to,allowDenseReceipts);
       if(!extension||segment.rows.length+extension.rows.length>=4000)break;
       const count=(segment.receiptBlocks??0)+(extension.receiptBlocks??0);
       const merged={...segment,to:extension.to,rows:[...segment.rows,...extension.rows],...(count?{receiptBlocks:count}:{})};
       if(segmentSize(merged)>maxSegmentBytes)break;
       segment.to=merged.to;
       segment.rows=merged.rows;
       if(count)segment.receiptBlocks=count;
       span=extension.to.number-extension.from+1;
       if(lane==='mints')learned=nextMintSpan(span,extension.rows.length);
      }catch(e){if(e instanceof Divergence)throw e;break;}
     }
    }
    return {lane,segment,learned,diverged:false,available:true,finalized:tip.number,finalizedAt:tip.timestamp};
   }catch(e){
    if(e instanceof Divergence)return {lane,segment:null,diverged:true,available:false};
   }
  }
  return {lane,segment:null,diverged:false,available:false,finalizedAt:latestFinalizedAt};
 };
 // Give current discovery first access to the finite provider budget. History
 // may wait or fall back; it must not crowd out time-sensitive observations.
 const collected=mode==='catchup'? [await collect('mints')]:deficit>8192
  ? [await collect('phases'),await collect('mints')]
  : await Promise.all([collect('phases'),collect('mints')]);
 if(mode==='normal'&&!collected.some(x=>x.diverged))collected.push(await collect('backfill'));
 // A contradictory finalized hash blocks all writes so an operator can investigate.
 if(collected.some(x=>x.diverged))return {status:'checkpoint-mismatch' as const};
 let advanced=0;
 for(const {lane,segment,learned,available,finalized,finalizedAt} of collected){
  if(segment){
   const path=await storeSegment(store,segment);
   next.lanes[lane]={...previous.lanes[lane],point:segment.to,segment:path,...(learned?{span:learned}:{})};
   advanced++;
  }
  stats[lane]={through:next.lanes[lane].point.number,observations:segment?.rows.length??0,...(segment?.receiptBlocks?{receiptBlocks:segment.receiptBlocks}:{}),
    status:segment?'advanced':available?'caught-up':'unavailable',remaining:typeof finalized==='number'?
      Math.max(0,(lane==='backfill'?previous.split-1:finalized)-next.lanes[lane].point.number):null,
    finalizedAgeSeconds:typeof finalizedAt==='number'?Math.max(0,Math.floor(now/1000)-finalizedAt):null};
 }
 if(advanced){
  const saved=await store.put(key,JSON.stringify(next),{onlyIf:current?{etagMatches:current.etag}:{etagDoesNotMatch:'*'}});
  if(!saved)return {status:'concurrent' as const};
 }
 return {status:advanced?'observed' as const:collected.every(x=>x.available)?'recent' as const:'unavailable' as const,
   floor:previous.floor,split:previous.split,lanes:stats};
}
