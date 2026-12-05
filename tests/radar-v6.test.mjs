import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles:[bundle]}=await build({stdin:{contents:`
export * from './lib/radar-intelligence';export * from './lib/server/radar-explorer';export * from './lib/server/radar-lifecycle';
export {keepEnrichedCollections} from './lib/mint-radar-feed';
export {advanceRadarEnrichment} from './lib/server/radar-intelligence';`,resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const v=await import('data:text/javascript;base64,'+Buffer.from(bundle.text).toString('base64'));
const at=1795723932537;
test('both pinned names remain only hints until collection evidence contains the exact Robinhood contract',async()=>{
 for(const [id,slug] of Object.entries(v.acceptanceCases)){
  const address=v.radarAddress(id), source='https://i2c.seadn.io/art.webp';
  const body={collection:slug,contracts:[{chain:'robinhood',address}],image_url:source,banner_image_url:'https://i2c.seadn.io/banner.png',description:'The publisher’s description is long enough for review.',project_url:'https://example.org/',twitter_username:'example'};
  const data=v.collectionEvidence(body,id,slug,{},at);
  assert.equal(data.image,source);
  assert.equal(data.fields.website.value,'https://example.org/');
  assert.equal(data.fields.x.value,'https://x.com/example');
  assert.equal(data.x,null);assert.equal(data.website,null);
  assert.equal(v.radarGraduationReady(data),true);
  assert.equal(v.collectionEvidence({...body,contracts:[{chain:'ethereum',address}]},id,slug,{},at),null);
  assert.equal(v.collectionEvidence({...body,contracts:[{chain:'robinhood',address:'0x'+'b'.repeat(40)}]},id,slug,{},at),null);
 }
 assert.equal(v.radarArtworkUrl('https://i2c.seadn.io.bad.test/cover.png'),null);
});
test('explorer and market stats preserve distinct source times, supply semantics and currencies',()=>{
 const a='0x'+'a'.repeat(40);
 assert.equal(v.explorerMetrics({address_hash:a,type:'ERC-20',total_supply:'999'},a,at),null);
 const stats=v.explorerMetrics({address_hash:a,type:'ERC-721',total_supply:'120',holders_count:'92'},a,at);
 assert.equal(stats.indexedSupply.value,120);assert.equal(stats.holders.value,92);assert.equal(stats.minted,undefined);
 const m=v.radarMarketStats({total:{floor_price:0.25,floor_price_symbol:'ETH',volume:23,volume_symbol:'WETH',sales:0}},'case',at);
 assert.equal(m.floor.value,'0.25 ETH');assert.equal(m.volume.value,'23 WETH');assert.equal(m.sales.value,0);
 assert.equal(v.radarMarketStats({total:{floor_price:1}},'case',at).floor,undefined);
});
test('omit impossible ERC-721 holder counts and keep the indexed supply',()=>{
 const address='0x7a543c61c021e9a5c7949fabdc2f4e0a58088daf';
 const token={address_hash:address,type:'ERC-721',holders_count:'1193',total_supply:'720'};
 const metrics=v.explorerMetrics(token,address,at);
 assert.equal(metrics.holders,undefined);
 assert.equal(metrics.indexedSupply.value,720);
 assert.equal(v.explorerMetrics({...token,type:'ERC-1155'},address,at).holders.value,1193);
 assert.equal(v.explorerMetrics({...token,total_supply:null},address,at).holders.value,1193);
});
test('new finalized evidence must change known configuration and cannot regress the checkpoint',()=>{
 const contract='0x'+'a'.repeat(40),projectId='chain-4663-'+contract.slice(2);
 const rows=(block,limit)=>[{projectId,drop:{contract,name:'Case',discoveryBlock:block,chainIdentityBlock:123,phases:[{kind:'public',start:1,end:2,wei:'1',currency:'ETH',limit}]}}];
 let initial=v.observedConfiguration(rows(100,1),{},at);
 assert.equal(initial.events.length,0);
 let next=v.observedConfiguration(rows(101,2),initial.config,at+1);
 assert.deepEqual(next.events[0].changes,['cap']);
 assert.ok(next.events[0].previousHref.endsWith('/100'));
 assert.equal(v.observedConfiguration(rows(99,3),next.config,at+2).events.length,0);
 assert.equal(v.observedConfiguration(rows(101,2),next.config,at+3).events.length,0);
});

test('a verified collection survives snapshot rotation without asserting mint terms',()=>{
 const id=Object.keys(v.acceptanceCases)[0], slug=v.acceptanceCases[id];
 const d={projectId:id,name:'Observed Collection',marketplace:'https://opensea.io/collection/'+slug,checkedAt:at};
 const [row]=v.keepEnrichedCollections([],[d,d],false);
 assert.equal(row.status,'unconfirmed');assert.equal(row.at,null);assert.equal(row.price,null);assert.equal(row.remaining,null);
 assert.equal(v.keepEnrichedCollections([row],[d],true).length,1);
});
