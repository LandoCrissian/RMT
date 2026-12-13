import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:"export * from './lib/market-intelligence';export * from './lib/server/market-intelligence';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm'});
const api=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const {approvedMarkets,evaluateMarket,collectionEvents,collectMarket,refreshMarket,readMarket,windowSeconds,robinhoodEth,robinhoodWeth}=api;
const cut=1_800_000_000,pin=approvedMarkets[0],key='fixture-only-secret';
const hex=(n,d)=>'0x'+n.toString(16).padStart(d,'0');
const make=(i,previous=false,contract=pin.contract)=>({event_type:'sale',chain:'robinhood',event_timestamp:cut-i-(previous?windowSeconds:0),
  transaction:hex(i,64),nft:{identifier:String(i),contract,token_standard:'erc721'},buyer:hex(i+100,40),seller:hex(i+200,40),
  is_private_listing:false,quantity:1,payment:{quantity:'100000000000000000',token_address:i%2?robinhoodEth:robinhoodWeth,decimals:18}});
const batch=(contract=pin.contract)=>[...Array.from({length:8},(_,i)=>make(i+1,false,contract)),...Array.from({length:4},(_,i)=>make(i+31,true,contract))];
test('uses completed sales, comparable windows and neutral aggregates',()=>{
  const rows=batch(), result=evaluateMarket(pin,rows,cut);
  assert.deepEqual(result,{projectId:'suited-apes',sales:8,priorSales:4,volumeEth:0.8,priorVolumeEth:0.4,medianEth:0.1,previousMedianEth:0.1,
    sourceUrl:'https://opensea.io/collection/suited-ape-society/activity'});
  assert.deepEqual(evaluateMarket(pin,[...rows,rows[0]],cut),result);
  assert.equal(evaluateMarket(pin,rows.slice(0,8),cut),null);
  const {nft,buyer,seller,...raw}=rows[0];
  assert.deepEqual(evaluateMarket(pin,[{...raw,asset:nft,order_type:'listing',maker:seller,taker:buyer},...rows.slice(1)],cut),result);
});
test('withholds on cross-chain, unrecognized assets, bundles and suspect wallet patterns',()=>{
  for(const patch of [{event_type:'transfer'},{chain:'ethereum'},{quantity:2},{is_private_listing:true},
    {nft:{...batch()[0].nft,contract:approvedMarkets[1].contract}},
    {event_timestamp:cut},{payment:{...batch()[0].payment,token_address:hex(5,40)}},
    {buyer:batch()[0].seller}]) {
    const [row,...rest]=batch();
    assert.equal(evaluateMarket(pin,[{...row,...patch},...rest],cut),null);
  }
  const [a,b,...rest]=batch();
  assert.equal(evaluateMarket(pin,[a,b,...rest,{...a,nft:{...a.nft,identifier:'800'}}],cut),null);
  assert.equal(evaluateMarket(pin,[a,{...b,seller:a.buyer,buyer:a.seller},...rest],cut),null);
  assert.equal(evaluateMarket(pin,batch().map((s,i)=>i<4?{...s,buyer:a.buyer}:s),cut),null);
  assert.equal(evaluateMarket(pin,batch().map((s,i)=>i<8?{...s,payment:{...s.payment,quantity:'60000000000000000'}}:s),cut),null);
});
test('liquidity and concentration boundaries reject one-wei violations without rounding',()=>{
 const liquidity=batch().map((s,i)=>({...s,payment:{...s.payment,quantity:i<8?'62500000000000000':'25000000000000000'}}));
 assert.ok(evaluateMarket(pin,liquidity,cut),'0.5 ETH current and 0.1 ETH prior meet the liquidity floor');
 const below=structuredClone(liquidity);below[0].payment.quantity='62499999999999999';
 assert.equal(evaluateMarket(pin,below,cut),null);
 const priorBelow=structuredClone(liquidity);priorBelow[8].payment.quantity='24999999999999999';
 assert.equal(evaluateMarket(pin,priorBelow,cut),null);
 const concentration=batch().map((s,i)=>({...s,buyer:i===1?batch()[0].buyer:s.buyer,
  payment:{...s.payment,quantity:i<2?'140000000000000000':i<4?'100000000000000000':i<8?'80000000000000000':s.payment.quantity}}));
 assert.ok(evaluateMarket(pin,concentration,cut),'a wallet at exactly 35 percent is allowed');
 concentration[0].payment.quantity='140000000000000001';
 assert.equal(evaluateMarket(pin,concentration,cut),null,'one wei above the maximum concentration is rejected');
});

test('bounded GET requests cover each collection, and a partial response suppresses all rankings',async()=>{
  let down=false;
  const get=async(url,options)=>{
    assert.equal(url.origin,'https://api.opensea.io');assert.equal(options.method,undefined);assert.equal(options.redirect,'manual');
    assert.equal(options.headers['x-api-key'],key);assert.equal(url.searchParams.get('before'),String(cut));
    const col=approvedMarkets.find(p=>url.pathname.endsWith(p.slug));assert.ok(col);
    if(down&&col===pin)return Response.json({}, {status:503});
    return Response.json({asset_events:col===pin?batch():[],next:null});
  };
  const full=await collectMarket(key,cut*1000,get,0);
  assert.equal(full.covered,approvedMarkets.length);assert.equal(full.trends.length,1);
  down=true;const fallback=await collectMarket(key,cut*1000,get,0);
  assert.equal(fallback.covered,approvedMarkets.length-1);assert.deepEqual(fallback.trends,[]);
  await assert.rejects(collectionEvents(pin,cut,key,async()=>Response.json({asset_events:[],next:'repeat'})),/cursor/);
  await assert.rejects(collectionEvents(pin,cut,key,async()=>Response.json({asset_events:[]})),/Unknown/);
  let calls=0;
  await assert.rejects(collectionEvents(pin,cut,key,async()=>Response.json({asset_events:[],next:String(++calls)})),/budget/);
  assert.equal(calls,4);
  await assert.rejects(collectionEvents(pin,cut,key,async()=>new Response(null,{status:302,
    headers:{location:'https://untrusted.example/'}})),/http-302/);
});
test('no secret causes no reads or writes and stale or incomplete snapshots are never public',async()=>{
  assert.deepEqual(await refreshMarket({},undefined),{status:'not-configured'});
  const {maxMarketSnapshotAge:max}=api, at=cut*1000;
  const snapshot={asOf:at,source:'fixture',tracked:approvedMarkets.length,covered:approvedMarkets.length,trends:[]};
  const currentKey='manual-v2:'+approvedMarkets.map(p=>p.slug+':'+p.contract).join(',');
  const fake=(s,coverageKey=currentKey)=>({get:async()=>({json:async()=>({snapshot:s,coverageKey})})});
  assert.equal(await readMarket(fake(snapshot,'different coverage'),at),null);
  assert.equal(await readMarket(fake(snapshot),at+max+1),null);
  assert.equal(await readMarket(fake({...snapshot,covered:3}),at),null);
  assert.equal(await readMarket(fake(snapshot),at-1),null);
  assert.deepEqual(await readMarket(fake(snapshot),at),snapshot);
});

test('refresh locking preserves the read budget and reports coverage on recent failures',async t=>{
 let stored=null,etag='',version=0,reads=0;
 const bucket={get:async()=>stored?{etag,json:async()=>structuredClone(stored)}:null,
  put:async(k,value,options)=>{
   if(options.onlyIf.etagMatches&&options.onlyIf.etagMatches!==etag)return null;
   stored=JSON.parse(value);etag='v'+(++version);return {etag};
  }};
 t.mock.method(globalThis,'fetch',async()=>{reads++;return Response.json({asset_events:[],next:null});});
 const first=await refreshMarket(bucket,key,cut*1000);
 assert.equal(first.status,'observed');assert.equal(first.covered,approvedMarkets.length);
 assert.equal(reads,approvedMarkets.length);
 const second=await refreshMarket(bucket,key,cut*1000+1000);
 assert.deepEqual(second,{status:'recent',covered:approvedMarkets.length,tracked:approvedMarkets.length,eligible:0});
 assert.equal(reads,approvedMarkets.length,'a recent refresh must not make more provider requests');
 stored.snapshot.covered=0;
 assert.equal((await refreshMarket(bucket,key,cut*1000+2000)).covered,0,'a recent failed attempt is not successful coverage');
 stored.snapshot.covered=approvedMarkets.length;stored.snapshot.asOf-=api.maxMarketSnapshotAge+1;
 assert.equal((await refreshMarket(bucket,key,cut*1000+3000)).covered,0,'old data cannot make an attempted refresh healthy');
});

test('rejected marketplace credentials halt queued requests without claiming coverage',async()=>{
 for(const status of [401,403]){
  let calls=0;
  const report=await collectMarket(key,cut*1000,async()=>{calls++;return Response.json({}, {status});},5);
  assert.equal(calls,1);
  assert.equal(report.failures['http-'+status],1);
  assert.equal(report.covered,0);
  assert.deepEqual(report.trends,[]);
 }
});
test('a new fingerprint-bound bootstrap gets one retry after authentication failure',async t=>{
 const {createHash}=await import('node:crypto');
 let stored,reads=0;
 const bucket={get:async k=>k.includes('nft-market')&&stored?{etag:'e',json:async()=>stored}:null,
  put:async(k,v)=>{stored=JSON.parse(v);return {etag:'e'}}};
 t.mock.method(globalThis,'fetch',async()=>{reads++;return Response.json({}, {status:401});});
 const now=cut*1000;
 const metadata=JSON.stringify({expires_at:new Date(now+7*86400000).toISOString(),sha256:createHash('sha256').update(key).digest('hex')});
 assert.equal((await refreshMarket(bucket,key,now)).status,'incomplete');
 assert.equal((await refreshMarket(bucket,key+'x',now+1,undefined,metadata)).status,'recent');
 assert.equal((await refreshMarket(bucket,key,now+2,undefined,metadata)).status,'incomplete');
 assert.equal((await refreshMarket(bucket,key,now+3,undefined,metadata)).status,'recent');
 assert.equal(reads,2);
});
test('market collection caps concurrency and stops starting requests after rate limiting',async()=>{
 let concurrent=0,peak=0,requests=0;
 const report=await collectMarket(key,cut*1000,async()=>{
  requests++;concurrent++;peak=Math.max(peak,concurrent);
  await new Promise(resolve=>setTimeout(resolve,8));concurrent--;
  return Response.json({}, {status:429});
 },2);
 assert.ok(peak<=4);assert.ok(requests<=4);assert.ok(report.failures['http-429']>=1);
 assert.equal(report.covered,0);assert.deepEqual(report.trends,[]);
});

test('marketplace event reads request only post-cutover data and drop stale returned events',async()=>{
 const {forwardAnchor}=await import('../lib/server/forward-anchor.ts');
 const t=forwardAnchor.timestamp+120;
 const rows=await collectionEvents(pin,t,key,async url=>{
  assert.equal(url.searchParams.get('after'),String(forwardAnchor.timestamp));
  return Response.json({asset_events:[{...make(1),event_timestamp:t-1},{...make(2),event_timestamp:forwardAnchor.timestamp-1}],next:null});
 });
 assert.equal(rows.length,1);assert.equal(rows[0].event_timestamp,t-1);
 assert.deepEqual(await collectionEvents(pin,t-180,key,async()=>{throw Error('unexpected historic fetch');}),[]);
});
