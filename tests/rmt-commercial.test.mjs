import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {keccak_256} from '@noble/hashes/sha3';
import {bytesToHex} from '@noble/hashes/utils';
import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';
import {readdir,readFile} from 'node:fs/promises';
const {outputFiles}=await build({stdin:{contents:`
 export * from './lib/rmt-commercial';
 export * from './lib/lammb-paper';
 export * from './lib/server/rmt-stripe';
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
const testConfig={RMT_AD_MODE:'test',RMT_AD_STRIPE_KEY:'sk_test_123example',RMT_AD_STRIPE_WEBHOOK_SECRET:'whsec_fixtureexample'};
const liveConfig={...testConfig,RMT_AD_MODE:'live',RMT_AD_STRIPE_KEY:'rk_live_123example',RMT_AD_METRICS_SECRET:'0123456789abcdefghij0123456789abcdefghij'};
const origin='https://rmtlaunch.fun',owner='fixture-owner';
const paymentFixture=(id,live=true)=>({id:live?'cs_live_demo':'cs_test_demo',client_reference_id:id,metadata:{rmt_campaign:id},livemode:live,
  status:'open',payment_status:'unpaid',mode:'payment',currency:'usd',amount_subtotal:1500,amount_total:1620,total_details:{amount_tax:120},
  url:'https://checkout.stripe.com/c/pay/'+(live?'cs_live_demo':'cs_test_demo')});
const pay=(s,withFee=true)=>{s.status='complete';s.payment_status='paid';s.payment_intent={id:'pi_adfixture',status:'succeeded',currency:'usd',
  livemode:s.livemode,amount_received:1620,metadata:s.metadata,latest_charge:{id:'ch_adfixture',payment_intent:'pi_adfixture',currency:'usd',paid:true,captured:true,
  amount_captured:1620,amount_refunded:0,livemode:s.livemode,disputed:false,balance_transaction:withFee?{amount:1620,fee:78,currency:'usd'}:'txn_pending'}};};

test('only a verified owner requests, server prices are fixed, and checkout off does not charge',async t=>{
  const {db}=makeDb(t);
  await assert.rejects(c.requestCampaign(db,'not-owner','lammbs','spotlight'),e=>e.status===409);
  await assert.rejects(c.requestCampaign(db,owner,'lammbs','tampered'),e=>e.status===400);
  const {id}=await c.requestCampaign(db,owner,'lammbs','spotlight');
  await assert.rejects(c.requestCampaign(db,owner,'lammbs','featured'),e=>e.status===409);
  assert.equal(c.checkoutMode({}),null);
  assert.equal(c.checkoutMode({...liveConfig,RMT_AD_METRICS_SECRET:''}),null);
  assert.equal(c.checkoutMode(liveConfig),'live');
  await assert.rejects(c.beginCampaignCheckout(db,{},owner,id,origin),e=>e.status===503);
  assert.deepEqual(await c.sponsoredPlacements(db),[]);
  assert.equal((await c.sponsorDesk(db,owner,false,{})).campaigns[0].subtotal,1500);
});
test('checkout must match approved owner, amount, intent, mode and actual charge; retries and refunds are idempotent',async t=>{
  const {db,raw}=makeDb(t);
  const {id}=await c.requestCampaign(db,owner,'lammbs','spotlight');
  await c.reviewCampaign(db,'staff',id,'approve','ok to publish','live');
  const sample=paymentFixture(id);
  let calls=0;
  t.mock.method(globalThis,'fetch',async(url,opt)=>{
    calls++;assert.equal(opt.redirect,'manual');
    assert.equal(opt.headers.authorization,'Bearer '+liveConfig.RMT_AD_STRIPE_KEY);
    if(opt.method==='POST'){
      assert.equal(url,'https://api.stripe.com/v1/checkout/sessions');
      assert.equal(opt.headers['idempotency-key'],'rmt-ad-checkout-v1:'+id);
      const f=new URLSearchParams(opt.body);
      assert.equal(f.get('line_items[0][price_data][unit_amount]'),'1500');
      assert.equal(f.get('automatic_tax[enabled]'),'true');
      assert.equal(f.get('success_url'),origin+'/advertise?checkout=returned');
    }
    return Response.json(sample);
  });
  await assert.rejects(c.beginCampaignCheckout(db,liveConfig,'stranger',id,origin),e=>e.status===409);
  await assert.rejects(c.beginCampaignCheckout(db,liveConfig,owner,id,'https://different.example'),e=>e.status===403);
  assert.equal(calls,0);
  assert.equal((await c.beginCampaignCheckout(db,liveConfig,owner,id,origin)).url,sample.url);
  assert.equal((await c.beginCampaignCheckout(db,liveConfig,owner,id,origin)).url,sample.url);
  assert.deepEqual(await c.reconcileCampaign(db,liveConfig,id),{pending:true});
  pay(sample,false);
  sample.amount_total=1600;
  await assert.rejects(c.reconcileCampaign(db,liveConfig,id),e=>e.status===409);
  sample.amount_total=1620;
  const event={type:'checkout.session.completed',livemode:true,data:{object:{id:sample.id}}};
  await c.applyStripeEvent(db,liveConfig,event);
  const row=()=>raw.prepare('SELECT * FROM rmt_ad_campaigns WHERE id=?').get(id);
  const original=row();
  assert.equal(original.state,'active');
  assert.equal(original.ends-original.starts,c.CAMPAIGN_MS);
  assert.equal(original.fee,null);
  assert.equal((await c.sponsorDesk(db,owner,true,liveConfig)).staff.ledger.trackedNet,0);
  pay(sample,true);
  await c.applyStripeEvent(db,liveConfig,event);
  assert.equal(row().ends,original.ends);
  assert.equal(row().fee,78);
  assert.equal((await c.sponsorDesk(db,owner,true,liveConfig)).staff.ledger.trackedNet,1422);
  assert.equal((await c.sponsoredPlacements(db))[0].projectId,'lammbs');
  assert.deepEqual(await c.sponsoredPlacements(db,original.ends),[]);
  const request=new Request(origin+'/api/advertising/metric',{headers:{'cf-connecting-ip':'192.0.2.7','user-agent':'RMT Test Browser'}});
  await Promise.all([c.adMetric(db,liveConfig.RMT_AD_METRICS_SECRET,request,id,'impression'),c.adMetric(db,liveConfig.RMT_AD_METRICS_SECRET,request,id,'impression')]);
  await c.adMetric(db,liveConfig.RMT_AD_METRICS_SECRET,request,id,'click');
  const other=new Request(origin+'/api/advertising/metric',{headers:{'cf-connecting-ip':'192.0.2.9','user-agent':'RMT Test Browser'}});
  await c.adMetric(db,liveConfig.RMT_AD_METRICS_SECRET,other,id,'impression');
  assert.deepEqual(raw.prepare('SELECT kind,count FROM rmt_ad_metrics ORDER BY kind').all().map(x=>[x.kind,x.count]),[['click',1],['impression',2]]);
  sample.payment_intent.latest_charge.amount_refunded=100;
  await c.applyStripeEvent(db,liveConfig,{type:'charge.refunded',livemode:true,data:{object:{id:'ch_adfixture'}}});
  assert.equal(row().state,'reversed');
  assert.equal(row().refunded,100);
  assert.deepEqual(await c.sponsoredPlacements(db),[]);
  await c.applyStripeEvent(db,liveConfig,event);
  assert.equal((await c.sponsorDesk(db,owner,true,liveConfig)).staff.ledger.trackedNet,0);
});
test('test charges are segregated; sale authority remains checked when payment clears',async t=>{
  const {db,raw}=makeDb(t);
  const {id}=await c.requestCampaign(db,owner,'lammbs','spotlight');
  await c.reviewCampaign(db,'staff',id,'approve',null,'test');
  const sample=paymentFixture(id,false);
  t.mock.method(globalThis,'fetch',()=>Promise.resolve(Response.json(sample)));
  await c.beginCampaignCheckout(db,testConfig,owner,id,origin);
  pay(sample);
  raw.prepare("UPDATE project_owners SET revision=revision+1 WHERE project_id='lammbs'").run();
  await c.reconcileCampaign(db,testConfig,id);
  assert.equal(raw.prepare('SELECT state FROM rmt_ad_campaigns').get().state,'canceled');
  assert.deepEqual(await c.sponsoredPlacements(db),[]);
  assert.equal((await c.sponsorDesk(db,owner,true,testConfig)).staff.ledger.payments,0);
});
test('webhook HMAC uses exact raw bytes and rejects malformed, replay-window or tampered bodies',async()=>{
  const body='{"type":"checkout.session.completed","livemode":false}',ts=Math.floor(Date.now()/1000);
  const v=createHmac('sha256',testConfig.RMT_AD_STRIPE_WEBHOOK_SECRET).update(ts+'.'+body).digest('hex');
  const r=(payload,sig)=>new Request(origin+'/api/advertising/stripe',{method:'POST',headers:{'stripe-signature':sig},body:payload});
  assert.equal((await c.verifyStripeEvent(r(body,'t='+ts+',v1='+v),testConfig.RMT_AD_STRIPE_WEBHOOK_SECRET)).livemode,false);
  await assert.rejects(c.verifyStripeEvent(r(body+' ','t='+ts+',v1='+v),testConfig.RMT_AD_STRIPE_WEBHOOK_SECRET),e=>e.status===400);
  await assert.rejects(c.verifyStripeEvent(r(body,'t='+ts+',v1='+v),testConfig.RMT_AD_STRIPE_WEBHOOK_SECRET,(ts+305)*1000),e=>e.status===400);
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
    assert.fail('unexpected provider');
  });
  assert.deepEqual((await Promise.all([c.observeMarket(db,{},now),c.observeMarket(db,{},now)])).sort(),['recorded','throttled']);
  assert.equal(calls,5);
  assert.equal(raw.prepare('SELECT ask FROM lammb_market_observations').get().ask,62001);
  assert.equal((await c.marketReport(db,{},false,now)).verdict.reason,'below margin hurdle');
  assert.equal(Object.hasOwn(await c.marketReport(db,{},false,now),'decisions'),false);
  assert.equal((await c.marketReport(db,{},true,now)).decisions.length,1);
  assert.equal(calls,5);
});
