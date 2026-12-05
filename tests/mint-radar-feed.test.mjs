import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles:[b]}=await build({stdin:{contents:"export * from './lib/mint-radar-feed';export {discoverySummaries} from './lib/lammb-mint-radar';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const {feedRows,filterFeed,discoverySummaries,groupRadarRows,mergePublicMintRows,radarDisplayStatus}=await import('data:text/javascript;base64,'+Buffer.from(b.text).toString('base64'));
const now=Date.UTC(2026,10,26,10);
const contract='0x'+'2'.repeat(40);
const drop={slug:'outlawsxnft',name:'OUTLAWS',contract,at:now-2000,active:null,remaining:100,minted:0,phases:[]};
test('verified identities dedupe over feeds without inventing timing, LAMMB access or wallet proof',()=>{
 const r={frames:[{at:now,drops:[drop,{...drop,slug:'alias'}]}],discovered:[{...drop,slug:'alias'},{...drop,slug:'new-drop',name:'New drop',contract:'0x'+'3'.repeat(40)}]};
 const rows=feedRows(r,now,false,{});
 assert.equal(rows.filter(x=>x.id==='outlawsxnft').length,1);
 assert.equal(rows.some(x=>x.id==='alias'),false);
 assert.equal(rows.find(x=>x.id==='outlawsxnft').conflict,true);
 const newCard=rows.find(x=>x.id==='new-drop');assert.equal(newCard.status,'unconfirmed');assert.equal(newCard.at,null);assert.equal(newCard.walletKey,undefined);
 assert.deepEqual(filterFeed(rows,'','lammb',[],now),[]);assert.deepEqual(filterFeed(rows,'','wallet',[],now),[]);
 assert.deepEqual(filterFeed(rows,'nEw','all',[],now).map(x=>x.id),['new-drop']);
});
test('marketplace summary requires the expected chain and a nonzero validated contract',()=>{
 const row={chain:'robinhood',collection_slug:'testing',collection_name:'Test',contract_address:contract};
 assert.deepEqual(discoverySummaries({drops:[row,{...row,chain:'ethereum'},{...row,contract_address:'0x'+'0'.repeat(40)}]},now),[{slug:'testing',name:'Test',contract,at:now}]);
});


const wearers='0xb94f7011dae3f7a909a2c5b62b4dbcaa16e81b28';
const pinned={...drop,slug:'wearers',name:'Wearers',contract:wearers,at:now-9_000_000};
const fresh={key:'wearers',terms:{timestamp:now/1000,open:now/1000-300,close:now/1000+3600,block:100,nativePriceWei:'1000000000000000',walletCap:10,collectionRemaining:52}};
test('fresh contract terms win over stale marketplace fields without duplicating the collection',()=>{
 const profile={slug:'wearers-rmt',name:'Wearers',id:'curated',artwork:'/projects/wearers.webp'};
 const base=feedRows({frames:[{at:now,drops:[pinned]}]},now,false,{wearers:profile});
 const rows=mergePublicMintRows(base,[fresh],now,{wearers:profile});
 const entries=rows.filter(x=>x.id==='wearers');
 assert.equal(entries.length,1);
 const [row]=entries;
 assert.deepEqual([row.status,row.price,row.remaining,row.walletKey,row.onChain.block,row.artwork],['observed','0.001',52,'wearers',100,profile.artwork]);
 assert.equal(filterFeed(rows,'wearers','public',[],now).length,1);
 assert.equal(filterFeed(rows,'wearers','free',[],now).length,0);
 assert.equal(base.find(x=>x.id==='wearers').status,'stale');
});
test('expired, closed or hidden contracts cannot resurrect old public terms',()=>{
 const base=feedRows({frames:[{at:now,drops:[pinned]}]},now,false,{});
 const expired=mergePublicMintRows(base,[fresh],now+130_000,{}).find(x=>x.id==='wearers');
 assert.deepEqual([expired.status,expired.price,expired.remaining,expired.onChain],['unconfirmed',null,null,undefined]);
 const closed=mergePublicMintRows(base,[{...fresh,terms:{...fresh.terms,close:now/1000-1}}],now,{}).find(x=>x.id==='wearers');
 assert.equal(closed.status,'closed');assert.ok(!closed.kinds.includes('public'));
 assert.equal(mergePublicMintRows(base,[],now,{}).some(x=>x.id==='wearers'),false);
});
test('approved contract aliases merge, but a matching name cannot overwrite a different contract',()=>{
 const base=feedRows({frames:[{at:now,drops:[{...pinned,slug:'safe-alias'}]}]},now,false,{});
 const mapped=mergePublicMintRows(base,[fresh],now,{}).filter(x=>x.contract===wearers);
 assert.equal(mapped.length,1);assert.equal(mapped[0].onChain.block,100);
 const wrong=feedRows({frames:[{at:now,drops:[{...pinned,contract}]}]},now,false,{});
 assert.equal(mergePublicMintRows(wrong,[fresh],now,{}).find(x=>x.id==='wearers').onChain,undefined);
});

test('view groups prioritize current evidence without mistaking a contract for an open mint',()=>{
 const row={id:'base',name:'Base',at:now-20,ends:now+20,checked:now-100,status:'observed',conflict:false};
 const fresh={...row,id:'live'};
 const stale={...row,id:'stale',checked:now-7_200_001};
 const future={...row,id:'future-check',checked:now+15_001};
 const expired={...row,id:'expired',ends:now};
 const early={...row,id:'early',status:'announced',checked:null,at:now+100};
 const later={...early,id:'later',at:now+200};
 const conflict={...early,id:'conflict',conflict:true};
 const contractOnly={...row,id:'contract',status:'unconfirmed',chainIdentityBlock:1};
 const discoveredLater={...contractOnly,id:'recent-chain',mintActivity:{through:20}};
 const groups=groupRadarRows([later,fresh,stale,future,expired,early,conflict,contractOnly,discoveredLater],now);
 const ids=collection=>collection.map(x=>x.id);
 assert.deepEqual(ids(groups.active),['live']);
 assert.deepEqual(ids(groups.calendar),['early','later']);
 assert.deepEqual(ids(groups.discovered),['recent-chain','contract']);
 assert.deepEqual(ids(groups.other),['stale','future-check','expired','conflict']);
 assert.equal(radarDisplayStatus(stale,now),'stale');
 assert.equal(radarDisplayStatus(expired,now),'unconfirmed');
});
test('upcoming private terms retain their own price and source timestamp alongside a public phase',()=>{
 const phase={id:'vip',kind:'gtd',label:'VIP',start:now+60_000,end:now+120_000,currency:'0x'+'0'.repeat(40),wei:'0',limit:1,cap:null};
 const paid={...phase,id:'public',kind:'public',start:now-120_000,end:now+30_000,wei:'1000000000000000'};
 const record={...pinned,at:now-2000,active:paid.id,phases:[paid,phase]};
 const [row]=mergePublicMintRows(feedRows({frames:[{at:now,drops:[record]}]},now,false,{}),[fresh],now,{}).filter(x=>x.id==='wearers');
 assert.deepEqual(row.kinds,['public']);
 const [future]=filterFeed([row],'','all',[],now,true);
 assert.equal(future.status,'upcoming');assert.equal(future.at,phase.start);assert.deepEqual(future.kinds,['gtd']);
 assert.equal(future.price,'0');assert.equal(future.free,true);assert.equal(future.checked,record.at);
 assert.equal(future.walletKey,undefined);assert.equal(future.onChain,undefined);
 assert.deepEqual(filterFeed([row],'','gtd',[],now),[future]);
 assert.deepEqual(filterFeed([row],'','free',[],now),[future]);
 assert.deepEqual(filterFeed([row],'','public',[],now),[row]);
 assert.deepEqual(filterFeed([row],'','wallet',['wearers'],now,true),[]);
 assert.deepEqual(filterFeed([{...row,phasesCheckedAt:now-7_200_001}],'','gtd',[],now),[]);
 assert.deepEqual(filterFeed([{...row,status:'exhausted'}],'','gtd',[],now),[]);
});

test('phase and wallet filters reject ended, expired or conflicting opportunities',()=>{
 const open={id:'foo',name:'Foo',at:now-5000,ends:now+5000,checked:now,status:'observed',conflict:false,
   kinds:['public'],phases:[],free:true,walletKey:'foo'};
 for(const changed of [{ends:now},{checked:now+30_000},{conflict:true},{status:'closed'},{status:'exhausted'}]){
  for(const filter of ['public','free','wallet'])assert.deepEqual(filterFeed([{...open,...changed}],'',filter,['foo'],now),[]);
 }
 const pastAnnouncement={...open,status:'announced',checked:null};
 assert.deepEqual(filterFeed([pastAnnouncement],'','free',[],now),[]);
});
