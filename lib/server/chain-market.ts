import {approvedMarkets,safeObject} from '../market-intelligence';
import {marketSaleFromReceipt,SEAPORT,FULFILL} from './lammb-royalties';
import {boundedBody} from './bounded-market-body';
import {parseBlock,tag,txPattern} from './lammb-rpc';
import {InputError} from '../submission-validation';

const main='https://rpc.mainnet.chain.robinhood.com';
const archive='https://robinhood.rpc.pinax.network';
const bucketKey='intelligence/chain-shadow-v1.json';
const maxBlocks=8192, maxReceipts=24, interval=12*60_000;
const pins=new Map(approvedMarkets.map(p=>[p.contract,p.projectId] as [string,string]));
const id=4663;
type Method='eth_chainId'|'eth_getBlockByNumber'|'eth_getLogs'|'eth_getTransactionReceipt'|'eth_getBlockReceipts';
type Rpc=(method:Method,params:unknown[])=>Promise<unknown>;
export type ChainProvider={name:string;rpc:Rpc;logCap:number};
export function rpcProvider(name:string,url:string,logCap:number,fetcher:typeof fetch=fetch,permit=()=>true):ChainProvider {
 let remaining=32;
 return {name,logCap,async rpc(method,params){
  if(remaining--<=0||!permit())throw Error('request budget');
  const response=await fetcher(url,{method:'POST',redirect:'manual',headers:{'content-type':'application/json'},
   body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(8500)});
  if(!response.ok){void response.body?.cancel().catch(()=>{});throw Error(response.status===413?'RPC response too large':'provider unavailable');}
  const body=safeObject(JSON.parse(await boundedBody(response,4_000_000)));
  if(body.id!==1||body.jsonrpc!=='2.0'||body.error||!Object.hasOwn(body,'result'))throw Error('invalid RPC response');
  return body.result;
 }};
}
export function chainProviders(alchemy?:string,fetcher:typeof fetch=fetch){
 let budget=42;const deadline=Date.now()+65_000,permit=()=>--budget>=0&&Date.now()<deadline;
 return [rpcProvider('robinhood',main,maxBlocks,fetcher,permit),rpcProvider('pinax',archive,maxBlocks,fetcher,permit),
  ...(/^[\w-]{12,128}$/.test(alchemy??'')?[rpcProvider('alchemy','https://robinhood-mainnet.g.alchemy.com/v2/'+alchemy,10,fetcher,permit)]:[])];
}
type Evidence={projectId:string;tx:string;block:number;tokenId:string;asset:'ETH'|'WETH';amount:string};
export function batchCandidates(values:unknown,from:number,to:number){
 if(!Array.isArray(values)||values.length>=1000)throw Error('uncertain log coverage');
 const byHash=new Map<string,{block:number;hash:string;blockHash:string;contracts:Set<string>}>();
 for(const raw of values){
  const l=safeObject(raw),block=typeof l.blockNumber==='string'&&/^0x[0-9a-f]+$/i.test(l.blockNumber)?Number(l.blockNumber):NaN;
  if(l.removed===true||l.address!==SEAPORT||!Array.isArray(l.topics)||l.topics[0]!==FULFILL||
   typeof l.data!=='string'||!/^0x(?:[a-f0-9]{64}){8,512}$/i.test(l.data)||!Number.isSafeInteger(block)||block<from||block>to||
   typeof l.transactionHash!=='string'||!txPattern.test(l.transactionHash)||typeof l.blockHash!=='string'||!txPattern.test(l.blockHash))throw Error('invalid chain log');
  const words=l.data.toLowerCase().slice(2).match(/.{64}/g)??[];
  const contracts=[...new Set(words.filter(w=>/^0{24}[0-9a-f]{40}$/.test(w)).map(w=>'0x'+w.slice(24)).filter(w=>pins.has(w)))];
  if(!contracts.length)continue;
  const hash=l.transactionHash.toLowerCase(),blockHash=l.blockHash.toLowerCase();
  const entry=byHash.get(hash)??{block,hash,blockHash,contracts:new Set<string>()};
  if(entry.block!==block||entry.blockHash!==blockHash)throw Error('inconsistent chain log');
  for(const c of contracts)entry.contracts.add(c);
  byHash.set(hash,entry);
 }
 if(byHash.size>maxReceipts)throw Error('range exceeds receipt budget');
 return [...byHash.values()];
}
export async function verifyBatch(provider:ChainProvider,after:number|null,window=maxBlocks){
 const [chain,final]=await Promise.all([provider.rpc('eth_chainId',[]),provider.rpc('eth_getBlockByNumber',['finalized',false])]);
 if(chain!==tag(id))throw Error('wrong chain');
 const tip=parseBlock(final),span=Math.min(window,provider.logCap);
 const from=after===null?Math.max(1,tip.number-maxBlocks+1):after+1;
 if(from>tip.number)return {from,to:from-1,finalized:tip.number,rows:[] as Evidence[]};
 const to=Math.min(tip.number,from+span-1);
 const logs=await provider.rpc('eth_getLogs',[{address:SEAPORT,topics:[FULFILL],fromBlock:tag(from),toBlock:tag(to)}]);
 const all=batchCandidates(logs,from,to),rows:Evidence[]=[];
 for(const item of all){
  const receipt=await provider.rpc('eth_getTransactionReceipt',[item.hash]),shape=safeObject(receipt);
  if(shape.blockHash!==item.blockHash||shape.blockNumber!==tag(item.block))throw Error('receipt log mismatch');
  for(const contract of item.contracts){
   try{
    const sale=marketSaleFromReceipt(receipt,item.hash,contract);
    if(sale.asset==='ETH'||sale.asset==='WETH')rows.push({projectId:pins.get(contract)!,tx:item.hash,block:item.block,tokenId:sale.tokenId.toString(),asset:sale.asset,amount:sale.price.toString()});
   }catch(error){if(!(error instanceof InputError)||error.status!==422)throw error;}
  }
 }
 return {from,to,finalized:tip.number,rows};
}
export async function collectChainBatch(providers:ChainProvider[],after:number|null){
 for(const p of providers){
  for(const width of [maxBlocks,4096,512]){
   try{return {...await verifyBatch(p,after,width),provider:p.name};}catch{/* no cursor movement until complete */}
  }
 }
 return null;
}
type State={version:1;attempt:number;after:number|null;verifiedAt?:number;lagBlocks?:number;rows:Evidence[]};
export async function refreshChainShadow(bucket:R2Bucket|undefined,providers:ChainProvider[],now=Date.now()){
 if(!bucket)return {status:'not-configured'};
 const current=await bucket.get(bucketKey),s=current?await current.json<State>():{version:1 as const,attempt:0,after:null,rows:[]};
 if(s.version!==1||!Array.isArray(s.rows)||s.rows.length>4096||!(s.after===null||Number.isSafeInteger(s.after)))throw Error('invalid chain index state');
 if(now-s.attempt<interval)return {status:s.verifiedAt===s.attempt&&s.after!==null?'recent':'unverified',through:s.after,cached:s.rows.length};
 const claim=await bucket.put(bucketKey,JSON.stringify({...s,attempt:now}),{onlyIf:current?{etagMatches:current.etag}:{etagDoesNotMatch:'*'}});
 if(!claim)return {status:s.verifiedAt===s.attempt&&s.after!==null?'recent':'unverified',through:s.after,cached:s.rows.length};
 const batch=await collectChainBatch(providers,s.after);
 if(!batch)return {status:'unavailable',through:s.after,cached:s.rows.length};
 const rows=[...new Map([...s.rows,...batch.rows].map(r=>[r.tx+':'+r.projectId+':'+r.tokenId,r])).values()].slice(-4096);
 const saved=await bucket.put(bucketKey,JSON.stringify({version:1,attempt:now,after:batch.to,verifiedAt:now,lagBlocks:Math.max(0,batch.finalized-batch.to),rows}),{onlyIf:{etagMatches:claim.etag}});
 return saved?{status:'observed',provider:batch.provider,from:batch.from,through:batch.to,finalized:batch.finalized,lagBlocks:Math.max(0,batch.finalized-batch.to),advanced:Math.max(0,batch.to-batch.from+1),indexed:batch.rows.length,cached:rows.length}:{status:'unavailable',through:s.after,cached:s.rows.length};
}

export async function readChainHealth(bucket:R2Bucket|undefined){
 const row=await bucket?.get(bucketKey),state=await row?.json<State>();
 if(!state||state.version!==1||!Array.isArray(state.rows)||state.rows.length>4096)return null;
 return {through:Number.isSafeInteger(state.after)?state.after:null,at:Number.isSafeInteger(state.verifiedAt)?state.verifiedAt!:null,
   lagBlocks:Number.isSafeInteger(state.lagBlocks)?state.lagBlocks!:null,count:state.rows.length};
}
