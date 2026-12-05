import {forwardAnchor} from './forward-anchor';
import {chainProviders,type ChainProvider} from './chain-market';
import {scanDiscovery,type Evidence} from './nft-discovery';
import {parseBlock,tag,txPattern} from './lammb-rpc';

// This replaceable private cache is never read by the finalized scanner, listing
// pipeline, the portfolio, or any public route.
const key='intelligence/nft-discovery-provisional-v1/'+forwardAnchor.hash+'/snapshot.json';
const windowBlocks=256, maxTipAge=35_000, ttl=45_000, futureTolerance=10_000, maxBytes=320_000;
type Block=ReturnType<typeof parseBlock>;
type Active={version:1;status:'unconfirmed';at:number;from:number;tip:Block;rows:Evidence[]};
type Inactive={version:1;status:'withheld';at:number};
type Snapshot=Active|Inactive;
type Reader={get(key:string):Promise<{etag:string;text():Promise<string>}|null>};
type Store=Reader & {put(key:string,value:string,opts:{onlyIf:{etagMatches?:string;etagDoesNotMatch?:string}}):Promise<unknown>};

const closeEnough=(tip:Block,now:number)=>now-tip.timestamp*1000<=maxTipAge&&tip.timestamp*1000<=now+futureTolerance;
function decodeCache(text:string):Snapshot {
 if(new TextEncoder().encode(text).length>maxBytes)throw Error('oversized cache');
 const row=JSON.parse(text) as Snapshot;
 if(row.version!==1||!Number.isSafeInteger(row.at))throw Error('invalid cache');
 if(row.status==='withheld')return row;
 if(row.status!=='unconfirmed'||!Number.isSafeInteger(row.from)||!Number.isSafeInteger(row.tip?.number)||
  !Number.isSafeInteger(row.tip?.timestamp)||!txPattern.test(row.tip?.hash??'')||
  row.from<=forwardAnchor.block||row.from>row.tip.number+1||row.tip.number-row.from>=windowBlocks||!Array.isArray(row.rows)||
  row.rows.some(x=>!x||typeof x.id!=='string'||!Number.isSafeInteger(x.block)||x.block<row.from||x.block>row.tip.number))throw Error('invalid cache');
 return row;
}
export async function readProvisionalDiscovery(store:Reader,now=Date.now()):Promise<Active|null>{
 try{
  const object=await store.get(key);
  if(!object)return null;
  const value=decodeCache(await object.text());
  return value.status==='unconfirmed'&&value.at<=now&&now-value.at<=ttl&&closeEnough(value.tip,now)?value:null;
 }catch{return null;}
}
async function heads(provider:ChainProvider,now:number){
 const [chain,latestRaw,finalizedRaw]=await Promise.all([
  provider.rpc('eth_chainId',[]),
  provider.rpc('eth_getBlockByNumber',['latest',false]),
  provider.rpc('eth_getBlockByNumber',['finalized',false])
 ]);
 const latest=parseBlock(latestRaw),finalized=parseBlock(finalizedRaw);
 if(chain!=='0x1237'||!closeEnough(latest,now)||latest.number<1||finalized.number>latest.number||
  finalized.timestamp>latest.timestamp)throw Error('invalid upstream heads');
 return {latest,finalized};
}
async function at(provider:ChainProvider,height:number){
 const header=parseBlock(await provider.rpc('eth_getBlockByNumber',[tag(height),false]));
 if(header.number!==height)throw Error('wrong upstream block');
 return header;
}
const same=(a:Block,b:Block)=>a.number===b.number&&a.hash===b.hash&&a.timestamp===b.timestamp;
function compare(previous:Snapshot|null,next:Active){
 const before=previous?.status==='unconfirmed'?previous.rows:[];
 const old=new Set(before.map(row=>row.id)),fresh=new Set(next.rows.map(row=>row.id));
 return {
  unscannedBlocks:previous?.status==='unconfirmed'?Math.max(0,next.from-previous.tip.number-1):null,
  newObservations:next.rows.filter(row=>!old.has(row.id)).length,
  // A loss within comparable coverage is a withdrawal, not proof of a reorg.
  withdrawn:before.filter(row=>row.block>=next.from&&row.block<=next.tip.number&&!fresh.has(row.id)).length,
  outsideWindow:before.filter(row=>row.block<next.from||row.block>next.tip.number).length,
 };
}
export async function observeProvisionalDiscovery(store:Store|undefined,providers:ChainProvider[]=chainProviders(),clock=Date.now){
 if(!store)return {status:'not-configured' as const};
 const started=clock();
 const object=await store.get(key);
 let previous:Snapshot|null=null;
 try{if(object)previous=decodeCache(await object.text());}catch{/* replace invalid cache only after a fresh quorum */}
 const save=async(value:Snapshot)=>{
  const body=JSON.stringify(value);
  if(new TextEncoder().encode(body).length>maxBytes)throw Error('oversized provisional scan');
  return store.put(key,body,{onlyIf:object?{etagMatches:object.etag}:{etagDoesNotMatch:'*'}});
 };
 let value:Active;
 try{
  if(providers.length!==2||providers[0].name===providers[1].name)throw Error('two distinct observers required');
  const [a,b]=await Promise.all(providers.map(p=>heads(p,started)));
  const common=Math.min(a.latest.number,b.latest.number);
  if(common<=forwardAnchor.block||Math.abs(a.latest.number-b.latest.number)>128)throw Error('observer lag');
  // Exclude any heights already reported finalized by either provider. This
  // exclusion does not establish finality. The permanent scanner does that.
  const from=Math.min(common+1,Math.max(forwardAnchor.block+1,common-windowBlocks+1,a.finalized.number+1,b.finalized.number+1));
  const [first,second]=await Promise.all(providers.map(p=>at(p,common)));
  if(!same(first,second)||!closeEnough(first,clock())||
   (a.latest.number===common&&!same(a.latest,first))||(b.latest.number===common&&!same(b.latest,second)))throw Error('tip disagreement');
  const [left,right]=from<=common?await Promise.all(providers.map(p=>scanDiscovery(p,'all',from,common))):[[],[]];
  if(JSON.stringify(left)!==JSON.stringify(right)||left.some(row=>row.block===common&&row.blockHash!==first.hash))throw Error('log disagreement');
  const [recheckA,recheckB]=await Promise.all(providers.map(p=>at(p,common)));
  const finished=clock();
  if(!same(first,recheckA)||!same(first,recheckB)||!closeEnough(first,finished)||finished-started>ttl||finished<started)throw Error('stale or replaced during scan');
  value={version:1,status:'unconfirmed',at:finished,from,tip:first,rows:left};
  if(new TextEncoder().encode(JSON.stringify(value)).length>maxBytes)throw Error('oversized provisional scan');
 }catch{
  const saved=await save({version:1,status:'withheld',at:clock()});
  return {status:saved?'withheld' as const:'concurrent' as const};
 }
 const saved=await save(value);
 if(!saved)return {status:'concurrent' as const};
 return {status:'unconfirmed' as const,from:value.from,through:value.tip.number,tipAgeSeconds:Math.max(0,Math.floor((value.at-value.tip.timestamp*1000)/1000)),
  elapsedMs:value.at-started,observations:value.rows.length,...compare(previous,value)};
}
