import {ActivityRateLimit} from './activity-cache';
import {rpcProvider,rpcFailure} from './chain-market';
import {publicMintBatchRpc} from './lammb-rpc';
import {forwardAnchor} from './forward-anchor';
// Read only. Compare both providers over the same finalized interval.
export const endpoints=['https://rpc.mainnet.chain.robinhood.com','https://robinhood.rpc.pinax.network'];
const sig='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const zero='0x'+'0'.repeat(64);
const hex=(n:number)=>'0x'+n.toString(16);
const hash=(x:string)=>/^0x[0-9a-f]{64}$/.test(x);
type Log={topics:string[];data:string;blockNumber:string;blockHash:string;transactionHash:string;address:string;logIndex:string;removed:boolean};
type Block={number:string;timestamp:string;hash:string};
type Row={contract:string;transactions:number;mints:number;transfers:number;recipients:number;last:number;tx:string};
export type Evidence={contract:string;block:number;tx:string;kind:'mint'|'transfer'};
export type WindowData={chainId?:4663;evidence?:Evidence[];from:number;through:number;at:number;start:number;checked:number;rows:Row[]};
export function cleanLogs(logs:Log[],from:number,to:number){
 if(!Array.isArray(logs)||logs.length>=10000)throw Error('Log window unavailable');
 const ids=new Set<string>();
 return logs.map(l=>{
  const n=Number(l.blockNumber),id=l.blockHash+':'+l.logIndex;
  if(!Number.isSafeInteger(n)||n<from||n>to||l.removed!==false||!hash(l.blockHash)||!hash(l.transactionHash)||!/^0x[0-9a-f]+$/.test(l.logIndex)||ids.has(id)||
   !/^0x[a-f0-9]{40}$/.test(l.address)||l.topics.length!==4||l.topics[0]!==sig||l.data!=='0x'||!l.topics.every(hash)||
   !l.topics.slice(1,3).every(t=>/^0x0{24}/.test(t)))throw Error('Bad transfer');
  ids.add(id);
  return [l.blockNumber,l.blockHash,l.logIndex,l.transactionHash,l.address,...l.topics.slice(1)].join(':');
 }).sort();
}
export function summarize(a:string[],b:string[]){
 if(!a.length||a.length!==b.length||a.some((v,i)=>v!==b[i]))throw Error('No matching activity window');
 const groups=new Map<string,{row:Row;txs:Set<string>;to:Set<string>}>();
 for(const s of a){
  const [block,,,tx,contract,from,to]=s.split(':');
  if(to===zero||from===to)continue;
  let g=groups.get(contract);
  if(!g){g={row:{contract,transactions:0,mints:0,transfers:0,recipients:0,last:0,tx},txs:new Set(),to:new Set()};groups.set(contract,g);}
  const r=g.row;
  g.txs.add(tx);g.to.add(to);r.transactions=g.txs.size;r.recipients=g.to.size;
  if(from===zero)r.mints++;else r.transfers++;
  if(Number(block)>r.last){r.last=Number(block);r.tx=tx;}
 }
 return [...groups.values()].map(g=>g.row).sort((a,b)=>b.transactions-a.transactions||b.recipients-a.recipients||b.last-a.last||a.contract.localeCompare(b.contract));
}
// Derive evidence only after both providers have returned the same canonical log list.
export function verifiedActivity(a:string[],b:string[]){
 const rows=summarize(a,b);
 const seen=new Set<string>(),evidence:Evidence[]=[];
 for(const line of a){
  const [block,,,tx,contract,from,to]=line.split(':');
  if(to===zero||from===to)continue;
  const kind=from===zero?'mint':'transfer',key=contract+tx+kind;
  if(seen.has(key))continue;
  seen.add(key);evidence.push({contract,tx,block:Number(block),kind});
 }
 return {chainId:4663 as const,rows,evidence:evidence.sort((x,y)=>y.block-x.block)};
}
// A separate budget and Pinax pacing queue for each scan. The chain client
// rejects redirects explicitly, including on Workers without redirect:error.
class ActivityFailure extends Error {}
export function activityUnavailable(error:unknown){
 if(error instanceof ActivityRateLimit){
  const seconds=Math.max(1,Math.ceil((error.until-Date.now())/1000));
  return Response.json({status:'unavailable',reason:'rate-limited',retryAt:error.until},
    {status:503,headers:{'Cache-Control':'no-store','Retry-After':String(seconds)}});
 }
 const reason=error instanceof ActivityFailure?error.message:error instanceof Error&&error.message==='Backing off'?'cooldown':'unverified';
 return Response.json({status:'unavailable',reason},{status:503,headers:{'Cache-Control':'no-store'}});
}
export function activityClient(fetcher:typeof fetch=fetch){
 const pinax=rpcProvider('pinax',endpoints[1],8192,fetcher);
 const deadline=AbortSignal.timeout(18000);
 let next=0;
 // The public node limits bursts. Send one request per dependent stage.
 const paced:typeof fetch=async(input,init)=>{
  const delay=next-Date.now();
  if(delay>0)await new Promise(resolve=>setTimeout(resolve,delay));
  deadline.throwIfAborted();
  next=Date.now()+1250;
  return fetcher(input,init);
 };
 const native=publicMintBatchRpc(endpoints[0],deadline,paced,'activity');
 return async function rpc<T>(url:string,method:'eth_chainId'|'eth_getBlockByNumber'|'eth_getLogs'|'eth_call',params:unknown[]):Promise<T>{
  if(!endpoints.includes(url))throw Error('Unknown provider');
  const official=url===endpoints[0];
  try{
   const result=await (official?native(method,params):pinax.rpc(method,params));
   if(result==null)throw Error('invalid RPC response');
   return result as T;
  }catch(error){
   const reason=error instanceof Error&&/^http-(403|429|5\d\d)$/.test(error.message)?error.message:rpcFailure(error);
   throw new ActivityFailure((official?'robinhood-':'pinax-')+reason);
  }
 };
}
export async function scan():Promise<WindowData>{
 const rpc=activityClient();
 const tip=await rpc<Block>(endpoints[1],'eth_getBlockByNumber',['finalized',false]);
 const through=Number(tip.number),from=through-4095;
 if(!Number.isSafeInteger(through)||from<=forwardAnchor.block||!hash(tip.hash))throw Error('Invalid interval');
 const [a,b]=await Promise.all(endpoints.map(async url=>{
  const [id,head,anchor,first,last,logs]=await Promise.all([rpc<string>(url,'eth_chainId',[]),
    url===endpoints[1]?tip:rpc<Block>(url,'eth_getBlockByNumber',['finalized',false]),
    rpc<Block>(url,'eth_getBlockByNumber',[hex(forwardAnchor.block),false]),
    rpc<Block>(url,'eth_getBlockByNumber',[hex(from),false]),rpc<Block>(url,'eth_getBlockByNumber',[hex(through),false]),
    rpc<Log[]>(url,'eth_getLogs',[{fromBlock:hex(from),toBlock:hex(through),topics:[sig,null,null,null]}])]);
  if(id!==hex(4663)||!Number.isSafeInteger(Number(head.number))||Number(head.number)<through||!hash(head.hash)||
    anchor.number!==hex(forwardAnchor.block)||anchor.hash!==forwardAnchor.hash||last.hash!==tip.hash||
    (Number(head.number)===through&&head.hash!==tip.hash))throw Error('Invalid chain');
  if(first.number!==hex(from)||last.number!==hex(through)||!hash(first.hash)||!hash(last.hash))throw Error('Unverified range');
  return {first,last,logs:cleanLogs(logs,from,through)};
 }));
 const start=Number(a.first.timestamp)*1000,at=Number(a.last.timestamp)*1000,checked=Date.now();
 if(a.first.hash!==b.first.hash||a.last.hash!==b.last.hash||a.first.timestamp!==b.first.timestamp||a.last.timestamp!==b.last.timestamp||
  !Number.isSafeInteger(start)||!Number.isSafeInteger(at)||start<=0||start>=at||at>checked||checked-at>=3600000)throw Error('Unverified or old interval');
 return {from,through,start,at,checked,...verifiedActivity(a.logs,b.logs)};
}
let cached:WindowData|undefined,loading:Promise<WindowData>|undefined,retry=0;
export async function nftWindow(){
 const now=Date.now();
 if(cached&&now-cached.checked<300000&&now-cached.at<3600000)return cached;
 if(loading)return loading;
 if(now<retry)throw Error('Backing off');
 retry=now+60000;
 loading=scan().then(r=>cached=r).finally(()=>{loading=undefined});
 return loading;
}
