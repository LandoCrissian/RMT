import {test} from 'node:test';import assert from 'node:assert/strict';import {build} from 'esbuild';import {readFile} from 'node:fs/promises';
const {outputFiles:[b]}=await build({stdin:{contents:"export * from './lib/lammb-nft-paper';export {parseFundedCandidate,bidFunded,exactTransfer,readNftPaper,readPaperDesk,advanceNftPaper,firstFundedBid} from './lib/server/lammb-nft-paper';export * from './lib/server/lammb-nft-journal';export {holdOpenSea} from './lib/server/opensea-cooldown';export {refreshMintRadar} from './lib/server/lammb-mint-radar';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const {strategy,seedPaper,replayNftPaper,parseFundedCandidate,bidFunded,paperMoney,auditLegacy,baseline,saveEvidence,replayEvidence,readPaperProfitReceipt,firstPositiveFrame,paperKey,legacyKey,stablePaperJson,exactTransfer,readNftPaper,readPaperDesk,advanceNftPaper,firstFundedBid,holdOpenSea,refreshMintRadar}=await import('data:text/javascript;base64,'+Buffer.from(b.text).toString('base64'));
const t=Date.UTC(2026,11,1),hour=3600000,status={status:'observed',count:1};
const word=n=>'0x'+BigInt(n).toString(16).padStart(64,'0');
const contract='0xb94f7011dae3f7a909a2c5b62b4dbcaa16e81b28', rate=200000;
const m=(n)=>String(BigInt(n)*5000000000000n);
const q=(at,id=1,extra={})=>{
 const mode=extra.mode??'mint', amounts={gross:m(177),deduction:m(14),royalty:m(13),mint:mode==='mint'?m(33):'0',gasPrice:'2500000000',entryGasUnits:mode==='mint'?'12000':'0',exitGasUnits:'18000',...extra.amounts};
 return {id:word(id),at,slug:'wearers',chain:4663,contract,token:word(100),block:123,blockHash:word(7),proof:mode==='mint'?'public-mint':'counterfactual-title',
  ...extra,mode,amounts,...paperMoney(amounts,rate),funding:{balance:m(200),allowance:m(200),counter:'0',orderCounter:'0',start:Math.floor(at/1000)-60,end:Math.floor(at/1000)+90,validated:true,cancelled:false,filled:false,...extra.funding}};
};
const frame=(at,quotes=[],extra={})=>({strategy,at,sourceAt:at,rate:{cents:rate,at},quotes,reasons:[],checks:status,...extra});
const run=(s,at,quotes=[],extra={},legacy)=>replayNftPaper(s,frame(at,quotes,extra),legacy).state;
const entering=()=>run(seedPaper(),t,[q(t)]);
const listed=()=>run(entering(),t+hour);
const exit=(p,at,id=2,extra={})=>q(at,id,{mode:'exit',lotId:p.inventory[0].id,block:124,...extra});
test('boundaries preserve dollar cash and reject fabricated profit',()=>{
 const a=entering();assert.equal(a.cash,1955);assert.equal(a.inventory[0].asset.token,word(100));
 assert.deepEqual(run(a,t,[q(t)]),a);
 const b=listed();assert.equal(b.inventory[0].listed,true);
 const c=run(b,t+2*hour,[exit(b,t+2*hour)]);assert.equal(c.cash,2100);assert.equal(c.inventory.length,0);
 assert.equal(c.realized,100);assert.equal(c.totalGas,30);assert.equal(c.totalDeductions,14);
 assert.equal(run(c,t+3*hour,[q(t+3*hour,3,{token:word(101)})]).cash,2055);
 assert.throws(()=>replayNftPaper(c,frame(t+4*hour,[],{strategy:'unreviewed'})),/unknown/);
});
test('12500 seeded deterministic paper fault scenarios, with invariants and replay parity',()=>{
 const n=12500;
 let seed=0x4c414d4d;
 const next=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
 const b=listed(), seen=new Set();
 for(let i=0;i<n;i++){
  const variant=i%26, k=next(), when=t+2*hour+i*120001;
  const id=k+2,bid=exit(b,when,id);
  const patch=[
   ()=>({...bid,token:word(k+500)}),()=>({...bid,contract:'0x'+'3'.repeat(40)}),()=>({...bid,chain:1}),
   ()=>({...bid,lotId:'other-'+k}),()=>({...bid,block:122}),()=>({...bid,blockHash:'unknown'}),
   ()=>({...bid,at:when-120001}),()=>({...bid,at:when+1}),()=>({...bid,funding:{...bid.funding,end:Math.floor(when/1000)}}),
   ()=>({...bid,funding:{...bid.funding,validated:false}}),()=>({...bid,funding:{...bid.funding,cancelled:true}}),
   ()=>({...bid,funding:{...bid.funding,filled:true}}),()=>({...bid,funding:{...bid.funding,balance:m(k%100)}}),
   ()=>({...bid,funding:{...bid.funding,allowance:m(k%100)}}),()=>({...bid,amounts:{...bid.amounts,royalty:m(15+k%50)}}),
   ()=>({...bid,amounts:{...bid.amounts,gross:'NaN'}}),()=>({...bid,exitGas:k%10}),()=>({...bid,id:word(1)}),
   ()=>({...bid,mode:'mint'}),()=>({...bid,proof:'unavailable'})
  ][variant];
  let prior=b, f=frame(when,[patch?patch():bid]);
  if(variant===20)f={...f,rate:null};
  if(variant===21)f={...f,rate:{cents:rate,at:when-600001}};
  if(variant===22)f={...f,checks:{status:'http-429',count:0}};
  if(variant===23)f={...f,sourceAt:b.sourceAt};
  if(variant===25)f.quotes=[{...bid,funding:{...bid.funding,orderCounter:String(k+1)}}];
  if(variant===24)prior={...b,day:Math.floor(when/86400000),gasDay:49};
  seen.add(f.at);
  const copy=JSON.parse(stablePaperJson(f)),one=replayNftPaper(prior,f),two=replayNftPaper(prior,copy);
  assert.deepEqual(one,two,'replay '+i);
  assert.equal(one.state.cash,1955,'cash '+i);assert.equal(one.state.realized,0);assert.equal(one.state.inventory.length,1);
  assert.equal(one.decisions.some(d=>d.reason==='exited'),false);
 }
 assert.equal(seen.size,n);
});
test('entry risk, invalid clock, cooldown and drawdown block new fills',()=>{
 assert.equal(run(seedPaper(),t,[q(t,1,{amounts:{mint:m(201)}})]).inventory.length,0);
 assert.equal(run(seedPaper(),t,[q(t)],{checks:{status:'http-429',count:0}}).cash,2000);
 assert.equal(run(seedPaper(),t,[q(t)],{sourceAt:t+1}).cash,2000);
 const a=run(seedPaper(),t,[q(t,1,{amounts:{mint:m(188),gross:m(300)},funding:{balance:m(350),allowance:m(350)}})]);
 assert.equal(a.cash,1800);assert.equal(a.stopped,false);
 const b=run(a,t+hour);assert.equal(b.stopped,true);
 assert.equal(run(b,t+2*hour,[q(t+2*hour,2,{slug:'other'})]).inventory.length,1);
});
test('unverifiable legacy history is held intact and cannot create a new fill',()=>{
 assert.equal(auditLegacy(seedPaper()),'empty');
 assert.equal(auditLegacy(run(seedPaper(),t)),'no-booked-activity');
 for(const delta of [{realized:30},{cash:2010},{totalGas:12},{log:[{reason:'exited',at:t}]}]){
  const old={...seedPaper(),...delta};assert.equal(auditLegacy(old),'unverifiable');
  const next=replayNftPaper(old,frame(t,[q(t)]),'unverifiable');
  assert.equal(next.state.cash,old.cash);assert.equal(next.state.realized,old.realized);assert.deepEqual(next.state.inventory,old.inventory);
  assert.equal(next.decisions[0].reason,'legacy-unverified');assert.deepEqual(old,{...seedPaper(),...delta});
 }
});
test('an advertised, malformed or unfunded offer never counts as funded',()=>{
 assert.equal(parseFundedCandidate({price:{value:'1000000000000000000'}},contract,t),null);
 const bid={gross:3n,counter:2n}, bits=(...a)=>'0x'+a.map(n=>word(n).slice(2)).join('');
 assert.equal(bidFunded(bits(1,0,0,0),3n,3n,2n,bid),true);
 for(const a of [[bits(0,0,0,0),3n,3n,2n],[bits(1,0,1,1),3n,3n,2n],[bits(1,1,0,0),3n,3n,2n],[bits(1,0,0,0),2n,3n,2n],[bits(1,0,0,0),3n,2n,2n],[bits(1,0,0,0),3n,3n,3n]])assert.equal(bidFunded(...a,bid),false);
});
test('RPC log proof matches contract, token, seller and buyer exactly',()=>{
 const from='0x'+'1'.repeat(40),to='0x'+'2'.repeat(40);
 const row={address:contract,topics:['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',word(from),word(to),word(100)]};
 assert.equal(exactTransfer([row],contract,word(100),from,to),true);
 assert.equal(exactTransfer([row,row],contract,word(100),from,to),false);
 assert.equal(exactTransfer([row],contract,word(101),from,to),false);
 assert.equal(exactTransfer([row],contract,word(100),to,from),false);
});
class Bucket{
 rows=new Map();seq=0;
 async get(k){return this.rows.get(k)??null;}
 async head(k){return this.get(k);}
 async put(key,body,opts={}){
  const prev=this.rows.get(key),cond=opts.onlyIf;
  if((cond?.etagDoesNotMatch==='*'&&prev)||(cond?.etagMatches&&prev?.etag!==cond.etagMatches))return null;
  const value={etag:String(++this.seq),text:async()=>body,json:async()=>JSON.parse(body)};this.rows.set(key,value);return value;
 }
}
test('immutable evidence is idempotent, replayable, and fails closed on missing or changed data',async()=>{
 const db=new Bucket(),start=seedPaper(),base=baseline(start);
 const [root,duplicate]=await Promise.all([saveEvidence(db,base),saveEvidence(db,base)]);
 assert.equal(root,duplicate);assert.equal(db.rows.size,1);
 let tip=root, state=start;
 for(const at of [t,t+hour,t+2*hour]){
  const f=frame(at,at===t?[q(t)]:at===t+hour?[]:[exit(state,at)]);
  const next=replayNftPaper(state,f);
  tip=await saveEvidence(db,{version:1,kind:'decision',previous:tip,frame:f,...next});state=next.state;
 }
 assert.deepEqual(await replayEvidence(db,tip),{state,audit:'empty',frames:3});
 const lease=await db.put(paperKey,'old',{onlyIf:{etagDoesNotMatch:'*'}});
 const cas=await Promise.all([db.put(paperKey,'a',{onlyIf:{etagMatches:lease.etag}}),db.put(paperKey,'b',{onlyIf:{etagMatches:lease.etag}})]);
 assert.equal(cas.filter(Boolean).length,1);
 const k=[...db.rows.keys()].find(k=>k.includes(root));await db.put(k,'{}');
 await assert.rejects(replayEvidence(db,tip),/hash mismatch/);db.rows.delete(k);
 await assert.rejects(replayEvidence(db,tip),/missing paper evidence/);
});
test('collector source has only read-only blockchain methods and an atomic evidence pointer',async()=>{
 const contents=await readFile('lib/server/lammb-nft-paper.ts','utf8');
 assert.doesNotMatch(contents,/eth_send|eth_sign|personal_sign/);
 assert.match(contents,/saveEvidence[\s\S]+etagMatches:lock.etag/);
 assert.match(contents,/now<retryAt/);
});

test('worker handoff retains historical bytes and publishes one diagnostic decision under a concurrent lease',async()=>{
 const db=new Bucket(),legacy={...seedPaper(),cash:2080,realized:80,run:t-hour,sourceAt:t-hour};
 const bytes=JSON.stringify({state:legacy,lease:0,retryAt:0});
 await db.put(legacyKey,bytes);
 const radar={status:'observed',quota:50,frames:[{at:t,drops:[]}]};
 const unexpected=async()=>{throw new Error('legacy quarantine must not use providers')};
 await Promise.all(Array.from({length:12},()=>advanceNftPaper(db,radar,undefined,undefined,t,unexpected,()=>t)));
 const latest=await readNftPaper(db);
 assert.equal(latest.audit,'unverifiable');assert.equal(latest.state.cash,2080);assert.equal(latest.state.realized,80);
 assert.equal(latest.state.sourceAt,t);assert.equal(latest.state.log[0].reason,'legacy-unverified');
 assert.equal(await (await db.get(legacyKey)).text(),bytes);
 assert.deepEqual(await replayEvidence(db,latest.tip),{state:latest.state,audit:'unverifiable',frames:1});
});

test('offer funding falls back once, without probing on ambiguous RPC failure',async()=>{
 const tried=[];
 const result=await firstFundedBid(['top','second','third'],async bid=>{tried.push(bid);return bid==='second'?{funds:true}:null;});
 assert.deepEqual(result,{bid:'second',funded:{funds:true}});assert.deepEqual(tried,['top','second']);
 tried.length=0;
 assert.equal(await firstFundedBid(['top','second','third'],async bid=>{tried.push(bid);return null;}),null);
 assert.deepEqual(tried,['top','second']);
 tried.length=0;
 await assert.rejects(firstFundedBid(['top','second'],async bid=>{tried.push(bid);throw new Error('RPC unavailable');}),/RPC unavailable/);
 assert.deepEqual(tried,['top']);
});
test('existing shared marketplace cooldown prevents paper and radar provider checks',async()=>{
 const db=new Bucket();await holdOpenSea(db,t+hour);
 let calls=0;
 const read=async()=>{calls++;throw new Error('cooldown must not use providers');};
 const radar={status:'observed',quota:50,retryAt:0,frames:[{at:t,drops:[]}]};
 await advanceNftPaper(db,radar,undefined,undefined,t,read,()=>t);
 await refreshMintRadar(db,undefined,undefined,t,read);
 const p=await readNftPaper(db);
 assert.equal(calls,0);assert.equal(p.state.run,0);assert.equal(await db.get(paperKey),null);
});
test('an empty discovery frame can manage an existing lot but cannot open a fresh bankroll',async()=>{
 const db=new Bucket(),f=frame(t,[q(t)]),base=seedPaper(),start=await saveEvidence(db,baseline(base));
 const next=replayNftPaper(base,f),tip=await saveEvidence(db,{version:1,kind:'decision',previous:start,frame:f,...next});
 await db.put(paperKey,JSON.stringify({state:next.state,audit:'empty',tip,lease:0,retryAt:0}));
 const at=t+hour,radar={status:'no-verified-records',quota:0,retryAt:0,frames:[{at,drops:[]}]};
 // Suppress FX I/O with a valid cache snapshot (hourly recycler already records it).
 await db.put('intelligence/directory-usd-rate-v1.json',JSON.stringify({rate:{centsPerEth:rate,observedAt:at,expiresAt:at+60_000},attempt:at}));
 await advanceNftPaper(db,radar,undefined,undefined,at,async()=>{throw new Error('no offer quota');},()=>at);
 const p=await readNftPaper(db);assert.equal(p.state.inventory[0].listed,true);assert.equal(p.state.sourceAt,at);assert.equal(p.state.realized,0);assert.equal(p.state.checks.status,'quota-reserve');
 const blank=new Bucket();
 await advanceNftPaper(blank,radar,undefined,undefined,at,async()=>{throw new Error('no entry lane');},()=>at);
 assert.equal((await readNftPaper(blank)).state.run,0);
});

test('profit receipt requires a positive net realized portfolio after verified exact-token settlement',async()=>{
 const db=new Bucket(),steps=[t,t+hour,t+2*hour];
 let state=seedPaper(),tip=await saveEvidence(db,baseline(state));
 for(const at of steps){
  const previous=tip,f=frame(at,at===t?[q(t)]:at===t+hour?[]:[exit(state,at)]),result=replayNftPaper(state,f);
  assert.equal(firstPositiveFrame(state,result),at===steps[2]);
  if(at===steps[2])assert.equal(firstPositiveFrame({...state,realized:10},result),false);
  assert.equal(firstPositiveFrame(state,{...result,state:{...result.state,realized:0}}),false);
  tip=await saveEvidence(db,{version:1,kind:'decision',previous,frame:f,...result});state=result.state;
 }
 const head={state,audit:'empty',tip,firstProfit:tip,lease:0,retryAt:0};
 assert.deepEqual(await readPaperProfitReceipt(db,head),{at:t+2*hour,slug:'wearers',token:'100',block:124,entryCost:45,gross:177,deductions:14,exitGas:18,net:100,portfolio:100,evidence:tip});
 assert.equal(await readPaperProfitReceipt(db,{...head,audit:'unverifiable'}),null);
 assert.equal(await readPaperProfitReceipt(db,{...head,state:{...state,run:t}}),null);
 await db.put(paperKey,JSON.stringify(head));
 const k=[...db.rows.keys()].find(k=>k.includes(tip));await db.put(k,'{"spoof":true}');
 await assert.rejects(readPaperProfitReceipt(db,head),/hash mismatch/);
 assert.equal((await readPaperDesk(db,t+3*hour)).receipt,null);
});
test('paper desk reports an active shared hold but not a stale cooldown or completed profit',async()=>{
 const db=new Bucket(),until=t+hour;await holdOpenSea(db,until);
 const before=await readPaperDesk(db,t);assert.equal(before.pausedUntil,until);
 assert.equal(before.receipt,null);assert.equal(before.state.realized,0);
 const after=await readPaperDesk(db,until);assert.equal(after.pausedUntil,null);
 assert.equal(await db.get(paperKey),null);
});
