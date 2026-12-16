import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
const bundle=buildSync({stdin:{contents:`
 export * from './lib/server/radar-lifecycle';
 export * from './lib/scout-log';
 export * from './lib/scout-feed';
 export * from './lib/server/scout-owners';`,resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const u=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const now=Date.now(),day=86400000,id=c=>'chain-4663-'+c.repeat(40),addr=c=>'0x'+c.repeat(40);
const block=n=>'https://robinhoodchain.blockscout.com/block/'+n;
const word=c=>'0x'+'0'.repeat(24)+c.repeat(40);
const reading={address:addr('d'),block:200,at:now-200};
const sightings=['a','b','c'].map((c,i)=>({name:'Sample '+c,at:now-day,id:id(c),owner:i<2?reading:undefined}));
const rows=(data,time=now)=>u.scoutFeed([],null,{},{sightings:data},time);
function bucket(){
 let content,tag=0;
 return {get:async()=>!content?null:{etag:String(tag),json:async()=>JSON.parse(content)},put:async(key,v,opt)=>{
  if(opt.onlyIf.etagDoesNotMatch==='*'?!!content:opt.onlyIf.etagMatches!==String(tag))return null;
  content=v;return {etag:String(++tag)};
 }};
}
test('shared addresses need separate contracts, exclude duplicate rows, and age out even for followed addresses',()=>{
 const items=rows(sightings),g=u.relatedCollections([...items,...items],[]);
 assert.equal(g.length,1);assert.equal(g[0].members.length,2);
 assert.deepEqual(u.relatedCollections(rows(sightings,now+day+10),[]),[]);
 const watch={address:addr('d'),known:[addr('a')],since:now-1000};
 const followed=u.relatedCollections(items,[watch])[0];
 assert.deepEqual(followed.fresh.map(r=>r.contract),[addr('b')]);
 assert.equal(u.relatedCollections([], [watch])[0].members.length,0);
 assert.deepEqual(u.addressWatches(JSON.stringify([watch,watch,{...watch,address:'javascript:'},null]),now),[watch]);
 assert.deepEqual(u.addressWatches('not JSON',now),[]);
});
test('reported owner needs an ABI address word, excludes zero, burn and malformed values',()=>{
 assert.equal(u.ownerResult(word('B')),addr('b'));
 for(const bad of [word('0'),null,addr('a'),word('a')+'00','0x'+'0'.repeat(60)+'dead','0xf'+'0'.repeat(63)])assert.equal(u.ownerResult(bad),undefined);
});
test('batch is pinned and rechecked, bad siblings fail independently and never read nonpublic URLs',async()=>{
 const head={number:200,timestamp:5000,hash:'0x'+'b'.repeat(64)};
 const calls=[];
 const rpc=async(method,params)=>{
  calls.push([method,params]);
  if(method==='eth_getBlockByNumber')return {number:'0xc8',timestamp:'0x1388',hash:head.hash};
  if(params[0].to===addr('b'))throw Error('missing');
  return word('d');
 };
 const data=await u.readOwners([id('a'),id('b')],rpc,head);
 assert.equal(data[id('a')].address,addr('d'));assert.equal(data[id('b')],undefined);
 assert.deepEqual(calls.map(c=>c[0]),['eth_call','eth_call','eth_getBlockByNumber']);
 assert.equal(calls[0][1][1],'0xc8');assert.equal(calls[0][1][0].data,'0x8da5cb5b');
 await assert.rejects(u.readOwners([id('a')],rpc,{...head,hash:'0x'+'1'.repeat(64)}));
 await assert.rejects(u.readOwners(['other'],rpc,head));await assert.rejects(u.readOwners(Array(21).fill(id('a')),rpc,head));
});
test('one lease across requests and automation, hidden projects removed before reading cached evidence',async()=>{
 const b=bucket(),ids=[id('a'),id('c')];
 const first=await u.readOwnerIndex(b,ids,now);
 let count=0;
 const read=async keys=>{count++;return Object.fromEntries(keys.map(k=>[k,reading]))};
 await Promise.all([1,2,3].map(()=>u.refreshOwners(b,ids,{},now,first,read)));
 assert.equal(count,1);
 const partial=await u.readOwnerIndex(b,[id('a')],now+50);
 assert.deepEqual(partial.checks,{[id('a')]:reading});
 assert.deepEqual((await u.readOwnerIndex(b,ids,now+day)).checks,{});
 const next=now+10*3600000;
 await u.refreshOwners(b,ids,{},next,await u.readOwnerIndex(b,ids,next),async()=>{throw Error('rate')});
 const held=await u.readOwnerIndex(b,ids,next+1);
 assert.ok(held.paused);assert.equal(held.next,next+600000);
 assert.deepEqual(held.checks[id('a')],reading);
});
test('public history is field-limited and deduplicates repeated observations at their original dates',()=>{
 const mint={projectId:id('a'),kind:'mint-observed',at:now-3000,href:block(100),name:'internal',privateContact:'private',mintTx:'0x'+'e'.repeat(64)};
 const older=u.retainHistory(undefined,[mint,{...mint,href:block(89),at:now-31*day}],now);
 const log=u.retainHistory(older,[{...mint,at:now-1000},{...mint,projectId:'other'},{...mint,href:'https://foreign.invalid/block/1'}],now);
 assert.equal(JSON.stringify(log).includes('private'),false);assert.equal(JSON.stringify(log).includes('internal'),false);
 const history=u.historyFor(log,id('a'),now);
 assert.deepEqual(history,[['mint-observed',mint.at,100,mint.mintTx]]);
 assert.deepEqual(u.historyFor(log,id('b'),now),[]);assert.deepEqual(u.historyFor(log,id('a'),now+31*day),[]);
 const result=u.scoutFeed([],{status:'ok',timeline:[{...mint,name:'public',at:now-100}],data:[]},{},{sightings:[{...sightings[0],history}]},now);
 assert.equal(result[0].steps.length,2);assert.equal(result[0].at,mint.at);
 assert.equal(result[0].steps[0].mintTx,mint.mintTx);
});
test('a later price change and evidence survive rolling feed eviction, with exact prior and new values',async()=>{
 const b=bucket();
 const make=(height,wei)=>({projectId:id('a'),drop:{contract:addr('a'),name:'Public',chainIdentityBlock:450,discoveryBlock:height,
  mintActivity:{from:81,through:99,count:1,sampleTx:'0x'+'d'.repeat(64)},
  phases:[{kind:'public',start:now-10000,end:now+day,limit:2,wei,currency:addr('0')}]}});
 for(let i=0;i<9;i++)await u.recordRadarLifecycle(b,[make(100+i,String(i+1))],now-1000+10*i);
 const log=await u.readScoutLog(b,now);
 const history=u.historyFor(log,id('a'),now);
 assert.equal(history.filter(e=>e[0]==='configuration').length,8);
 assert.equal((await u.readRadarLifecycle(b)).filter(e=>e.kind==='configuration').length,4);
 const data=rows([{...sightings[0],history}]);
 assert.equal(u.scoutFocus(data,'after-mint').length,1);
 assert.equal(data[0].steps.find(s=>s.kind==='configuration').before.price.split('/')[0],'8');
 assert.equal(data[0].steps.find(s=>s.kind==='configuration').after.price.split('/')[0],'9');
 assert.equal(data[0].steps.find(s=>s.kind==='mint-observed').mintTx,'0x'+'d'.repeat(64));
});
