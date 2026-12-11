import {directoryFloorMarkets} from '../directory-floor-markets';
import {approvedMarkets,safeObject} from '../market-intelligence';
import {marketSalesFromReceipt,marketSaleFromReceipt,royaltyForGenesisSale,SEAPORT,FULFILL} from './lammb-royalties';
import {boundedBody} from './bounded-market-body';
import {parseBlock,tag,txPattern} from './lammb-rpc';
import {InputError} from '../submission-validation';

import {forwardAnchor} from './forward-anchor';
import {GENESIS_CONTRACT,type Asset} from '../lammb-vault';

const main='https://rpc.mainnet.chain.robinhood.com';
const archive='https://robinhood.rpc.pinax.network';
const prefix='intelligence/forward-market/'+forwardAnchor.hash+'/';
const bucketKey=prefix+'checkpoint.json';
const defaultLogCap=8192, salesLogCap=16384, maxReceipts=24, interval=60_000;
const pins=new Map<string,string>();
for(const pin of [...approvedMarkets,...directoryFloorMarkets]){
 const contract=pin.contract.toLowerCase();
 if(!/^0x[0-9a-f]{40}$/.test(contract)||(pins.has(contract)&&pins.get(contract)!==pin.projectId))throw Error('invalid sale contract registry');
 pins.set(contract,pin.projectId);
}
const id=4663;
type Method='eth_chainId'|'eth_getBlockByNumber'|'eth_getLogs'|'eth_getTransactionReceipt'|'eth_getBlockReceipts'|'eth_call'|'eth_getCode'|'debug_traceTransaction'|'debug_traceBlockByHash';
type Rpc=(method:Method,params:unknown[])=>Promise<unknown>;
type RpcCounts={calls:Partial<Record<Method,number>>;outcomes:Record<string,number>};
export type ChainProvider={name:string;rpc:Rpc;logCap:number;salesLogCap?:number;diagnostics?:RpcCounts};
// Only fixed categories are exposed; provider error messages may include request URLs.
export function rpcFailure(error:unknown){
 const m=error instanceof Error?error.message:'';
 if(/too many subrequests|subrequest limit/i.test(m))return 'host-subrequest-limit';
 if(/CPU time|memory limit/i.test(m))return 'host-resource-limit';
 if(/budget/.test(m))return 'request-budget';
 if(/cooldown/.test(m))return 'provider-cooldown';
 if(/timeout|timed out|aborted/i.test(m))return 'timeout';
 if(/provider transport|network connection|fetch failed/i.test(m))return 'transport';
 if(/unsupported RPC method/.test(m))return 'rpc-method-unavailable';
 if(/log coverage|log limit|exceeds size limit|too large/i.test(m))return 'size-or-log-limit';
 if(/block|finality|chain|anchor|canonical/i.test(m))return 'block-verification';
 if(/receipt|trace|deployment/i.test(m))return 'creation-proof';
 if(/HTTP 429/.test(m))return 'http-429';
 if(/HTTP 403/.test(m))return 'http-403';
 if(/invalid RPC response/.test(m))return 'rpc-response';
 if(/provider unavailable/.test(m))return 'upstream-unavailable';
 return 'other';
}
export function providerUnavailable(error:unknown){
 return ['host-subrequest-limit','host-resource-limit','request-budget','provider-cooldown','timeout','transport','http-429','http-403','rpc-method-unavailable','upstream-unavailable'].includes(rpcFailure(error));
}
export function rpcProvider(name:string,url:string,logCap:number,fetcher:typeof fetch=fetch,permit=()=>true,useSharedRemainder=()=>false):ChainProvider {
 const diagnostics:RpcCounts={calls:{},outcomes:{}};
 const count=(key:string)=>{diagnostics.outcomes[key]=(diagnostics.outcomes[key]??0)+1;};
 let remaining=32,nextPinaxRequest=0,cooling=false;
 return {name,logCap,diagnostics,async rpc(method,params){
  async function request(){
   if(cooling){count('provider-cooldown');throw Error('provider cooldown');}
   if(remaining--<=0&&!useSharedRemainder()){count('provider-budget');throw Error('request budget');}
   if(name==='pinax'){
    const slot=Math.max(Date.now(),nextPinaxRequest);
    nextPinaxRequest=slot+250;
    if(slot>Date.now())await new Promise(resolve=>setTimeout(resolve,slot-Date.now()));
   }
   if(cooling||!permit()){count(cooling?'provider-cooldown':'shared-budget-or-deadline');throw Error(cooling?'provider cooldown':'request budget');}
   diagnostics.calls[method]=(diagnostics.calls[method]??0)+1;
   const response=await fetcher(url,{method:'POST',redirect:'manual',headers:{'content-type':'application/json'},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(8500)}).catch(error=>{
     const category=rpcFailure(error);
     count(category==='other'?'transport':category);
     if(category==='other')throw Error('provider transport failure');
     throw error;
    });
   count(response.ok?'http-ok':([401,403,413,429].includes(response.status)?'http-'+response.status:response.status>=500?'http-5xx':'http-other'));
   return response;
  }
  let response=await request();
  if(name==='pinax'&&response.status===429){
   const delay=response.headers.get('retry-after');
   if(delay!==null&&/^\d+$/.test(delay)&&Number(delay)<=5){
    await response.body?.cancel().catch(()=>{});
    nextPinaxRequest=Math.max(nextPinaxRequest,Date.now()+Number(delay)*1000);
    response=await request();
   }
   if(response.status===429)cooling=true;
  }
  if(!response.ok){void response.body?.cancel().catch(()=>{});throw Error(response.status===413?'RPC response too large':response.status===403?'provider unavailable HTTP 403':response.status===429?'provider unavailable HTTP 429':'provider unavailable');}
  const nftLogQuery=method==='eth_getLogs'&&Array.isArray((params[0] as {topics?:unknown[]})?.topics)&&(params[0] as {topics:unknown[]}).topics.length===4;
  // One dense mint block can exceed 4 MB including receipt metadata.
  const singleBlock=method==='eth_getBlockReceipts'&&params.length===1&&typeof params[0]==='string'&&/^0x[0-9a-f]+$/i.test(params[0]);
  const body=safeObject(JSON.parse(await boundedBody(response,nftLogQuery||singleBlock?7_500_000:4_000_000).catch(error=>{count(rpcFailure(error));throw error;})));
  if(body.error){
   const error=safeObject(body.error),message=typeof error.message==='string'?error.message:'';
   count(error.code===-32601?'rpc-method-unavailable':/limit|too many|too large/i.test(message)?'rpc-limit':'rpc-error');
   if(error.code===-32601)throw Error('unsupported RPC method');
   if(/rate.limit|too many requests/i.test(message))throw Error('provider unavailable HTTP 429');
  }
  if(body.id!==1||body.jsonrpc!=='2.0'||body.error||!Object.hasOwn(body,'result'))throw Error('invalid RPC response');
  return body.result;
 }};
}
// Catch-up work uses the public archive with its existing request pacing.
export function archiveProvider(fetcher:typeof fetch=fetch){
 const end=Date.now()+36_000;
 let calls=40;
 return {...rpcProvider('pinax',archive,defaultLogCap,fetcher,()=>Date.now()<end&&calls-->0,()=>true),salesLogCap};
}
export function chainProviders(alchemy?:string,fetcher:typeof fetch=fetch){
 let budget=42;const deadline=Date.now()+65_000,permit=()=>--budget>=0&&Date.now()<deadline;
 const native=rpcProvider('robinhood',main,defaultLogCap,fetcher,permit);
 // A definite native transport denial makes its reserved calls unusable. The
 // surviving endpoint may use the remainder of the same 42-call allowance.
 const nativeThrottled=()=>Boolean(native.diagnostics?.outcomes['http-429']||native.diagnostics?.outcomes['http-403']);
 return [{...native,salesLogCap},{...rpcProvider('pinax',archive,defaultLogCap,fetcher,permit,nativeThrottled),salesLogCap},
  ...(/^[\w-]{12,128}$/.test(alchemy??'')?[rpcProvider('alchemy','https://robinhood-mainnet.g.alchemy.com/v2/'+alchemy,10,fetcher,permit)]:[])];
}
type Evidence={projectId:string;contract:string;orderHash:string;tx:string;block:number;blockHash:string;timestamp:number;tokenId:string;asset:Asset;amount:string;buyer:string;seller:string};
type AssetAmounts=Partial<Record<Asset,string>>;
type Totals={sales:number;volume:AssetAmounts};
type RoyaltyProof={tx:string;orderHash:string;block:number;timestamp:number;amount:string;asset:Asset;recipient:string;blockHash:string;tokenId:string};
type State={version:2;attempt:number;after:number;hash:string;verifiedAt:number|null;lagBlocks:number|null;sales:Record<string,Totals>;
  royalties:AssetAmounts;royaltyCount:number;unproven:number;unclassified:number;pending:Evidence[];latest:Evidence[];lastPage:string|null};
const empty=():State=>({version:2,attempt:0,after:forwardAnchor.block,hash:forwardAnchor.hash,verifiedAt:null,lagBlocks:null,sales:{},
  royalties:{},royaltyCount:0,unproven:0,unclassified:0,pending:[],latest:[],lastPage:null});
function checked(s:State){
 if(s?.version!==2||!Number.isSafeInteger(s.after)||s.after<forwardAnchor.block||!txPattern.test(s.hash)||
   !Array.isArray(s.pending)||!Array.isArray(s.latest)||!s.sales||!s.royalties)throw Error('invalid forward checkpoint');
 return s;
}
function add(amounts:AssetAmounts,asset:Asset,amount:string){amounts[asset]=(BigInt(amounts[asset]??'0')+BigInt(amount)).toString();}
export function batchCandidates(values:unknown,from:number,to:number){
 if(!Array.isArray(values)||values.length>=1000)throw Error('uncertain log coverage');
 const byHash=new Map<string,{block:number;hash:string;blockHash:string;contracts:Set<string>;fills:Set<string>}>();
 for(const raw of values){
  const l=safeObject(raw),block=typeof l.blockNumber==='string'&&/^0x[0-9a-f]+$/i.test(l.blockNumber)?Number(l.blockNumber):NaN;
  if(l.removed===true||l.address!==SEAPORT||!Array.isArray(l.topics)||l.topics[0]!==FULFILL||
   typeof l.data!=='string'||!/^0x(?:[a-f0-9]{64}){8,512}$/i.test(l.data)||!Number.isSafeInteger(block)||block<from||block>to||
   typeof l.transactionHash!=='string'||!txPattern.test(l.transactionHash)||typeof l.blockHash!=='string'||!txPattern.test(l.blockHash))throw Error('invalid chain log');
  const words=l.data.toLowerCase().slice(2).match(/.{64}/g)??[];
  const contracts=[...new Set(words.filter(w=>/^0{24}[0-9a-f]{40}$/.test(w)).map(w=>'0x'+w.slice(24)).filter(w=>pins.has(w)))];
  if(!contracts.length)continue;
  const hash=l.transactionHash.toLowerCase(),blockHash=l.blockHash.toLowerCase();
  const entry=byHash.get(hash)??{block,hash,blockHash,contracts:new Set<string>(),fills:new Set<string>()};
  if(entry.block!==block||entry.blockHash!==blockHash)throw Error('inconsistent chain log');
  for(const c of contracts)entry.contracts.add(c);
  entry.fills.add(JSON.stringify([l.topics,l.data]).toLowerCase());
  byHash.set(hash,entry);
 }
 if(byHash.size>maxReceipts)throw Error('range exceeds receipt budget');
 return [...byHash.values()];
}
async function canonical(provider:ChainProvider,height:number,expected?:string){
 const block=parseBlock(await provider.rpc('eth_getBlockByNumber',[tag(height),false]));
 if(block.number!==height||(expected&&block.hash!==expected))throw Error('canonical block mismatch');
 return block;
}
export async function verifyBatch(provider:ChainProvider,after:number|null,window=salesLogCap,afterHash?:string){
 const previous=Math.max(after??forwardAnchor.block,forwardAnchor.block);
 if(!Number.isSafeInteger(previous)||!Number.isSafeInteger(window)||window<1)throw Error('invalid checkpoint');
 const [chain,final,anchor]=await Promise.all([provider.rpc('eth_chainId',[]),provider.rpc('eth_getBlockByNumber',['finalized',false]),
   canonical(provider,forwardAnchor.block,forwardAnchor.hash)]);
 if(chain!==tag(id)||anchor.timestamp!==forwardAnchor.timestamp)throw Error('wrong chain or anchor');
 const tip=parseBlock(final),from=previous+1,to=Math.min(tip.number,previous+Math.min(window,provider.salesLogCap??provider.logCap));
 if(tip.number<previous)throw Error('provider behind checkpoint');
 if(previous!==anchor.number&&afterHash)await canonical(provider,previous,afterHash);
 if(from>to)return {from,to:previous,hash:afterHash??anchor.hash,finalized:tip.number,unclassified:0,rows:[] as Evidence[]};
 const logs=await provider.rpc('eth_getLogs',[{address:SEAPORT,topics:[FULFILL],fromBlock:tag(from),toBlock:tag(to)}]);
 const candidates=batchCandidates(logs,from,to).sort((a,b)=>a.block-b.block);
 // Allow room for a receipt and canonical header per sale plus the seam.
 // Only checkpoint complete blocks. A dense first block must remain atomic.
 const boundary=candidates[9]?.block;
 const through=boundary===undefined?to:Math.max(from,boundary-1);
 const all=candidates.filter(item=>item.block<=through),rows:Evidence[]=[];let unclassified=0;
 const blocks=new Map<number,ReturnType<typeof parseBlock>>([[tip.number,tip]]);
 for(const item of all){
  const receipt=await provider.rpc('eth_getTransactionReceipt',[item.hash]),shape=safeObject(receipt);
  if(shape.blockHash!==item.blockHash||shape.blockNumber!==tag(item.block)||shape.transactionHash!==item.hash||shape.status!=='0x1')throw Error('receipt log mismatch');
  if(!Array.isArray(shape.logs))throw Error('missing receipt logs');
  const received=new Set<string>();
  for(const raw of shape.logs){
   const l=safeObject(raw);
   if(l.removed===true||(l.transactionHash!==undefined&&l.transactionHash!==item.hash)||(l.blockHash!==undefined&&l.blockHash!==item.blockHash))throw Error('receipt log mismatch');
   if(typeof l.address==='string'&&l.address.toLowerCase()===SEAPORT)received.add(JSON.stringify([l.topics,l.data]).toLowerCase());
  }
  if([...item.fills].some(fill=>!received.has(fill)))throw Error('receipt omits candidate log');
  const block=blocks.get(item.block)??await canonical(provider,item.block,item.blockHash);
  if(block.hash!==item.blockHash)throw Error('receipt not canonical');
  blocks.set(item.block,block);
  try{
   const sales=marketSalesFromReceipt(receipt,item.hash).filter(s=>item.contracts.has(s.contract));
   if(!sales.length)unclassified++;
   for(const sale of sales)rows.push({projectId:pins.get(sale.contract)!,contract:sale.contract,orderHash:sale.orderHash,tx:item.hash,
     block:item.block,blockHash:block.hash,timestamp:block.timestamp,tokenId:sale.tokenId.toString(),asset:sale.asset,
     amount:sale.price.toString(),seller:sale.seller,buyer:sale.buyer});
  }catch(error){
   if(!(error instanceof InputError)||error.status!==422)throw error;
   unclassified++;
  }
 }
 const end=blocks.get(through)??await canonical(provider,through);
 return {from,to:through,hash:end.hash,finalized:tip.number,unclassified,rows};
}
export async function collectChainBatch(providers:ChainProvider[],after:number|null,afterHash?:string){
 for(const p of providers){
  for(const width of new Set([salesLogCap,8192,4096,512,32,1].map(n=>Math.min(n,p.salesLogCap??p.logCap)))){
   try{return {...await verifyBatch(p,after,width,afterHash),provider:p.name};}catch(error){
    // Smaller ranges cannot fix a throttle or a denied endpoint. Reserve
    // the remaining shared calls for the next independent provider.
    if(providerUnavailable(error)&&!String((error as Error)?.message).includes('range exceeds receipt budget'))break;
   }
  }
 }
 return null;
}
async function checkPending(row:Evidence,providers:ChainProvider[]){
 for(const p of providers){
  try{
   if(await p.rpc('eth_chainId',[])!==tag(id))continue;
   await canonical(p,forwardAnchor.block,forwardAnchor.hash);
   const receipt=await p.rpc('eth_getTransactionReceipt',[row.tx]);
   const mined=safeObject(receipt);
   if(mined.status!=='0x1'||mined.blockNumber!==tag(row.block)||mined.blockHash!==row.blockHash||mined.transactionHash!==row.tx)continue;
   await canonical(p,row.block,row.blockHash);
   const sale=marketSaleFromReceipt(receipt,row.tx,GENESIS_CONTRACT);
   if(sale.block!==row.block||sale.blockHash!==row.blockHash||sale.tokenId.toString()!==row.tokenId||sale.price.toString()!==row.amount)continue;
   const proof=await royaltyForGenesisSale(row.tx,sale,p.rpc);
   return {status:'verified' as const,proof:{tx:row.tx,orderHash:row.orderHash,block:proof.block,timestamp:proof.timestamp,amount:proof.amount,asset:proof.asset,recipient:proof.recipient,blockHash:proof.blockHash,tokenId:proof.tokenId}};
  }catch(error){
   if(error instanceof InputError&&error.status===422)return {status:'unproven' as const};
   // A missing trace or archive read is an outage. Keep the sale in the retry queue.
  }
 }
 return {status:'pending' as const};
}
export async function refreshChainShadow(bucket:R2Bucket|undefined,providers:ChainProvider[],now=Date.now()){
 if(!bucket)return {status:'not-configured'};
 const current=await bucket.get(bucketKey),s=current?checked(await current.json<State>()):empty();
 if(now-s.attempt<interval)return {status:s.verifiedAt===s.attempt?'recent':'unverified',through:s.after};
 const claim=await bucket.put(bucketKey,JSON.stringify({...s,attempt:now}),{onlyIf:current?{etagMatches:current.etag}:{etagDoesNotMatch:'*'}});
 if(!claim)return {status:'unverified',through:s.after};
 const draining=s.pending.length>1000;
 const batch=draining?{provider:'royalty-retry',from:s.after+1,to:s.after,hash:s.hash,finalized:s.after+(s.lagBlocks??0),unclassified:0,rows:[] as Evidence[]}:
   await collectChainBatch(providers,s.after,s.hash);
 if(!batch)return {status:'unavailable',through:s.after,diagnostics:Object.fromEntries(
  providers.filter(p=>p.diagnostics&&['robinhood','pinax','alchemy'].includes(p.name)).map(p=>[p.name,p.diagnostics]))};
 const proofs:RoyaltyProof[]=[],unproven:{tx:string;orderHash:string;tokenId:string}[]=[];
 // Process the oldest queued sale first; unavailable providers do not turn a missing receipt into zero royalties.
 const queue=[...s.pending,...batch.rows.filter(row=>row.contract===GENESIS_CONTRACT)];
 const selected=queue.splice(0,2);
 for(const row of selected){
  const check=await checkPending(row,providers);
  if(check.status==='pending')queue.push(row);
  else if(check.status==='unproven')unproven.push({tx:row.tx,orderHash:row.orderHash,tokenId:row.tokenId});
  else proofs.push(check.proof);
 }
 // Keep the queue bounded without silently evicting receipts or committing an incomplete interval.
 if(queue.length>1000+maxReceipts*48)throw Error('royalty queue exceeds batch capacity');
 for(const row of batch.rows){
  const total=s.sales[row.projectId]??={sales:0,volume:{}};
  total.sales++;add(total.volume,row.asset,row.amount);
 }
 for(const proof of proofs)add(s.royalties,proof.asset,proof.amount);
 // Append evidence before the conditional checkpoint. Only linked pages are committed.
 const page=(batch.rows.length||proofs.length||unproven.length)?prefix+'pages/'+batch.to+'-'+crypto.randomUUID()+'.json':null;
 if(page)await bucket.put(page,JSON.stringify({previous:s.lastPage,from:batch.from,through:batch.to,blockHash:batch.hash,sales:batch.rows,proofs,unproven}));
 const lagBlocks=batch.finalized-batch.to;
 const next:State={...s,attempt:now,after:batch.to,hash:batch.hash,verifiedAt:draining?s.verifiedAt:now,lagBlocks,
  royaltyCount:s.royaltyCount+proofs.length,unproven:s.unproven+unproven.length,unclassified:s.unclassified+batch.unclassified,pending:queue,
  latest:[...s.latest,...batch.rows].slice(-32),lastPage:page??s.lastPage};
 const saved=await bucket.put(bucketKey,JSON.stringify(next),{onlyIf:{etagMatches:claim.etag}});
 return saved?{status:draining?'royalty-backlog':'observed',provider:batch.provider,from:batch.from,through:batch.to,finalized:batch.finalized,lagBlocks,
  advanced:Math.max(0,batch.to-batch.from+1),indexed:batch.rows.length,confirmedRoyalties:proofs.length,pendingRoyalties:queue.length}:
  {status:'unavailable',through:s.after};
}
export async function readForwardChainMarket(bucket:R2Bucket|undefined,now=Date.now()){
 const object=await bucket?.get(bucketKey);
 if(!object)return null;
 const s=checked(await object.json<State>());
 return {anchor:forwardAnchor,source:'Finalized single-item Seaport orders on Robinhood Chain',trackedContracts:pins.size,openSeaSaleFeeds:approvedMarkets.length,from:forwardAnchor.block+1,through:s.after,
  asOf:s.verifiedAt,lastAttempt:s.attempt,lagBlocks:s.lagBlocks,status:s.verifiedAt===null?'initializing':s.attempt!==s.verifiedAt?'unverified':now-s.verifiedAt>30*60_000?'stale':'observed',
  collections:s.sales,unclassifiedSettlementTransactions:s.unclassified,latest:s.latest,genesisRoyalties:{confirmed:s.royaltyCount,amounts:s.royalties,unproven:s.unproven,pending:s.pending.length}};
}
export async function readChainHealth(bucket:R2Bucket|undefined){
 const s=await readForwardChainMarket(bucket);
 if(!s)return null;
 return {through:s.through,at:s.asOf,lagBlocks:s.lagBlocks,count:Object.values(s.collections).reduce((n,c)=>n+c.sales,0)};
}
