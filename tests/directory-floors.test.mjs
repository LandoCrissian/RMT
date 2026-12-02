import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:"export * from './lib/server/directory-floors';export * from './lib/server/directory-usd';export * from './lib/directory-floor-label';export * from './lib/market-intelligence';export * from './lib/directory-floor-markets';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const api=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const now=1_800_000_000_000;
const pin=api.approvedMarkets[0];
const make=(p=pin)=>({chain:'robinhood',status:'ACTIVE',
 protocol_address:'0x0000000000000068f116a894984e2db1123eb395',
 asset:{contract:p.contract},price:{current:{currency:'ETH',decimals:18,value:'12500000000000000'}},
 protocol_data:{parameters:{startTime:String(now/1000-1),endTime:String(now/1000+300),
  offer:[{itemType:2,token:p.contract,startAmount:'1',endAmount:'1'}],
  consideration:[{itemType:0,token:api.robinhoodEth,startAmount:'12000000000000000',endAmount:'12000000000000000'},
   {itemType:0,token:api.robinhoodEth,startAmount:'500000000000000',endAmount:'500000000000000'}]}}});
test('a floor is the cheapest eligible active listing for the reviewed NFT contract and original ETH units',()=>{
 const q=api.bestFloor({listings:[make()]},pin,now);
 assert.deepEqual(q,{wei:'12500000000000000',observedAt:now,expiresAt:now+300000});
 assert.ok(!api.bestFloor({listings:[]},pin,now));
 assert.ok(!api.bestFloor({listings:[{},make()]},pin,now));
 const actions=[
  l=>{l.chain='ethereum'},l=>{l.status='CANCELLED'},l=>{l.is_private_listing=true},l=>{l.asset.contract=api.approvedMarkets[1].contract},
  l=>{l.protocol_data.parameters.endTime=String(now/1000)},l=>{l.protocol_data.parameters.startTime=String(now/1000+10)},
  l=>{l.price.current.currency='WETH'},l=>{l.price.current.decimals=6},l=>{l.price.current.value='1'},
  l=>{l.protocol_data.parameters.offer.push(l.protocol_data.parameters.offer[0])},l=>{l.protocol_data.parameters.offer[0].itemType=3},
  l=>{l.protocol_data.parameters.consideration[0].endAmount='1'}
 ];
 for(const fn of actions){const l=make();fn(l);assert.equal(api.bestFloor({listings:[l]},pin,now),null);}
});
test('floor reads are bounded and stop issuing requests after a provider rate limit',async()=>{
 const paths=[];
 const result=await api.collectDirectoryFloors('test-token',now,async(url,options)=>{
  assert.equal(url.origin,'https://api.opensea.io');assert.equal(url.searchParams.get('limit'),'1');assert.equal(url.searchParams.get('include_private_listings'),'false');
  assert.equal(options.redirect,'manual');
  paths.push(url.pathname);
  return paths.length===1?Response.json({listings:[make()]}):new Response(null,{status:429});
 },5);
 assert.ok(paths.length>=2&&paths.length<=4);
 assert.equal(result.limited,true);
 assert.deepEqual(Object.keys(result.quotes),[pin.projectId]);
});
test('new floor-only mappings get a first pass and all 33 rotate within the 24-request budget',async()=>{
 const additions=['vamps','guns-of-the-hood','digital-humans','rh-machines','toys-rh','hex-lings','rektobear','hood-survivors','fomo4nft'];
 assert.equal(api.approvedMarkets.length,24);
 assert.ok(additions.every(id=>!api.approvedMarkets.some(p=>p.projectId===id)));
 assert.equal(api.directoryFloorMarkets.length,33);
 for(const key of ['projectId','slug','contract'])assert.equal(new Set(api.directoryFloorMarkets.map(p=>p[key])).size,33);
 const first=api.directoryFloorBatch();
 assert.ok(additions.every(id=>first.pins.some(p=>p.projectId===id)));
 const checked=new Set();
 const fetcher=async url=>{
  const slug=url.pathname.split('/').at(-2);
  const p=api.directoryFloorMarkets.find(pin=>pin.slug===slug);
  checked.add(p.projectId);
  return Response.json({listings:p.projectId==='vamps'?[make(p)]:[]});
 };
 const result=await api.collectDirectoryFloors('test-token',now,fetcher,0);
 assert.equal(result.requests,24);
 assert.equal(result.tracked,24);
 assert.equal(result.covered,24);
 assert.equal(result.totalTracked,33);
 assert.deepEqual(Object.keys(result.quotes),['vamps']);
 const second=await api.collectDirectoryFloors('test-token',now,fetcher,0,result.next);
 assert.equal(second.requests,24);
 assert.equal(checked.size,33);
 const bucket={get:async()=>({json:async()=>({attempt:now,quotes:result.quotes})})};
 assert.deepEqual((await api.readDirectoryFloorSnapshot(bucket,now)).quotes,result.quotes);
 assert.deepEqual(await api.readProjectFloorHistory(bucket,'vamps',now),[result.quotes.vamps]);
 assert.deepEqual(await api.readProjectFloorHistory(bucket,'guns-of-the-hood',now),[]);
});

test('readers suppress expired and unrecognized market data and preserve ETH display precision',async()=>{
 const q=api.bestFloor({listings:[make()]},pin,now);
 const bucket={get:async()=>({json:async()=>({quotes:{[pin.projectId]:q,unknown:q,[api.approvedMarkets[1].projectId]:{...q,observedAt:now-100*60000}}})})};
 assert.deepEqual(await api.readDirectoryFloors(bucket,now),{[pin.projectId]:q});
 assert.deepEqual(await api.readDirectoryFloors(bucket,now+300000),{});
 assert.equal(api.formatFloorEth(q.wei,'en'),'0.0125');
 assert.equal(api.formatFloorEth(q.wei,'es'),'0,0125');
 assert.equal(api.formatFloorEth('1','en'),'< 0.00000001');
});

test('a visitor can warm an empty cache but cannot accelerate a recent refresh',async()=>{
 const bucket={get:async()=>({json:async()=>({attempt:now,quotes:{}})})};
 assert.equal((await api.readDirectoryFloorSnapshot(bucket,now)).backstopDue,false);
 assert.equal((await api.readDirectoryFloorSnapshot(bucket,now+75*60_000)).backstopDue,true);
 assert.equal((await api.readDirectoryFloorSnapshot(undefined,now)).backstopDue,true);
 const result=await api.refreshDirectoryFloors(bucket,'fallback-secret',undefined,now+74*60_000,true);
 assert.deepEqual(result,{status:'recent'});
});


test('USD conversions use wei and exact cent rounding, including sub-cent floors',()=>{
 assert.equal(api.formatFloorUsd('1000000000000000',203000,'en'),'$2.03');
 assert.equal(api.formatFloorUsd('1000000000000000',203000,'es').replace(/\s/g,''),'2,03$');
 assert.equal(api.formatFloorUsd('10100000000000000',5000,'en'),'$0.51');
 assert.equal(api.formatFloorUsd('1',203000,'en'),'< $0.01');
 assert.equal(api.formatFloorUsd('1000000000000000',Infinity,'en'),null);
 assert.equal(api.formatFloorUsd('not-a-price',203000,'en'),null);
});

test('a single USD rate refresh is shared, expires, and is not extended on provider failure',async()=>{
 let stored,etag='',reads=0;
 const bucket={get:async()=>stored?{etag,json:async()=>stored}:null,put:async(k,value,{onlyIf})=>{
  if(onlyIf.etagMatches!==undefined?onlyIf.etagMatches!==etag:!!stored)return null;
  stored=JSON.parse(value);etag+='x';return {etag};
 }};
 const provide=async()=>{reads++;return {rate:'2030.00',cents:203000n};};
 const results=await Promise.all([api.refreshDirectoryUsd(bucket,now,provide),api.refreshDirectoryUsd(bucket,now,provide)]);
 assert.equal(reads,1);
 const rate=results.find(Boolean);
 assert.equal(rate.centsPerEth,203000);
 assert.deepEqual(await api.readDirectoryUsdSnapshot(bucket,now+60_000),{rate,lastRate:rate,due:false});
 assert.deepEqual(await api.refreshDirectoryUsd(bucket,now+200_000,async()=>{throw Error('down')}),rate);
 assert.equal(api.validFloorUsdRate(rate,now+300_000),false);
 assert.equal((await api.readDirectoryUsdSnapshot(bucket,now+300_000)).rate,null);
 assert.equal(api.validFloorUsdRate({...rate,expiresAt:now+360_000},now),false);
});


test('last-known floor remains separate from active asks and is removed after 24 hours',async()=>{
 const point={wei:'12500000000000000',observedAt:now-120*60000,expiresAt:now-50*60000,usdCentsPerEth:180000};
 const fresh={wei:point.wei,observedAt:now,expiresAt:now+60000};
 const cache={attempt:now,quotes:{[pin.projectId]:fresh},history:{[pin.projectId]:[point]}};
 const bucket={get:async()=>({json:async()=>cache})};
 const active=await api.readDirectoryFloorSnapshot(bucket,now);
 assert.equal(active.lastKnown[pin.projectId],undefined);
 delete cache.quotes[pin.projectId];
 const historical=await api.readDirectoryFloorSnapshot(bucket,now);
 assert.equal(historical.quotes[pin.projectId],undefined);
 assert.deepEqual(historical.lastKnown[pin.projectId],point);
 assert.equal((await api.readDirectoryFloorSnapshot(bucket,point.observedAt+api.lastKnownFloorAge)).lastKnown[pin.projectId],undefined);
});
test('sampled history uses observed points, a seven-day retention window and minimum chart coverage',()=>{
 const makePoint=at=>({wei:'1500000000000000',observedAt:at,expiresAt:at+60000});
 const expired=makePoint(now-8*86400000),a=makePoint(now-120*60000),b=makePoint(now-60*60000),c=makePoint(now);
 const history=[a,b,c].reduce((h,item)=>api.appendFloorPoints(h,item,now),[expired]);
 assert.deepEqual(history,[a,b,c]);assert.equal(api.chartHasCoverage(history),true);
 assert.equal(api.chartHasCoverage(history.slice(0,2)),false);
 assert.equal(api.chartHasCoverage([makePoint(now-30),makePoint(now-20),makePoint(now)]),false);
 const revised=makePoint(now+1000);
 assert.equal(api.appendFloorPoints(history,revised,now+1000).at(-1),revised);
});


test('directory cards use shared verified USD, preserve historic USD and never fall back to ETH',()=>{
 const point={wei:'12500000000000000',observedAt:now-60_000,expiresAt:now+300_000};
 const rate={centsPerEth:200000,observedAt:now-30_000,expiresAt:now+270_000};
 const older={...rate,observedAt:now-360_000,expiresAt:now-60_000};
 assert.equal(api.directoryCardUsd(point,rate,null,now).stale,false);
 assert.deepEqual(api.directoryCardUsd(point,null,older,now),{centsPerEth:200000,asOf:older.observedAt,stale:true});
 assert.equal(api.directoryCardUsd(point,null,null,now),null);
 const past={...point,observedAt:now-7_200_000,expiresAt:now-4_000_000};
 assert.equal(api.directoryCardUsd(past,rate,null,now).stale,true);
 assert.equal(api.directoryCardUsd({...past,usdCentsPerEth:180000},rate,null,now).centsPerEth,180000);
 assert.equal(api.directoryCardUsd(past,null,{...older,observedAt:now-3_600_001},now),null);
 assert.equal(api.directoryCardUsd({...past,observedAt:now-8*86_400_000},rate,null,now),null);
});

test('project brief uses the card conversion without rewriting the native floor timestamp or amount',()=>{
 const point={wei:'12500000000000000',observedAt:now-60_000,expiresAt:now+60_000};
 const last={centsPerEth:180000,observedAt:now-360_000,expiresAt:now-60_000};
 const cardUsd=api.directoryCardUsd(point,null,last,now);
 const value=api.projectProfileFloor({...point,stale:false,cardUsd},[],now);
 assert.equal(value.point.wei,point.wei);
 assert.equal(value.point.stale,false);
 assert.equal(value.point.observedAt,point.observedAt);
 assert.deepEqual(value.usd,{centsPerEth:180000,asOf:last.observedAt,stale:true});
 assert.equal(api.projectProfileFloor({...point,stale:false},[],now).usd,null);
});

test('brief floor history is never represented as active and is omitted once too old',()=>{
 const point={wei:'12500000000000000',observedAt:now-120*60_000,expiresAt:now-60*60_000,usdCentsPerEth:180000};
 const history=api.projectProfileFloor(undefined,[point],now);
 assert.equal(history.point.stale,true);
 assert.deepEqual(history.usd,{centsPerEth:180000,asOf:point.observedAt,stale:true});
 assert.equal(api.projectProfileFloor(undefined,[point],point.observedAt+api.lastKnownFloorAge),null);
 assert.equal(api.projectProfileFloor(undefined,[],now),null);
});
