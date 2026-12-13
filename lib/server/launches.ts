import {endpoints,activityClient} from './nft-window';
import {forwardAnchor} from './forward-anchor';
const factory='0x7ed598bcef8bd9edd8c97a195c6d13f40801ec7e';
const issuance='0x8d4aad4953d0ca700d468f3753aa14432d1b35b43ec6409f051fb6aa43a89607';
const hex=(n:number)=>'0x'+n.toString(16);
type Head={number:string;hash:string;timestamp:string};
type Log={address:string;data:string;topics:string[];removed:boolean;transactionHash:string;blockHash:string;blockNumber:string;logIndex:string};
function check(ok:unknown):asserts ok{if(!ok)throw Error('Unverified factory data')}
const hash=(s:string)=>/^0x[0-9a-f]{64}$/.test(s);
function decode(rows:Log[],from:number,to:number){
 check(Array.isArray(rows)&&rows.length<1000);
 return rows.map(l=>{
  const n=Number(l.blockNumber),index=Number(l.logIndex);
  check(Number.isSafeInteger(n)&&n>=from&&n<=to&&Number.isSafeInteger(index)&&index>=0&&l.removed===false&&l.address===factory&&l.topics.length===4&&l.topics.every(hash)&&l.topics[0]===issuance&&hash(l.blockHash)&&hash(l.transactionHash)&&/^0x0{24}[a-f0-9]{40}$/.test(l.topics[1])&&/^0x0{24}[a-f0-9]{168}$/.test(l.data));
  const address='0x'+l.topics[1].slice(-40);
  check(BigInt(address)>BigInt(0));
  return {n,index,address,quote:'0x'+l.data.slice(26,66),tx:l.transactionHash,blockHash:l.blockHash,topics:l.topics,data:l.data};
 }).sort((a,b)=>b.n-a.n||b.index-a.index);
}
async function read(){
 const rpc=activityClient();
 const heads=await Promise.all(endpoints.map(async u=>{
  const [chain,head,anchor]=await Promise.all([rpc<string>(u,'eth_chainId',[]),rpc<Head>(u,'eth_getBlockByNumber',['finalized',false]),rpc<Head>(u,'eth_getBlockByNumber',[hex(forwardAnchor.block),false])]);
  check(chain===hex(4663)&&anchor.number===hex(forwardAnchor.block)&&anchor.hash===forwardAnchor.hash&&Number.isSafeInteger(Number(head.number)));
  return Number(head.number);
 }));
 const through=Math.min(...heads),from=through-8191;
 check(from>forwardAnchor.block);
 const [a,b]=await Promise.all(endpoints.map(async u=>{
  const [head,first,logs]=await Promise.all([rpc<Head>(u,'eth_getBlockByNumber',[hex(through),false]),rpc<Head>(u,'eth_getBlockByNumber',[hex(from),false]),rpc<Log[]>(u,'eth_getLogs',[{address:factory,topics:[issuance],fromBlock:hex(from),toBlock:hex(through)}])]);
  const at=Number(head.timestamp)*1000;
  check(head.number===hex(through)&&first.number===hex(from)&&hash(head.hash)&&hash(first.hash)&&Number.isSafeInteger(at)&&at<=Date.now()&&at>Date.now()-3600000);
  return {head:head.hash,start:first.hash,at,rows:decode(logs,from,through)};
 }));
 check(JSON.stringify(a)===JSON.stringify(b)&&new Set(a.rows.map(r=>r.address)).size===a.rows.length);
 const recent=await Promise.all(a.rows.slice(0,8).map(async r=>{
  const [x,y]=await Promise.all(endpoints.map(u=>rpc<Head>(u,'eth_getBlockByNumber',[hex(r.n),false])));
  const at=Number(x.timestamp)*1000;
  check(x.hash===r.blockHash&&y.hash===x.hash&&x.number===hex(r.n)&&y.number===x.number&&x.timestamp===y.timestamp&&Number.isSafeInteger(at)&&at<=a.at&&at>forwardAnchor.timestamp*1000);
  let name:string|undefined;
  try{
   const value=await rpc<string>(endpoints[1],'eth_call',[{to:r.address,data:'0x06fdde03'},hex(r.n)]);
   if(/^0x[a-f0-9]{192,256}$/.test(value)&&Number('0x'+value.slice(2,66))===32){
    const len=Number('0x'+value.slice(66,130));
    if(len>0&&len<=48&&value.length>=130+len*2){
     const text=String.fromCharCode(...value.slice(130,130+2*len).match(/../g)!.map(v=>parseInt(v,16))).trim();
     if(/^[a-z0-9][a-z0-9 _+!'&()-]{0,47}$/i.test(text)&&!/outskirts|sentinel/i.test(text))name=text;
    }
   }
  }catch{}
  return {name:name||r.address.slice(0,10)+"…",address:r.address,quote:r.quote,facts:[{kind:'launch' as const,at,tx:r.tx,block:r.n}]};
 }));
 return {recent,through,tip:through,checked:Date.now(),from,at:a.at};
}
let cached:Awaited<ReturnType<typeof read>>|undefined,pending:ReturnType<typeof read>|undefined,retry=0;
export async function launches(){
 const now=Date.now();
 if(cached&&now-cached.checked<300000&&now-cached.at<3600000)return cached;
 if(pending)return pending;
 if(now<retry)throw Error('Backing off');
 retry=now+60000;
 pending=read().then(value=>cached=value).finally(()=>{pending=undefined});
 return pending;
}
