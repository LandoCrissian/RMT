import test from 'node:test';
import assert from 'node:assert/strict';
import {keccak_256} from '@noble/hashes/sha3';
import {bytesToHex} from '@noble/hashes/utils';
import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';
import {readdir,readFile} from 'node:fs/promises';
const {outputFiles}=await build({stdin:{contents:`
 export * from './lib/rmt-commercial';
 export * from './lib/lammb-paper';
 export * from "./lib/lammb-phase3";
 export * from "./lib/server/lammb-btc";
 export * from './lib/server/rmt-eth';
 export * from './lib/server/rmt-advertising';
 export * from './lib/server/lammb-market';
 export * from './lib/server/lammb-safe';
`,resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,platform:'node',format:'esm',target:'node24'});
const c=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const migrations=(await readdir('drizzle')).filter(n=>n.endsWith('.sql')).sort();
const schema=(await Promise.all(migrations.map(n=>readFile('drizzle/'+n,'utf8')))).join('\n');

function makeDb(t){
  const raw=new DatabaseSync(':memory:');raw.exec('PRAGMA foreign_keys=ON');raw.exec(schema);
  t.after(()=>raw.close());
  function prepare(sql,values=[]){return {bind:(...args)=>prepare(sql,args),
    async first(){return raw.prepare(sql).get(...values)??null;},
    async all(){return {success:true,results:raw.prepare(sql).all(...values)};},
    execute(){return {success:true,meta:{changes:Number(raw.prepare(sql).run(...values).changes)}};},
    async run(){return this.execute();}
  };}
  const db={prepare,async batch(stmts){raw.exec('BEGIN');try{const out=stmts.map(s=>s.execute());raw.exec('COMMIT');return out;}catch(e){raw.exec('ROLLBACK');throw e;}}};
  raw.prepare("INSERT INTO project_owners(project_id,user_id,status,revision,created_at,updated_at) VALUES('lammbs','fixture-owner','active',1,1,1)").run();
  return {db,raw};
}
const recipient='0x7e8e7d3af28584a8b9eeddbe16cd3308bd1e76ca';
const liveConfig={RMT_AD_MODE:'live',RMT_AD_ETH_TREASURY:recipient,RMT_AD_METRICS_SECRET:'0123456789abcdefghij0123456789abcdefghij'};
const origin='https://rmtlaunch.fun',owner='fixture-owner',hash='0x'+'ab'.repeat(32),payer='0x'+'cd'.repeat(20),blockHash='0x'+'ef'.repeat(32);
const hex=x=>'0x'+BigInt(x).toString(16);
function mockProviders(t){
  const options={finalized:true,visibility:true,now:Math.floor(Date.now()/1000),value:null,patch:{},chain:4663,code:'0x'};
  let calls=0;
  t.mock.method(globalThis,'fetch',async(url,opt)=>{
    calls++;assert.equal(opt.redirect,'manual');
    if(url==='https://api.exchange.coinbase.com/products/ETH-USD/ticker')
      return Response.json({price:'1677.56',time:new Date().toISOString()});
    const body=JSON.parse(opt.body),block={hash:blockHash,timestamp:hex(options.now),number:'0x64'};
    const tx={hash,to:recipient,from:payer,value:options.value??'0x0',input:'0x',blockHash,blockNumber:'0x64',chainId:hex(4663),...options.patch};
    const receipt={transactionHash:hash,to:recipient,from:payer,blockHash,blockNumber:'0x64',status:'0x1'};
    let result;
    if(body.method==='eth_chainId')result=hex(options.chain);
    else if(body.method==='eth_getBlockByNumber')result=body.params[0]==='finalized'&&!options.finalized?{...block,number:'0x63'}:block;
    else if(body.method==='eth_getCode')result=options.code;
    else if(body.method==='eth_call')result='0x';
    else if(body.method==='eth_getTransactionByHash')result=options.visibility?tx:null;
    else if(body.method==='eth_getTransactionReceipt')result=options.visibility?receipt:null;
    else throw Error(body.method);
    return Response.json({jsonrpc:'2.0',id:body.id,result});
  });
  return {options,calls:()=>calls};
}
test('only verified owners can request sponsorship and no ETH can be requested with checkout off',async t=>{
  const {db}=makeDb(t);
  await assert.rejects(c.requestCampaign(db,'not-owner','lammbs','spotlight'),e=>e.status===409);
  await assert.rejects(c.requestCampaign(db,owner,'lammbs','tampered'),e=>e.status===400);
  const {id}=await c.requestCampaign(db,owner,'lammbs','spotlight');
  await assert.rejects(c.requestCampaign(db,owner,'lammbs','featured'),e=>e.status===409);
  assert.equal(c.checkoutMode({}),null);
  assert.equal(c.checkoutMode({...liveConfig,RMT_AD_MODE:'test'}),null);
  assert.equal(c.checkoutMode({...liveConfig,RMT_AD_METRICS_SECRET:''}),null);
  assert.equal(c.checkoutMode(liveConfig),'live');
  await assert.rejects(c.beginCampaignCheckout(db,{},owner,id,origin),e=>e.status===503);
  assert.deepEqual(await c.sponsoredPlacements(db),[]);
  assert.equal((await c.sponsorDesk(db,owner,false,{})).campaigns[0].subtotal,1500);
});
test('an exact, final native ETH transfer is idempotent and powers the 30-day placement and isolated ledger',async t=>{
  const {db,raw}=makeDb(t);
  const {id}=await c.requestCampaign(db,owner,'lammbs','spotlight');
  await c.reviewCampaign(db,'staff',id,'approve','approved','live');
  const {options,calls}=mockProviders(t);
  options.code='0xef0100'+'34'.repeat(20);
  await assert.rejects(c.beginCampaignCheckout(db,liveConfig,'stranger',id,origin),e=>e.status===409);
  await assert.rejects(c.beginCampaignCheckout(db,liveConfig,owner,id,'https://wrong.example'),e=>e.status===403);
  assert.equal(calls(),0);
  const [q1,q2]=await Promise.all([c.beginCampaignCheckout(db,liveConfig,owner,id,origin),c.beginCampaignCheckout(db,liveConfig,owner,id,origin)]);
  assert.deepEqual(q1,q2);
  assert.equal(q1.invoice.recipient,recipient);
  assert.equal(q1.invoice.rate,'1677.56');
  assert.ok(BigInt(q1.invoice.wei)>BigInt(1500)*10n**18n/167756n);
  options.value=hex(q1.invoice.wei);
  options.now=Math.ceil(q1.invoice.issued/1000);
  await assert.rejects(c.reconcileEthCampaign(db,id,hash,'stranger'),e=>e.status===404);
  options.visibility=false;
  assert.deepEqual(await c.reconcileEthCampaign(db,id,hash,owner),{pending:true});
  options.visibility=true;
  options.finalized=false;
  assert.deepEqual(await c.reconcileEthCampaign(db,id,hash,owner),{pending:true});
  options.finalized=true;
  for(const patch of [{value:'0x1'},{to:payer},{input:'0xa9059cbb'},{chainId:'0x1'},{blockHash:hash}]){
    options.patch=patch;
    await assert.rejects(c.reconcileEthCampaign(db,id,hash,owner),e=>e.status===422);
  }
  options.patch={};
  const settlements=await Promise.all([c.reconcileEthCampaign(db,id,hash,owner),c.reconcileEthCampaign(db,id,hash,owner)]);
  assert.deepEqual(settlements,[{settled:true,review:false},{settled:true,review:false}]);
  const original=raw.prepare('SELECT * FROM rmt_ad_campaigns').get();
  assert.equal(original.eth_hash,hash);
  assert.equal(original.ends-original.starts,c.CAMPAIGN_MS);
  const ledger=(await c.sponsorDesk(db,owner,true,liveConfig)).staff.ledger;
  assert.deepEqual(ledger,{payments:1,wei:q1.invoice.wei,review:0,deliveredReference:1500});
  assert.equal((await c.sponsoredPlacements(db))[0].projectId,'lammbs');
  assert.deepEqual(await c.sponsoredPlacements(db,original.ends),[]);
  const request=new Request(origin+'/api/advertising/metric',{headers:{'cf-connecting-ip':'192.0.2.7','user-agent':'RMT Test Browser'}});
  await Promise.all([c.adMetric(db,liveConfig.RMT_AD_METRICS_SECRET,request,id,'impression'),c.adMetric(db,liveConfig.RMT_AD_METRICS_SECRET,request,id,'impression')]);
  await c.adMetric(db,liveConfig.RMT_AD_METRICS_SECRET,request,id,'click');
  assert.deepEqual(raw.prepare('SELECT kind,count FROM rmt_ad_metrics ORDER BY kind').all().map(x=>[x.kind,x.count]),[['click',1],['impression',1]]);
  await c.reviewCampaign(db,'staff',id,'stop',null,'live');
  assert.deepEqual(await c.sponsoredPlacements(db),[]);
  assert.equal((await c.sponsorDesk(db,owner,true,liveConfig)).staff.ledger.wei,q1.invoice.wei);
});
test('late payments and changed ownership are recorded for review and never publish',async t=>{
  for(const problem of ['late','ownership']){
    const {db,raw}=makeDb(t);
    const {options}=mockProviders(t);
    const {id}=await c.requestCampaign(db,owner,'lammbs','featured');
    await c.reviewCampaign(db,'staff',id,'approve',null,'live');
    const {invoice}=await c.beginCampaignCheckout(db,liveConfig,owner,id,origin);
    if(problem==='ownership')raw.prepare("UPDATE project_owners SET revision=revision+1 WHERE project_id='lammbs'").run();
    else raw.prepare('UPDATE rmt_ad_campaigns SET eth_expires=?').run(invoice.issued-1);
    options.value=hex(invoice.wei);options.now=Math.ceil(invoice.issued/1000);
    assert.deepEqual(await c.reconcileEthCampaign(db,id,hash,owner),{settled:true,review:true});
    assert.deepEqual(await c.sponsoredPlacements(db),[]);
    assert.equal((await c.sponsorDesk(db,owner,true,liveConfig)).staff.ledger.review,1);
  }
});
test('stale quotes and malformed price data cannot open a payment',()=>{
  const now=Date.now();
  assert.equal(c.parsePrice({time:new Date(now).toISOString(),price:'1677.56'},now).cents,167756n);
  assert.throws(()=>c.parsePrice({time:new Date(now-91_000).toISOString(),price:'1677.56'},now));
  assert.throws(()=>c.parsePrice({time:new Date(now).toISOString(),price:'0.00e1'},now));
  assert.notEqual(c.invoiceWei(500,167756n,1),c.invoiceWei(500,167756n,2));
});
const sample=(i,over={})=>({hour:i*c.PAPER_HOUR,observed:i*c.PAPER_HOUR,ask:47000,hashvalue:60000,depth:1000,pool_bps:250,market_bps:100,...over});
test('paper ledger respects thresholds, capacity, settlement evidence, and losses',()=>{
  assert.equal(c.evaluatePaper(sample(1,{depth:500})).reason,'insufficient depth');
  assert.equal(c.evaluatePaper(sample(1,{ask:62000,hashvalue:47000})).reason,'below margin hurdle');
  assert.ok(c.replayPaper([sample(1)]).open);
  const gained=c.replayPaper(Array.from({length:7},(_,i)=>sample(i+1)));
  assert.equal(gained.settled,1);assert.ok(gained.pnl>0);
  assert.equal(gained.cash,c.PAPER_START+gained.pnl);
  const missed=c.replayPaper([sample(1),sample(3)]);
  assert.equal(missed.blocked,true);assert.equal(missed.pnl,0);assert.ok(missed.cash<c.PAPER_START);
  assert.equal(c.replayPaper([sample(1),...Array.from({length:6},(_,i)=>sample(i+2,{hashvalue:20000}))]).losses,1);
  assert.deepEqual([4,5,9,10,24,25].map(c.tierFor),[null,'Vault','Vault','Operator','Operator','Founders Circle']);
});
test('market normalization consumes unmatched ask depth, correct EH units, and rejects a stale Bitcoin tip',()=>{
  const now=Date.now(),at=Math.floor(now/1000),book={asks:[{price_sat:45000000,hr_available_ph:20,hr_matched_ph:20},{price_sat:47000000,hr_available_ph:3,hr_matched_ph:1}]};
  const spot={status:'SPOT_INSTRUMENT_STATUS_ACTIVE',best_bid_sat:62000000};
  const fees={startBlock:977401,endBlock:977544,totalFee:'272242840'},network={currentDifficulty:134823837323272.7};
  const fresh=c.normalizeMarket(book,spot,fees,network,[{height:977545,timestamp:at}],{pool:250,market:100},now);
  assert.equal(fresh.ask,62001);assert.equal(fresh.depth,2000);assert.ok(fresh.hashvalue>45000&&fresh.hashvalue<50000);
  assert.throws(()=>c.normalizeMarket(book,spot,fees,network,[{height:977545,timestamp:at-10801}],{pool:250,market:100},now));
});
test('Safe preflight rejects altered runtime, wrong singleton, unsafe threshold, guard or enabled module',()=>{
  const word=v=>BigInt(v).toString(16).padStart(64,'0'),addr=a=>a.slice(2).padStart(64,'0');
  const one='0x'+'10'.repeat(20),two='0x'+'20'.repeat(20),runtimeHash=bytesToHex(keccak_256(new Uint8Array([0xf3])));
  const input=['0xf3','0x'+addr(c.SAFE_L2),'0x'+word(32)+word(2)+addr(one)+addr(two),
    '0x'+word(2),'0x'+word(64)+word(1)+word(0),'0x'+word(0),'0x'+addr(c.SAFE_FALLBACK),runtimeHash];
  assert.deepEqual(c.validateSafeShape(...input),{threshold:2,owners:[one,two]});
  for(const [index,bad] of [[0,'0xf4'],[1,'0x'+addr(one)],[3,'0x'+word(1)],[4,'0x'+word(64)+word(2)+word(0)],[5,'0x'+word(2)]]){
    const values=input.slice();values[index]=bad;assert.throws(()=>c.validateSafeShape(...values),e=>e.status===422);
  }
});
test('hourly observer dedupes external reads across requests and persists authenticated market evidence',async t=>{
  const {db,raw}=makeDb(t),now=Date.now(),at=Math.floor(now/1000);
  let calls=0;
  t.mock.method(globalThis,'fetch',async(url,opt)=>{
    calls++;assert.equal(opt.redirect,'manual');assert.equal(opt.method,undefined);
    if(url.endsWith('/spot/orderbook'))return Response.json({asks:[{price_sat:47000000,hr_available_ph:3,hr_matched_ph:1}]});
    if(url.endsWith('/spot/stats'))return Response.json({status:'SPOT_INSTRUMENT_STATUS_ACTIVE',best_bid_sat:62000000});
    if(url.endsWith('/reward-stats/144'))return Response.json({startBlock:977401,endBlock:977544,totalFee:'272242840'});
    if(url.endsWith('/hashrate/1w'))return Response.json({currentDifficulty:134823837323272.7});
    if(url.endsWith('/api/blocks'))return Response.json([{height:977545,timestamp:at}]);
    if(url==='https://api.coinbase.com/v2/prices/BTC-USD/spot')return Response.json({data:{base:'BTC',currency:'USD',amount:'99500.12'}});
    assert.fail('unexpected provider');
  });
  assert.deepEqual((await Promise.all([c.observeMarket(db,{},now),c.observeMarket(db,{},now)])).sort(),['recorded','throttled']);
  assert.equal(calls,6);
  assert.equal(raw.prepare('SELECT usd_cents FROM lammb_spot_evidence').get().usd_cents,9950012);
  assert.equal(raw.prepare('SELECT ask FROM lammb_market_observations').get().ask,62001);
  assert.equal((await c.marketReport(db,{},false,now)).verdict.reason,'below margin hurdle');
  assert.equal(Object.hasOwn(await c.marketReport(db,{},false,now),'decisions'),false);
  assert.equal((await c.marketReport(db,{},true,now)).decisions.length,1);
  assert.equal(calls,6);
});

test('mining benchmark compares equal budgets and break-even stays within executable limits',()=>{
  const base=sample(1,{ask:62000,hashvalue:47000});
  const v=c.evaluatePaper(base);
  assert.equal(v.btcBenchmark,v.spend);
  assert.equal(v.advantage,v.returned-v.spend);
  assert.ok(v.advantage<0);
  assert.ok(v.breakEvenAsk<base.ask&&v.hurdleAsk<v.breakEvenAsk);
  assert.ok(c.evaluatePaper({...base,ask:v.breakEvenAsk}).advantage>=0);
  assert.ok(c.evaluatePaper({...base,ask:v.breakEvenAsk+1}).advantage<0);
  assert.ok(c.evaluatePaper({...base,ask:v.hurdleAsk}).margin>=c.PAPER_HURDLE_BPS);
  assert.equal(c.evaluatePaper({...base,hashvalue:100}).breakEvenAsk,null);
});

test('weekly report excludes gaps, uses disjoint six-hour opportunities, and fails closed on sparse evidence',()=>{
 const t=6*c.UTC_DAY,rows=Array.from({length:168},(_,i)=>{
  const s=sample(i);return {...s,hour:t+s.hour,observed:t+s.hour+1};
 });
 const summary=c.summarizeWeek(rows,t+168*c.PAPER_HOUR);
 assert.equal(summary.hours,168);assert.equal(summary.disjointQuotes,28);assert.equal(summary.screen,'review-eligible');
 const sparse=c.summarizeWeek([rows[100],rows[100],{...rows[101],ask:0}],t+168*c.PAPER_HOUR);
 assert.equal(sparse.hours,1);assert.equal(sparse.missing,167);assert.equal(sparse.screen,'incomplete');
 testNotExecuted();
 function testNotExecuted(){
  const input={btcUsd:80000,buyFeePct:1,withdrawalSats:100,asicCostUsd:2500,asicTh:200,asicWatts:3500,kwhUsd:0.065,uptimePct:95,amortizeDays:730,dailyReserveUsd:1};
  const scored=c.comparePhase3({...rows[100],ask:62000,hashvalue:47000},input);
  assert.equal(scored.direct,24650);assert.equal(scored.powerUsd,5.46);
  assert.ok(scored.rentalDelta<0);assert.equal(scored.capitalAffordable,false);
  assert.equal(scored.remainingAfterRental,scored.direct+scored.rentalDelta);
  assert.equal(c.comparePhase3(rows[100],{...input,btcUsd:0}),null);
 }
});

test('closed seven-day snapshots are persistent and immutable',async t=>{
 const {db,raw}=makeDb(t);
 const now=8*c.UTC_DAY+2*c.PAPER_HOUR,from=8*c.UTC_DAY-c.PAPER_HOUR;
 raw.prepare('INSERT INTO lammb_market_observations VALUES(?,?,?,?,?,?,?)').run(from,from+2000,62000,47000,1200,250,100);
 await c.persistClosedWeek(db,now);
 const row=raw.prepare('SELECT * FROM lammb_weekly_reports').get();
 assert.equal(row.day,8*c.UTC_DAY);
 assert.equal(JSON.parse(row.report).hours,1);
 raw.prepare('UPDATE lammb_market_observations SET ask=20000').run();
 await c.persistClosedWeek(db,now+1000);
 assert.deepEqual(raw.prepare('SELECT * FROM lammb_weekly_reports').get(),row);
});

test('watch-only Bitcoin ledger validates address, change, fee, block, provider agreement and idempotency',async t=>{
 const {db}=makeDb(t);
 const address='bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',txid='ab'.repeat(32),spent='bd'.repeat(32),mixed='de'.repeat(32),disagree='ef'.repeat(32),block='bc'.repeat(32);
 const script=c.bitcoinTreasuryScript(address),outside='0014'+'44'.repeat(20),blockTime=1700000000;
 assert.equal(script,'0014751e76e8199196d454941c45d1b3a323f1433bd6');
 assert.equal(c.bitcoinTreasuryScript(address.slice(0,-1)+'q'),null);
 assert.equal(c.bitcoinTreasuryScript(address.replace('bc1','tb1')),null);
 const out=(scriptpubkey,value)=>({scriptpubkey,value});
 const proof=(id,vin,vout,fee)=>({txid:id,vin:vin.map(prevout=>({prevout})),vout,fee,status:{confirmed:true,block_height:850000,block_hash:block,block_time:blockTime}});
 let calls=0;
 t.mock.method(globalThis,'fetch',async raw=>{
  const url=new URL(raw);calls++;
  if(url.pathname.endsWith('/height'))return new Response('850005');
  if(url.pathname.includes('block-height'))return new Response(block);
  if(url.pathname.endsWith(txid))return Response.json(proof(txid,[out(outside,10000)],[out(script,9700)],300));
  if(url.pathname.endsWith(spent))return Response.json(proof(spent,[out(script,9700)],[out(outside,4000),out(script,5400)],300));
  if(url.pathname.endsWith(mixed))return Response.json(proof(mixed,[out(script,9700),out(outside,1000)],[out(outside,10400)],300));
  const alt=url.hostname==='blockstream.info'?9600:9700;
  return Response.json(proof(disagree,[out(outside,10000)],[out(script,alt)],10000-alt));
 });
 const record=(txid,category)=>c.importBtcEntry(db,address,'fixture-actor',{txid,category});
 assert.equal((await c.btcAccounting(db,undefined)).status,'not-configured');
 assert.deepEqual(await record(txid,'direct-btc'),{added:true});
 assert.equal(calls,6);
 assert.deepEqual(await record(txid,'direct-btc'),{added:false});
 assert.equal(calls,6);
 await assert.rejects(record(mixed,'treasury-spend'),/Mixed-input/);
 await assert.rejects(record(disagree,'unattributed'),/disagree/);
 assert.deepEqual(await record(spent,'treasury-spend'),{added:true});
 const {activity}=await c.btcAccounting(db,address);
 assert.deepEqual([activity.count,activity.inSats,activity.outSats,activity.retained,activity.includedFees,activity.poolLabeled],[2,9700,4300,5400,300,0]);
});
