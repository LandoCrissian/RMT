import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:"export * from './lib/server/autonomous-mint-radar';export {scanDiscovery} from './lib/server/nft-discovery';export {sortMintIntake} from './lib/server/public-mint-intake';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const u=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const fixture=JSON.parse(await readFile(new URL('./fixtures/robinhood-goth-discovery.json',import.meta.url)));
const source={rpc:async()=>fixture.schedules};
const hex=n=>'0x'+n.toString(16);

test('GOTH replay uses the last finalized schedule, never the earlier opening',async()=>{
 const from=Number(fixture.schedules[0].blockNumber), through=Number(fixture.schedules.at(-1).blockNumber);
 const rows=await u.scanDiscovery(source,'phases',from,through);
 const evidence=rows.at(-1), s=evidence.schedule, now=s.starts*1000-60000;
 const slug='guns-of-the-hood';
 const drop={slug,name:'Guns of the Hood',contract:evidence.contract,at:now,active:null,phases:[
  {id:'open',kind:'public',start:s.starts*1000,end:s.ends*1000,wei:s.priceWei,currency:hex(0).padEnd(42,'0'),limit:s.walletCap}
 ]};
 const radar={frames:[{at:now,drops:[drop]}]};
 assert.equal(u.reconcileAutonomousDrop({evidence,collectionSlug:slug},radar,now).discoveryBlock,through);
 assert.equal(u.reconcileAutonomousDrop({evidence:rows[0],collectionSlug:slug},radar,now),null);
 assert.equal(u.reconcileAutonomousDrop({evidence:{...evidence,schedule:null},collectionSlug:slug},radar,now),null);
 assert.equal(u.sortMintIntake([],rows,new Map([[evidence.contract,slug]]),now).length,0,'pinned GOTH must not be duplicated');
 const unknown='0x'+'3'.repeat(40);
 const unknownEvents=rows.map(row=>({...row,contract:unknown}));
 const candidates=u.sortMintIntake([],unknownEvents,new Map([[unknown,'unknown-nft']]),now);
 assert.equal(candidates.length,1);
 const unknownDrop={...drop,slug:'unknown-nft',name:'Unknown NFT',contract:unknown};
 const unpinned={frames:[{at:now,drops:[unknownDrop]}]};
 assert.equal(u.reconcileAutonomousDrop(candidates[0],unpinned,now).contract,unknown);
 assert.equal(u.reconcileAutonomousDrop(candidates[0],radar,now),null,'contract mismatch');
 assert.equal(u.reconcileAutonomousDrop(candidates[0],unpinned,now+3600000),null,'expired metadata');
});
