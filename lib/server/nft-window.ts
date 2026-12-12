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
export async function rpc<T>(url:string,method:string,params:unknown[]):Promise<T>{
 const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},redirect:'error',body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('RPC '+r.status);
 const j=await r.json() as {result:T;error?:unknown};
 if(j.error||j.result==null)throw Error('Unavailable '+method);
 return j.result;
}
export async function scan():Promise<WindowData>{
 const heads=await Promise.all(endpoints.map(async url=>{
  const [id,head]=await Promise.all([rpc<string>(url,'eth_chainId',[]),rpc<Block>(url,'eth_getBlockByNumber',['finalized',false])]);
  if(id!==hex(4663)||!Number.isSafeInteger(Number(head.number))||!hash(head.hash))throw Error('Invalid chain');
  return Number(head.number);
 }));
 const through=Math.min(...heads),from=through-4095;
 if(from<=130438240)throw Error('Invalid interval');
 const [a,b]=await Promise.all(endpoints.map(async url=>{
  const [first,last,logs]=await Promise.all([rpc<Block>(url,'eth_getBlockByNumber',[hex(from),false]),rpc<Block>(url,'eth_getBlockByNumber',[hex(through),false]),
    rpc<Log[]>(url,'eth_getLogs',[{fromBlock:hex(from),toBlock:hex(through),topics:[sig,null,null,null]}])]);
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
