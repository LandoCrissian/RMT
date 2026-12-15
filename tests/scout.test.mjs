import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
const {outputFiles:[bundle]}=buildSync({stdin:{contents:`
 export * from './lib/scout-feed';
 export * from './lib/server/scout';
 export {scoutProjects} from './lib/scout-projects';
`,resolveDir:process.cwd()},write:false,bundle:true,format:'cjs',platform:'node'});
const module={exports:{}};
new Function('module','exports',bundle.text)(module,module.exports);
const {readHood,readCrius,scoutSource,scoutFeed,localScout,day,sampleFeed,changedSince,delta,scoutProjects}=module.exports;
const now=Date.now(),contract='0x'+'a'.repeat(40),projectId='chain-4663-'+contract.slice(2);
const token={address:contract,name:'Jones',liquidity_usd:1532.5,holders:10,created_ts:now-900000,created_block:780,links:{website:'https://wrong.test/'}};
const crius=(items=[token],at=now)=>({meta:{chain:'robinhood',block_ts:at,block:800,list:'new'},data:items});
const entity={slug:'sample-name',name:'Sample Name',type:'defi',chains:['Robinhood Chain'],firstListedAt:new Date(now-day).toISOString(),url:'javascript:wrong',description:'private'};
const found={name:'Apples',projectId,kind:'discovered',at:now-day,href:'https://robinhoodchain.blockscout.com/address/'+contract};
const mint={...found,at:now-20000,kind:'mint-observed',href:'https://robinhoodchain.blockscout.com/block/900'};
const radar=timeline=>({timeline,status:'ok',data:[],collector:{state:'delayed',at:now-3*day}});
const report=(items,checked=now)=>({checked,items,status:'ok'});

test('HoodL2 supplies only dated project facts and a constrained source URL',()=>{
 const rows=readHood({data:[entity,{...entity,slug:'two',chains:['Robinhood Testnet']},{...entity,slug:'three',category:'adjacent'},{...entity,slug:'../unsafe'},{...entity,slug:'four',firstListedAt:null},{...entity,slug:'five',name:'Claim now!'}]},now);
 assert.equal(rows.length,1);assert.equal(rows[0].href,'https://hoodl2.com/entity/sample-name');
 assert.equal(rows[0].kind,'external');assert.ok(!JSON.stringify(rows).includes('private'));
 assert.equal(readHood({data:[{...entity,lastContentUpdatedAt:new Date(now-500).toISOString()}]},now)[0].kind,'revised');
});
test('Crius requires the right network and timestamp, deduplicates by address and never builds purchase links',()=>{
 const input=crius([token,token,{...token,address:'0x'+'2'.repeat(40),liquidity_usd:110},{...token,address:'0x'+'3'.repeat(40),created_ts:now+1}]);
 const rows=readCrius(input,now);assert.equal(rows.length,1);assert.equal(rows[0].contract,contract);
 assert.equal(rows[0].sample.traders,undefined);assert.ok(!JSON.stringify(rows).includes('wrong'));
 assert.throws(()=>readCrius(crius([token],now-day),now));
 for(const [k,v] of [['chain','other'],['list','trending'],['block_ts',now+1]])assert.throws(()=>readCrius({...input,meta:{...input.meta,[k]:v}},now));
});
test('independent activity timeline survives a stale collector without implying that a mint is open',()=>{
 const dup={...found,projectId:'chain-4663-'+'b'.repeat(40),href:found.href.replace(contract,'0x'+'b'.repeat(40))};
 const invalid=[{...found,href:'https://example.org'},{...mint,at:now+123},{...found,at:now-31*day},{...found,name:'Test'},{...mint,kind:'mint-open'}];
 const rows=scoutFeed([],radar([mint,mint,found,dup,...invalid]),{},null,now);
 assert.equal(rows.length,2);assert.deepEqual(rows[0].steps.map(s=>s.kind),['mint-observed','discovered']);
 assert.equal(rows[1].name,rows[0].name);assert.notEqual(rows[1].contract,rows[0].contract);
 assert.equal(changedSince(rows[0],{key:rows[0].key,since:now-80000,baseline:[]}),true);
});
test('a watch compares later samples on the same metric and source and keeps actual declines',()=>{
 const item=scoutFeed([],null,{}, {crius:report(readCrius(crius(),now))},now)[0];
 const w={key:item.key,since:now-40000,baseline:item.metrics.map(m=>({...m,value:m.value+3,at:now-60000}))};
 assert.equal(delta(item,w,item.metrics[0]),-3);assert.ok(changedSince(item,w));
 assert.equal(delta(item,{...w,key:'other'},item.metrics[0]),undefined);
 assert.equal(delta(item,w,{...item.metrics[0],href:'other'}),undefined);
 assert.deepEqual(localScout(JSON.stringify({watches:[w,null],seen:now+1}),now),{watches:[w],seen:0});
 assert.deepEqual(localScout('{',now),{watches:[],seen:0});
});
test('source failures remain independent and bursts do not bury RMT projects on home',()=>{
 const hood=report(readHood({data:[entity]},now)),cr=report(readCrius(crius(),now));
 const rs=scoutFeed(scoutProjects,radar([found,mint]),{},{hood,crius:cr},now);
 assert.equal(new Set(sampleFeed(rs).map(r=>r.group)).size,4);
 assert.equal(scoutFeed([],null,{},{hood:{...hood,status:'unavailable'},crius:cr},now).length,1);
 assert.equal(scoutFeed([],null,{},{hood,crius:cr},now+2*day).length,0);
});
test('R2 lease prevents repeat polls and preserves first measurements and history across outages',async()=>{
 const bucket={state:null,version:0,async get(){const value=this.state;return value?{etag:String(this.version),json:async()=>JSON.parse(value)}:null},async put(key,val,options){
  if(this.state&&options.onlyIf.etagMatches!==String(this.version))return null;
  this.state=val;return {etag:String(++this.version)}
 }};
 const base=Date.now()+5000;let calls=0;
 const read=async()=>{calls++;return Response.json(crius())};
 const first=await scoutSource(bucket,'crius',base,read);
 assert.equal(first.items.length,1);
 await scoutSource(bucket,'crius',base+300000,read);assert.equal(calls,1);
 const next=await scoutSource(bucket,'crius',base+601000,async()=>Response.json(crius([{...token,holders:13}],base+590000)));
 assert.equal(next.items[0].first.holders,10);assert.equal(next.items[0].sample.holders,13);
 const delayed=await scoutSource(bucket,'crius',base+1300000,async()=>new Response(null,{status:429,headers:{'Retry-After':'3600'}}));
 assert.equal(delayed.status,'delayed');assert.equal(delayed.checked,next.checked);
 await scoutSource(bucket,'crius',base+2000000,read);assert.equal(calls,1);
 assert.equal((await scoutSource(undefined,'crius',now,read)).status,'unavailable');
});

test('archive includes public Radar controls only and omits all submission fields',async()=>{
 const {DatabaseSync}=await import('node:sqlite');
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE project_controls(project_id TEXT,source TEXT,visibility TEXT,created_at INTEGER,name_override TEXT,definition_json TEXT)');
 for(const [visibility,source,char] of [['public','admin','a'],['archived','admin','b'],['hidden','admin','c'],['public','existing','e']]){
  const digits=char.repeat(40);
  db.prepare('INSERT INTO project_controls VALUES(?,?,?,?,?,?)').run('chain-4663-'+digits,source,visibility,now-10*day,'',JSON.stringify({
    name:'Reef',privateNote:'restricted',launchUrl:'https://robinhoodchain.blockscout.com/address/0x'+digits}));
 }
 const sightings=await module.exports.publicSightings({prepare:sql=>({bind:(...args)=>({all:()=>({results:db.prepare(sql).all(...args)})})})},now);
 assert.deepEqual(sightings,[{name:'Reef',at:now-10*day,id:projectId}]);
 const rs=scoutFeed([],null,{},{sightings},now);
 assert.equal(rs.length,1);assert.equal(rs[0].steps[0].kind,'discovered');
 assert.equal(scoutFeed([],null,{},{sightings},now+21*day).length,0);db.close();
});
test('price and cap filters locate changes even if a different event arrived later',()=>{
 const {scoutFocus,exactEth}=module.exports;
 const block='https://robinhoodchain.blockscout.com/block/';
 const terms=(height,wei)=>({block:height,price:wei+'/0x'+'0'.repeat(40),time:(now-10000)+'/'+(now+day),cap:10,contract});
 const config={...found,at:now-120000,kind:'configuration',changes:['cap','price'],previousHref:block+12,href:block+15,before:terms(12,'123456789123456789'),after:terms(15,'1000000000000000')};
 const rows=scoutFeed([],radar([config,found,mint]),{},null,now);
 assert.equal(rows[0].steps[0].kind,'mint-observed');
 const price=scoutFocus(rows,'price');
 assert.equal(price.length,1);assert.equal(price[0].at,config.at);
 const step=price[0].steps[0];assert.equal(exactEth(step.before),'0.123456789123456789 ETH');assert.equal(exactEth(step.after),'0.001 ETH');
 assert.equal(scoutFocus(rows,'cap').length,1);assert.equal(scoutFocus(rows,'time').length,0);
 assert.equal(scoutFocus(rows,'discovered')[0].at,found.at);
 const bad=scoutFeed([],radar([{...config,previousHref:'https://wrong.test/',after:terms(11,'1')}]),{},null,now)[0].steps[0];
 assert.equal(bad.before,undefined);assert.equal(bad.after,undefined);assert.equal(bad.previousHref,undefined);
});
test('after-mint requires one contract and strict evidence in both block and observation order',()=>{
 const {scoutFocus,afterMint}=module.exports;
 const block='https://robinhoodchain.blockscout.com/block/';
 const event={...found,kind:'configuration',changes:['price'],previousHref:block+895,href:block+920,at:now-10};
 const result=(m,c=event)=>scoutFocus(scoutFeed([],radar([found,m,c]),{},null,now),'after-mint');
 const match=result(mint);
 assert.equal(match.length,1);
 assert.equal(afterMint(match[0],match[0].steps[0]).href,mint.href);
 for(const m of [{...mint,at:event.at},{...mint,at:event.at+1},{...mint,href:block+920},{...mint,href:block+940},{...mint,projectId:'chain-4663-'+'b'.repeat(40)}]){
  assert.equal(result(m).length,0);
 }
 for(const c of [{...event,previousHref:''},{...event,previousHref:block+922},{...event,changes:[]}]){
  assert.equal(result(mint,c).length,0);
 }
 const rows=scoutFeed([],radar([event,mint,found,{...event,at:now-5,href:block+940}]),{},null,now);
 assert.deepEqual(scoutFocus(rows,'after-mint').map(r=>r.at),[now-5]);
});
test('new listings filter is dated by directory addition even with later posts',()=>{
 const item={group:'directory',steps:[{kind:'post',at:now},{kind:'directory',at:now-day}]};
 const rows=module.exports.scoutFocus([item,{group:'directory',steps:[{kind:'post',at:now}]}],'new');
 assert.equal(rows.length,1);assert.equal(rows[0].at,now-day);
 assert.equal(item.steps[0].kind,'post');
});
