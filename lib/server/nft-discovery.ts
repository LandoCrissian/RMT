import {forwardAnchor} from './forward-anchor';
import {sampleDirect,scanDeploymentRange} from './nft-deployments';
import {chainProviders,providerUnavailable,rpcFailure,type ChainProvider} from './chain-market';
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
type Lane=Filter|'deployments';
type Point={number:number;hash:string};
type Log={id:string;block:number;blockHash:string;tx:string;index:number;contract:string};
type Schedule={priceWei:string;starts:number;ends:number;walletCap:number;feeBps:number;restrictedFeeRecipient:boolean};
export type Evidence=Log & ({kind:'deployment';source:'direct-receipt'|'factory-create'|'factory-create2'}|{kind:'schedule';schedule:Schedule|null}|{kind:'mint';standard:'erc721'|'erc1155'|'erc2309';units:string;tokens:[string,string][]});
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
type FilterKey=keyof typeof filters;
const logPage=(p:ChainProvider,key:FilterKey,from:number,to:number)=>p.rpc('eth_getLogs',[{...filters[key],fromBlock:tag(from),toBlock:tag(to)}]);
function decodePage(raw:unknown,key:FilterKey,from:number,to:number){
 if(!Array.isArray(raw)||raw.length>=1000)throw Error('uncertain log coverage');
 return raw.flatMap(value=>{const row=decode(value,key,from,to);return row?[row]:[];});
}
function verifiedRows(rows:Evidence[]){
 const logs=new Map<string,Evidence>(), seenBlocks=new Map<number,string>();
 for(const row of rows){
  const prior=logs.get(row.block+':'+row.index), h=seenBlocks.get(row.block);
  if(h&&h!==row.blockHash||prior&&JSON.stringify(prior)!==JSON.stringify(row))throw Error('conflicting evidence');
  logs.set(row.block+':'+row.index,row);
  seenBlocks.set(row.block,row.blockHash);
 }
 return [...logs.values()].sort(byPosition);
}
export async function scanDiscovery(provider:ChainProvider,filter:Filter|'all',from:number,through:number) {
 if(!Number.isSafeInteger(from)||!Number.isSafeInteger(through)||from<=forwardAnchor.block||through<from)throw Error('outside forward discovery range');
 const keys=filter==='all'?['phases','erc721','other'] as const:filter==='mints'?['erc721','other'] as const:['phases'] as const;
 const batches=await Promise.all(keys.map(async key=>decodePage(await logPage(provider,key,from,through),key,from,through)));
 return verifiedRows(batches.flat());
}
// Only a single finalized mint block may use the block-receipts fallback.
 // Verify transaction coverage and the canonical log sequence before decoding.
export async function scanMintReceiptsBlock(p:ChainProvider,n:number){
 if(!Number.isSafeInteger(n)||n<=forwardAnchor.block)throw Error('outside forward receipt range');
 const header=await p.rpc('eth_getBlockByNumber',[tag(n),false]) as Record<string,unknown>;
 const block=parseBlock(header),txs=header.transactions;
 if(block.number!==n||!Array.isArray(txs)||txs.length>256||!txs.every(tx=>hash(tx)))throw Error('uncertain receipt header');
 const txHashes=txs.map(tx=>hash(tx)!);
 if(new Set(txHashes).size!==txHashes.length)throw Error('duplicate block transaction');
 let receipts:unknown;
 try{receipts=await p.rpc('eth_getBlockReceipts',[tag(n)]);}
 catch(error){
  // Split only a bounded, complete header. Each request uses the same shared
  // permit and every result still goes through the contiguous checks below.
  if(!['size-or-log-limit','rpc-method-unavailable'].includes(rpcFailure(error))||!txHashes.length||txHashes.length>12)throw error;
  const parts:unknown[]=[];
  let bytes=0;
  for(const tx of txHashes){
   const part=await p.rpc('eth_getTransactionReceipt',[tx]);
   if(!part||typeof part!=='object')throw error;
   bytes+=new TextEncoder().encode(JSON.stringify(part)).length;
   if(bytes>10_000_000)throw Error('receipt set too large');
   parts.push(part);
  }
  receipts=parts;
 }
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
  else if(row.kind==='schedule')entry.schedule=row;
  candidates.set(key,entry);
 }
 return [...candidates.values()];
}

const prefix='intelligence/nft-forward-v1/'+forwardAnchor.hash+'/';
const maxSegmentBytes=2_000_000;
// A single fully verified mint block can produce more retained evidence than a
// normal scan page. Keep the exception below the RPC body budget and never
// extend it to arbitrary log ranges or multi-block joins.
// A 10k ERC-721 burst retains about 5 MB after including transaction IDs.
const maxReceiptSegmentBytes=6_500_000;
type Cursor={anchor:number;floor:number;point:Point;segment:string|null;span?:number};
type State={version:1;anchor:Point;floor:number;lanes:Record<Lane,Cursor>};
type Segment={version:1;lane:Lane;from:number;to:Point;prior:string|null;rows:Evidence[];receiptBlocks?:number;sample?:Point;samples?:Point[]};
type Store={
 get(key:string):Promise<{etag:string;text():Promise<string>}|null>;
 put(key:string,value:string,options:{onlyIf:{etagMatches?:string;etagDoesNotMatch?:string}}):Promise<unknown>;
};
const lanes=['phases','mints','deployments'] as const;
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
function initialState():State{
 const anchor={number:forwardAnchor.block,hash:forwardAnchor.hash};
 const floor=anchor.number+1;
 const cursor={anchor:anchor.number,floor,point:anchor,segment:null};
 return {version:1,anchor,floor,lanes:{phases:{...cursor},mints:{...cursor},deployments:{...cursor}}};
}
function readState(text:string):State {
 const s=JSON.parse(text) as State;
 if(s.version!==1||s.anchor?.number!==forwardAnchor.block||s.anchor?.hash!==forwardAnchor.hash||s.floor!==forwardAnchor.block+1||
  !lanes.every(lane=>{
   const cursor=s.lanes?.[lane],floor=s.floor;
   return cursor&&cursor.floor===floor&&cursor.anchor===floor-1&&Number.isSafeInteger(cursor.point?.number)&&
    cursor.point.number>=cursor.anchor&&hash(cursor.point.hash)&&
    (cursor.point.number!==cursor.anchor||cursor.point.hash===forwardAnchor.hash)&&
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
const sealedPages=Symbol('sealed discovery pages');
type Prepared=Segment&{[sealedPages]?:Segment[]};

function denseRanges(hint:unknown[],from:number,to:number){
 if(hint.length>12000)throw Error('uncertain log coverage');
 const counts=new Map<number,number>();
 for(const l of hint){
  const block=pos((l as {blockNumber?:unknown})?.blockNumber);
  if(block<from||block>to)throw Error('uncertain log coverage');
  counts.set(block,(counts.get(block)??0)+1);
 }
 const parts:{lo:number;hi:number;count:number;receipt?:boolean}[]=[];
 let start=from,count=0;
 for(const [block,n] of [...counts].sort((a,b)=>a[0]-b[0])){
  if(n>=1000){
   if(start<block)parts.push({lo:start,hi:block-1,count});
   parts.push({lo:block,hi:block,count:n,receipt:true});start=block+1;count=0;
  }else{
   if(count+n>=1000){parts.push({lo:start,hi:block-1,count});start=block;count=0;}
   count+=n;
  }
 }
 if(start<=to)parts.push({lo:start,hi:to,count});
 if(parts.length<2||parts.length>18)throw Error('uncertain log coverage');
 return parts;
}
// A saturated response supplies split points only. Every block is proven again
// by an uncapped query or by the complete ordered receipts for that block.
async function mintWindow(p:ChainProvider,cursor:Cursor,from:number,to:number,readReceipts:(block:number)=>ReturnType<typeof scanMintReceiptsBlock>,onFailure?:(e:unknown,width:number)=>void){
 const keys=['erc721','other'] as const;
 const raw=await Promise.all(keys.map(key=>logPage(p,key,from,to)));
 if(!raw.every(Array.isArray))throw Error('uncertain log coverage');
 if(raw.every(page=>page.length<1000))return {rows:verifiedRows(raw.flatMap((page,i)=>decodePage(page,keys[i],from,to)))};
 if(from===to||raw.every(page=>page.length>=1000))throw Error('uncertain log coverage');
 const i=raw[0].length>=1000?0:1,key=keys[i];
 const sparse=decodePage(raw[1-i],keys[1-i],from,to);
 const parts=denseRanges(raw[i],from,to);
 // Release the planning pages before requesting large receipts.
 raw.length=0;
 let prior=cursor.point,rows:Evidence[]=[],receiptBlocks=0;
 const pages:Segment[]=[];
 async function seal(hi:number){
  const groupStart=prior.number+1;
  const pageRows=verifiedRows([...rows,...sparse.filter(r=>r.block>=groupStart&&r.block<=hi)]);
  const [end,seam]=await Promise.all([blockAt(p,hi),blockAt(p,prior.number)]);
  if(seam.hash!==prior.hash||pageRows.some(r=>r.block===hi&&r.blockHash!==end.hash))throw new Divergence();
  const page:Segment={version:1,lane:'mints',from:groupStart,to:{number:hi,hash:end.hash},prior:cursor.segment,rows:pageRows,...(receiptBlocks?{receiptBlocks}:{})};
  if(!fitsSegment(page)||pages.length>=6)throw Error('segment too large');
  pages.push(page);prior=page.to;rows=[];receiptBlocks=0;
 }
 try{
  for(const part of parts){
   if(part.lo>prior.number+1&&(rows.length+part.count>3850||part.receipt&&part.count>=4000))await seal(part.lo-1);
   const verified=part.receipt?(await readReceipts(part.lo)).filter(row=>row.kind==='mint'&&(key==='erc721')===(row.standard==='erc721')):
    decodePage(await logPage(p,key,part.lo,part.hi),key,part.lo,part.hi);
   if(part.receipt&&verified.length>=4000&&part.lo>prior.number+1)await seal(part.lo-1);
   if(part.receipt)receiptBlocks++;
   rows.push(...verified);
   if(part.hi===to||part.receipt)await seal(part.hi);
  }
 }catch(error){
  if(!pages.length||error instanceof Divergence)throw error;
  onFailure?.(error,to-from+1);
 }
 const last=pages[pages.length-1],all=pages.flatMap(page=>page.rows);
 const prepared:Prepared={...last,from,rows:all,receiptBlocks:pages.reduce((n,page)=>n+(page.receiptBlocks??0),0),[sealedPages]:pages};
 return {prepared};
}
async function prepare(p:ChainProvider,lane:Lane,cursor:Cursor,tip:Point,preferredSpan=8192,verifiedSeam?:Point,allowDenseReceipts=true,witness?:ChainProvider,onFailure?:(e:unknown,width:number)=>void) {
 const prior=verifiedSeam??await blockAt(p,cursor.point.number);
 if(prior.hash!==cursor.point.hash)throw new Divergence();
 const from=prior.number+1,stop=tip.number;
 if(from>stop)return null;
 // Narrower log windows cannot shrink a single block's receipts. Remember
 // size failures only for this provider and this pass, never across runs.
 const oversized=new Map<number,Error>();
 async function readReceipts(block:number){
  if(oversized.has(block))throw oversized.get(block);
  try{return await scanMintReceiptsBlock(p,block);}
  catch(e){
   if(e instanceof Error&&rpcFailure(e)==='size-or-log-limit')oversized.set(block,e);
   throw e;
  }
 }
 const widths=[...new Set([preferredSpan,4096,2048,1024,256,128,64,16,1].map(n=>Math.min(n,preferredSpan,p.logCap,stop-from+1)))];
 for(const width of widths){
  if(!Number.isSafeInteger(width)||width<1)throw Error('invalid provider range');
  let to=from+width-1;
  try{
   // Do not spend block-header requests on a range the provider could not scan.
   let rows:Evidence[], usedReceipts=false,sample:Point|undefined;
   try{
    if(lane==='deployments'){const result=await scanDeploymentRange(p,from,to,witness);rows=result.rows;to=result.through;}
    else if(lane==='mints'){
     const result=await mintWindow(p,cursor,from,to,readReceipts,onFailure);
     if(result.prepared)return result.prepared;
     rows=result.rows!;
    }else rows=await scanDiscovery(p,lane,from,to);
   }
   catch(e){
    if(lane!=='mints'||width!==1||!(e instanceof Error)||!['uncertain log coverage','invalid RPC response','Source exceeds size limit','RPC response too large'].includes(e.message))throw e;
    rows=await readReceipts(from);usedReceipts=true;
   }
   const [end,seam]=await Promise.all([blockAt(p,to),blockAt(p,prior.number)]);
   if(lane==='deployments'){
    const direct=await sampleDirect(p,to).catch(()=>null);
    if(direct){
     sample={number:to,hash:direct.hash};
     const seen=new Set(rows.map(row=>row.id));
     rows.push(...direct.rows.filter(row=>!seen.has(row.id)));
    }
   }
   if(seam.hash!==prior.hash||sample&&sample.hash!==end.hash||rows.some(row=>row.block===to&&row.blockHash!==end.hash))throw new Divergence();
   const segment:Segment={version:1,lane,from,to:{number:end.number,hash:end.hash},prior:cursor.segment,rows,...(sample?{sample}:{}),...(usedReceipts?{receiptBlocks:1}:{})};
   const size=segmentSize(segment);
   if(!fitsSegment(segment,size)||!allowDenseReceipts&&size>maxSegmentBytes)throw Error('segment too large');
   return segment;
  }catch(e){onFailure?.(e,width);if(e instanceof Divergence||providerUnavailable(e)||oversized.has(from))throw e;}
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
async function storePage(store:Store,segment:Segment){
 const body=JSON.stringify(segment);
 if(!fitsSegment(segment,new TextEncoder().encode(body).length))throw Error('segment exceeds storage budget');
 const key=prefix+segment.lane+'/'+await contentDigest(body)+'.json';
 const written=await store.put(key,body,{onlyIf:{etagDoesNotMatch:'*'}});
 if(!written&&(await (await store.get(key))?.text())!==body)throw Error('segment unavailable');
 return key;
}
// Commit each immutable page first. CAS publishes the chain only once all
// page writes succeed; failed attempts can be retried without duplication.
async function storeSegment(store:Store,segment:Prepared){
 let prior=segment.prior;
 for(const page of segment[sealedPages]??[segment])prior=await storePage(store,{...page,prior});
 return prior!;
}
// Internal replay only. Pass the response cursor back to fetch the next bounded page.
export async function replayDiscovery(store:Pick<Store,'get'>,lane:Lane,page?:{key:string;through:number;hash?:string}){
 const stateObject=await store.get(prefix+'state.json');
 if(!stateObject)return {rows:[] as Evidence[],next:null,from:null,through:null};
 const cursor=readState(await stateObject.text()).lanes[lane];
 let key=page?page.key:cursor.segment, through=page?.through??cursor.point.number, expectedHash=page?page.hash:cursor.point.hash;
 const pageEnd=through;
 const rows:Evidence[]=[];
 let replayBytes=0;
 for(let steps=0;key&&steps<4;steps++){
  const name=key.split('/').at(-1);
  if(!name||!/^[a-f0-9]{64}\.json$/.test(name)||key!==prefix+lane+'/'+name)throw Error('invalid replay path');
  const body=await (await store.get(key))?.text();
  if(!body||await contentDigest(body)+'.json'!==name)throw Error('missing or changed evidence');
  // Keep the original four-page replay memory budget. Return the cursor
  // before consuming a large next page so the next call starts there.
  const bytes=new TextEncoder().encode(body).length;
  if(replayBytes+bytes>4*maxSegmentBytes)break;
  replayBytes+=bytes;
  const segment=JSON.parse(body) as Segment;
  if(segment.version!==1||segment.lane!==lane||segment.to.number!==through||
   expectedHash&&segment.to.hash!==expectedHash||!Number.isSafeInteger(segment.from)||segment.from<cursor.floor||
   segment.from>through||!Array.isArray(segment.rows)||segment.rows.some(row=>row.block<segment.from||row.block>through)||
   !fitsSegment(segment,bytes)||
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

export async function advanceDiscovery(store:Store|undefined,providers:ChainProvider[]=chainProviders(),now=Date.now(),mode:'all'|'deployment-recovery'='all'){
 if(!store)return {status:'not-configured' as const};
 const key=prefix+'state.json',current=await store.get(key);
 const previous=current?readState(await current.text()):initialState();
 const next=structuredClone(previous);
 const stats:Partial<Record<Lane,{through:number;observations:number;status:'advanced'|'caught-up'|'unavailable';remaining:number|null;finalizedAgeSeconds:number|null;receiptBlocks?:number;directSample?:Point;directSamples?:Point[]}>>={};
 const heads=new Map<ChainProvider,Promise<ReturnType<typeof parseBlock>>>();
 const traceWitness=providers.find(p=>p.name==='pinax');
 const failures:Partial<Record<Lane,{first:string;last:string;width:number;counts:Record<string,number>}>>={};
 const note=(lane:Lane,e:unknown,width:number)=>{
  const reason=rpcFailure(e),entry=failures[lane]??={first:reason,last:reason,width,counts:{}};
  entry.last=reason;entry.width=width;entry.counts[reason]=(entry.counts[reason]??0)+1;
 };
 const diagnostics=()=>({lanes:failures,providers:Object.fromEntries(providers.filter(p=>p.diagnostics&&['robinhood','pinax','alchemy'].includes(p.name)).map(p=>[p.name,p.diagnostics]))});
 const collect=async(lane:Lane)=>{
  const cursor=previous.lanes[lane];
  let finalizedAt:number|undefined;
  for(const p of providers){
   try{
    if(!heads.has(p))heads.set(p,head(p));
    const tip=await heads.get(p)!;
    if(tip.timestamp<=now/1000+60)finalizedAt=Math.max(finalizedAt??0,tip.timestamp);
    if(tip.number<cursor.point.number||tip.timestamp<now/1000-1800||tip.timestamp>now/1000+60){note(lane,Error('finality check'),0);continue;}
    const segment=await prepare(p,lane,cursor,tip,lane==='mints'?Math.max(4096,cursor.span??4096):8192,undefined,true,traceWitness,(e,w)=>note(lane,e,w));
    const learned=segment&&lane==='mints'?nextMintSpan(segment.to.number-segment.from+1,segment.rows.length):undefined;
    return {lane,segment,learned,available:true,finalized:tip.number,finalizedAt,p,tip};
   }catch(e){if(!(e instanceof Error)||e.message!=='provider range unavailable')note(lane,e,0);if(e instanceof Divergence)throw e;}
  }
  return {lane,segment:null,available:false,finalized:undefined,finalizedAt,learned:undefined,p:undefined,tip:undefined};
 };
 let collected;
 try{
  // Seal one contiguous segment per lane before competing for spare RPC calls.
  // A mint burst needs its complete receipt and all page seals before the
  // cursor can move. Give an older mint checkpoint its first slice before
  // spending the same provider's allowance on newer deployment traces.
  const olderMint=previous.lanes.mints.point.number+4096<previous.lanes.deployments.point.number;
  // A recovery tick only reports lanes it actually checked. Unchanged lanes
  // retain their stored cursors and never inherit the new observation time.
  const first=mode==='deployment-recovery'?[await collect('deployments')]:olderMint?[await collect('mints'),...await Promise.all([collect('phases'),collect('deployments')])]:
   await Promise.all(lanes.map(collect));
  collected=await Promise.all(first.map(async result=>{
   const {lane,p,tip}=result,cursor=previous.lanes[lane];
   let {segment,learned}=result;
   if(segment&&p&&tip&&p.logCap>=4096){
    const passes=mode==='deployment-recovery'?6:lane==='mints'?4:2;
    for(let pass=1;pass<passes;pass++){
     if(!segment||segment.to.number>=tip.number||segmentSize(segment)>maxSegmentBytes)break;
     try{
      const extra=await prepare(p,lane,{...cursor,point:segment.to},tip,learned??8192,segment.to,true,traceWitness,(e,w)=>note(lane,e,w));
      if(!extra)break;
      if(lane==='mints'&&(segment.rows.length+extra.rows.length>=4000||segmentSize(segment)+segmentSize(extra)>maxSegmentBytes)){
       const pages=[...((segment as Prepared)[sealedPages]??[segment]),...((extra as Prepared)[sealedPages]??[extra])];
       if(pages.length<=7)segment={...segment,to:extra.to,rows:pages.flatMap(page=>page.rows),receiptBlocks:pages.reduce((n,page)=>n+(page.receiptBlocks??0),0),[sealedPages]:pages} as Prepared;
       break;
      }
      const merged:Prepared={...segment,to:extra.to,rows:[...segment.rows,...extra.rows]};
      delete merged[sealedPages];
      const receiptBlocks=(segment.receiptBlocks??0)+(extra.receiptBlocks??0);
      if(receiptBlocks)merged.receiptBlocks=receiptBlocks;
      if(extra.sample){merged.samples=[...(segment.samples??(segment.sample?[segment.sample]:[])),extra.sample];merged.sample=extra.sample;}
      if(segmentSize(merged)>maxSegmentBytes)break;
      segment=merged;
      if(lane==='mints')learned=nextMintSpan(extra.to.number-extra.from+1,extra.rows.length);
     }catch(e){if(e instanceof Divergence)throw e;break;}
    }
   }
   return {...result,segment,learned};
  }));
 }
 catch(e){if(e instanceof Divergence)return {status:'checkpoint-mismatch' as const,diagnostics:diagnostics()};throw e;}
 let advanced=0;
 for(const {lane,segment,learned,available,finalized,finalizedAt} of collected){
  if(segment){
   const path=await storeSegment(store,segment);
   next.lanes[lane]={...previous.lanes[lane],point:segment.to,segment:path,...(learned?{span:learned}:{})};
   advanced++;
  }
  stats[lane]={through:next.lanes[lane].point.number,observations:segment?.rows.length??0,...(segment?.receiptBlocks?{receiptBlocks:segment.receiptBlocks}:{}),
   ...(segment?.sample?{directSample:segment.sample,directSamples:segment.samples??[segment.sample]}:{}),status:segment?'advanced':available?'caught-up':'unavailable',
   remaining:typeof finalized==='number'?finalized-next.lanes[lane].point.number:null,
   finalizedAgeSeconds:typeof finalizedAt==='number'?Math.max(0,Math.floor(now/1000)-finalizedAt):null};
 }
 if(advanced||!current&&collected.some(x=>x.available)){
  const saved=await store.put(key,JSON.stringify(next),{onlyIf:current?{etagMatches:current.etag}:{etagDoesNotMatch:'*'}});
  if(!saved)return {status:'concurrent' as const};
 }
 return {status:advanced?'observed' as const:collected.every(x=>x.available)?'recent' as const:'unavailable' as const,
   floor:previous.floor,anchor:previous.anchor,lanes:stats,diagnostics:diagnostics()};
}
