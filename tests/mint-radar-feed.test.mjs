import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles:[b]}=await build({stdin:{contents:"export * from './lib/mint-radar-feed';export {discoverySummaries} from './lib/lammb-mint-radar';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const {feedRows,filterFeed,discoverySummaries}=await import('data:text/javascript;base64,'+Buffer.from(b.text).toString('base64'));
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
