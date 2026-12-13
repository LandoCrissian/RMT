import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const out=await build({stdin:{contents:"export * from './lib/nft-discovery';export * from './lib/server/nft-window';export * from './lib/account-navigation';",resolveDir:process.cwd(),loader:'ts'},platform:'node',format:'esm',bundle:true,write:false});
const {cleanLogs,summarize,pinned,target,safeArt,validWindow,rankNfts,newCollections,signInHref}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'));
const from=136000000, now=1797054000000, zero='0x'+'0'.repeat(64);
const recipient=zero.slice(0,-1)+'1',other=zero.slice(0,-1)+'2';
const contract='0x'+'a'.repeat(40),tx='0x'+'b'.repeat(64);
const sig='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const log=(i,a,b)=>({blockNumber:'0x'+from.toString(16),blockHash:tx,transactionHash:tx,logIndex:'0x'+i,address:contract,topics:[sig,a,b,other],removed:false,data:'0x'});
const row={contract,tx,transactions:1,mints:2,transfers:1,recipients:2,last:from};
const w={from,through:from+4095,start:now-1100000,at:now-5000,checked:now,rows:[row]};
test('activity reads work on Workers and reject redirects, malformed RPC and untrusted hosts',async()=>{
 const {activityClient,endpoints}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'));
 let calls=0;
 const read=activityClient(async(url,init)=>{
  assert.equal(init.redirect,'manual');
  assert.equal(url,endpoints[0]);
  if(++calls===1)return Response.redirect('https://example.org');
  const batch=JSON.parse(init.body);
  return Response.json(batch.map(({id})=>({jsonrpc:'2.0',id:calls===2?id+1:id,result:'0x1237'})).reverse());
 });
 await assert.rejects(read('https://example.org','eth_chainId',[]));
 await assert.rejects(read(endpoints[0],'eth_chainId',[]));
 await assert.rejects(read(endpoints[0],'eth_chainId',[]));
 const values=await Promise.all([read(endpoints[0],'eth_chainId',[]),read(endpoints[0],'eth_getBlockByNumber',['finalized',false])]);
 assert.deepEqual(values,['0x1237','0x1237']);
 assert.equal(calls,3);
});
test('batch mints are one transaction and self sends and burns are excluded',()=>{
 const logs=[log(0,zero,recipient),log(1,zero,recipient),log(2,recipient,other),log(3,other,other),log(4,recipient,zero)];
 const clean=items=>cleanLogs(items,from,w.through);
 assert.deepEqual(summarize(clean(logs),clean(logs.reverse())),[row]);
 assert.throws(()=>summarize(clean(logs),clean(logs.slice(1))));
 assert.throws(()=>clean([logs[0],logs[0]]));
 assert.throws(()=>clean([{...logs[0],removed:true}]));
 assert.throws(()=>clean([{...logs[0],topics:[sig,recipient,other]}]));
});
test('no stale, future, duplicate or incomplete activity ranks',()=>{
 assert.ok(validWindow(w,now));
 for(const invalid of [{from:0},{at:now-3600000},{checked:now+1},{through:w.through+1},{rows:[row,row]},{rows:[{...row,transactions:4}]},{start:null}])
  assert.equal(validWindow({...w,...invalid},now),false);
});
test('only pinned collectible contracts qualify for the reviewed ranking',()=>{
 const [a,b]=[...pinned.values()];
 const projects=[{id:a.projectId},{id:b.projectId},{id:'alias',classification:{primary:'nft'},contract}];
 const win={...w,rows:[row,{...row,contract:b.contract}]};
 assert.deepEqual(rankNfts(projects,win,now).map(x=>x.r?.contract),[b.contract,undefined,undefined]);
 assert.ok(rankNfts(projects,win,now+3600000).every(x=>!x.r));
});
const discovery=(address,at)=> {
 const projectId='chain-4663-'+address.slice(2);
 return [{projectId,kind:'discovered',at,href:'https://robinhoodchain.blockscout.com/address/'+address},
 {projectId,name:'Sample',marketplace:'https://opensea.io/collection/sample',slug:'sample',image:'https://i2c.seadn.io/a.png',checkedAt:now}];
};
const [event,item]=discovery(contract,now-70);
const feed={status:'ok',data:[item],timeline:[event]};
test('radar activity order, repeated detections and deterministic expiry',()=>{
 const [e,d]=discovery('0x'+'c'.repeat(40),now-10);
 const input={...feed,data:[item,d],timeline:[event,event,e]};
 assert.equal(newCollections(input,w,now).length,2);
 assert.equal(newCollections(input,w,now)[0].contract,contract);
 assert.equal(newCollections(input,w,now+3600000)[0].contract,'0x'+'c'.repeat(40));
 assert.deepEqual(newCollections(input,w,now+7*86400000),[]);
});
test('radar rejects identity conflicts, unsafe art, stale data and other chains',()=>{
 const [e,d]=discovery([...pinned.values()][0].contract,now-10);
 for(const invalid of [{timeline:[e],data:[d]},{timeline:[{...event,href:'https://example.org/'}]},{data:[item,item]},
 {timeline:[{...event,projectId:event.projectId.replace('4663','46630')}]},{status:'stale'},...[
 {slug:'different'},{image:'https://i2c.seadn.io.example.org/icon'},{checkedAt:now-49*3600000},{checkedAt:now+1},{name:'Test'}].map(extra=>({data:[{...item,...extra}]}))])
 assert.deepEqual(newCollections({...feed,...invalid},w,now),[]);
});
test('creator links preserve locale and the reviewed destination',()=>{
 assert.equal(target('javascript:alert(1)'),null);
 assert.equal(target('https://real.example@evil.example'),null);
 assert.equal(safeArt('/projects/../x'),'');
 for(const base of ['/','/es/'])for(const next of ['#profile','?studio=projects#studio','?studio=add#studio']){
  const url=new URL(signInHref(base+next),'https://rmt.example');
  assert.equal(url.searchParams.get('continue'),base+next);
  assert.equal(url.hash,'#account');
 }
});
