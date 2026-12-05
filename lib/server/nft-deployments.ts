import type {ChainProvider} from './chain-market';
import {forwardAnchor} from './forward-anchor';
import type {Evidence} from './nft-discovery';
import {isAddress,parseBlock,quantity,safeNumber,tag,txPattern} from './lammb-rpc';

const ownerEvent='0x8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e0';
const seaEvent='0xd7aca75208b9be5ffc04c6a01922020ffd62b55e68e502e317f5344960279af8';
const zero='0x'+'0'.repeat(64);
const hash=(v:unknown):v is string=>typeof v==='string'&&txPattern.test(v);
const height=(v:unknown)=>safeNumber(quantity(v));
type Deployment=Extract<Evidence,{kind:'deployment'}>;

function deployment(block:number,blockHash:string,tx:string,index:number,contract:string,source:Deployment['source']):Deployment{
 return {id:['creation',blockHash,tx,contract].join(':'),block,blockHash,tx,index,contract,kind:'deployment',source};
}

// Constructors can emit no logs. Inspect the complete transaction list for one
// explicitly sampled block, selecting CREATE by a null recipient, never calldata.
async function sampleDirect(p:ChainProvider,n:number){
 const raw=await p.rpc('eth_getBlockByNumber',[tag(n),true]) as Record<string,unknown>;
 const header=parseBlock(raw),txs=raw.transactions;
 if(header.number!==n||!Array.isArray(txs)||txs.length>256)throw Error('invalid deployment sample');
 const rows:Deployment[]=[];
 for(const [index,t] of txs.entries()){
  if(!t||!hash(t.hash)||t.blockHash!==header.hash||height(t.blockNumber)!==n||height(t.transactionIndex)!==index||
   (t.to!==null&&!isAddress(t.to)&&t.to!=='0x0000000000000000000000000000000000000000'))throw Error('invalid sample transaction');
  if(t.to!==null)continue;
  const r=await p.rpc('eth_getTransactionReceipt',[t.hash]) as Record<string,unknown>;
  if(!r||r.transactionHash!==t.hash||r.blockHash!==header.hash||height(r.blockNumber)!==n||height(r.transactionIndex)!==index||r.to!==null)throw Error('invalid creation receipt');
  if(r.status==='0x0')continue;
  if(r.status!=='0x1'||!isAddress(r.contractAddress))throw Error('invalid creation address');
  rows.push(deployment(n,header.hash,t.hash,index,r.contractAddress.toLowerCase(),'direct-receipt'));
 }
 return {rows,hash:header.hash};
}

// A constructor-like event alone cannot identify the creator transaction.
function factoryFrame(trace:unknown,contract:string):'factory-create'|'factory-create2'|null{
 const pending=[trace];let count=0;
 while(pending.length){
  const frame=pending.pop() as Record<string,unknown>|undefined;
  if(!frame||typeof frame!=='object'||typeof frame.type!=='string'||++count>2048)throw Error('incomplete creation trace');
  if(frame.error)continue; // Reverted ancestors roll back all of their children.
  if((frame.type==='CREATE'||frame.type==='CREATE2')&&typeof frame.to==='string'&&frame.to.toLowerCase()===contract)
   return frame.type==='CREATE'?'factory-create':'factory-create2';
  if(frame.calls!==undefined){
   if(!Array.isArray(frame.calls)||frame.calls.length+pending.length>2048)throw Error('unbounded creation trace');
   pending.push(...frame.calls);
  }
 }
 return null;
}

export async function scanDeploymentRange(p:ChainProvider,from:number,to:number){
 if(!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from<=forwardAnchor.block||to<from)throw Error('outside forward deployment range');
 const queries=[{topics:[ownerEvent,zero]},{topics:[seaEvent]}];
 const logs=await Promise.all(queries.map(q=>p.rpc('eth_getLogs',[{...q,fromBlock:tag(from),toBlock:tag(to)}])));
 const rows=new Map<string,Deployment>();
 const checked=new Set<string>();
 for(const [i,page] of logs.entries()){
  if(!Array.isArray(page)||page.length>=1000)throw Error('uncertain deployment signal coverage');
  for(const l of page){
   const block=height(l?.blockNumber),index=height(l?.logIndex);
   if(!hash(l?.blockHash)||!hash(l.transactionHash)||!isAddress(l.address)||block<from||block>to||l.removed===true||
    !Array.isArray(l.topics)||l.topics[0]!==queries[i].topics[0]||(i===0&&l.topics[1]!==zero))throw Error('invalid deployment signal');
   if(l.data!=='0x'||(i===0?(l.topics.length!==3||!/^0x0{24}[0-9a-f]{40}$/.test(l.topics[2])||l.topics[2]===zero):l.topics.length!==1))continue;
   const contract=l.address.toLowerCase(),key=l.transactionHash+contract;
   if(checked.has(key))continue;
   checked.add(key);
   if(checked.size>6)throw Error('deployment verification budget');
   const r=await p.rpc('eth_getTransactionReceipt',[l.transactionHash]) as Record<string,unknown>;
   if(!r||r.status!=='0x1'||r.transactionHash!==l.transactionHash||r.blockHash!==l.blockHash||height(r.blockNumber)!==block||
    !Array.isArray(r.logs)||!r.logs.some(x=>x.address?.toLowerCase()===contract&&x.blockHash===l.blockHash&&x.transactionHash===l.transactionHash&&x.logIndex===l.logIndex&&x.data===l.data&&JSON.stringify(x.topics)===JSON.stringify(l.topics)))throw Error('unverified signal receipt');
   const direct=r.to===null&&typeof r.contractAddress==='string'&&r.contractAddress.toLowerCase()===contract;
   const source=direct?'direct-receipt':factoryFrame(await p.rpc('debug_traceTransaction',
    [l.transactionHash,{tracer:'callTracer',timeout:'2s'}]),contract);
   if(!source)continue;
   const row=deployment(block,l.blockHash,l.transactionHash,index,contract,source);
   rows.set(row.id,row);
  }
 }
 const sample=await sampleDirect(p,to);
 for(const row of sample.rows)rows.set(row.id,row);
 return {rows:[...rows.values()],sample:{block:to,hash:sample.hash}};
}
