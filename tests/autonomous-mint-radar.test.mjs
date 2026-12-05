import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';
const {outputFiles}=await build({plugins:[{name:'recorded-goth-cutover',setup(build){
 build.onResolve({filter:/forward-anchor$/},()=>({path:'anchor',namespace:'fixture'}));
 build.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:"export const forwardAnchor={block:123181651,hash:'0x'+'0'.repeat(64),chainId:4663,timestamp:1795610000};"}));
}}],stdin:{contents:"export * from './lib/server/autonomous-mint-radar';export * from './lib/server/chain-project-screen';export {scanDiscovery} from './lib/server/nft-discovery';export {sortMintIntake} from './lib/server/public-mint-intake';export {catalog,administrativeCatalog} from './lib/server/repository';export {projectShowcase} from './lib/server/project-showcase';export {homepageRecentProjects} from './lib/project-discovery';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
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

test('a contract name is bounded ABI text and only an exact router read confirms mint terms',async()=>{
 const word=n=>BigInt(n).toString(16).padStart(64,'0');
 const nameBytes=name=>{const v=Buffer.from(name,'utf8');return '0x'+word(32)+word(v.length)+v.toString('hex').padEnd(Math.ceil(v.length/32)*64,'0')};
 assert.equal(u.screenedContractName(nameBytes('ZenithX')), 'ZenithX');
 for(const name of ['https://example.net','Free Airdrop','Connect Wallet','testing','test NFT 32','dgbe5tyb 5tb collection','Fake\u202eProject','12345','A'.repeat(81)])
  assert.equal(u.screenedContractName(nameBytes(name)),null);
 assert.equal(u.screenedContractName(nameBytes('ZenithX')+'0'),null);
 const from=Number(fixture.schedules[0].blockNumber), through=Number(fixture.schedules.at(-1).blockNumber);
 const evidence=(await u.scanDiscovery(source,'phases',from,through)).at(-1), s=evidence.schedule;
 const rpcTerms='0x'+[s.priceWei,s.starts,s.ends,s.walletCap,s.feeBps,Number(s.restrictedFeeRecipient)].map(word).join('');
 assert.equal(u.corroboratedChainPhase(evidence,rpcTerms).start,s.starts*1000);
 assert.equal(u.corroboratedChainPhase(evidence,null),null);
 assert.equal(u.corroboratedChainPhase(evidence,rpcTerms.slice(0,-64)+word(2)),null);
});

test('chain-first inserts yield public IDs despite taxonomy triggers and keep moderation intact',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
  for(const f of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')).sort())sql.exec(await readFile('drizzle/'+f,'utf8'));
  function prepare(query,params=[]){return {bind:(...args)=>prepare(query,args),
   all:async()=>({results:sql.prepare(query).all(...params)}),first:async()=>sql.prepare(query).get(...params)};}
  const db={prepare},now=Date.now(),drop={contract:'0x'+'c'.repeat(40),slug:'chain-4663-'+'c'.repeat(40),
   name:'Screened Cypress',chainIdentityBlock:123,at:now,active:null,phases:[],remaining:null,minted:null};
  const rows=await u.populateUnclaimed(db,[drop],now);
  assert.equal(rows.length,1);
  const id=rows[0].projectId;
  assert.deepEqual(await u.populateUnclaimed(db,[drop],now),rows);
  const bucket={get:async()=>({json:async()=>({at:now,rows})})};
  assert.equal((await u.readAutonomousMintDrops(bucket,db,now)).length,1);
  assert.ok(!(await u.catalog(db)).projects.some(p=>p.id===id),'chain identity alone does not publish to the storefront');
  assert.ok((await u.administrativeCatalog(db)).projects.some(p=>p.id===id),'moderation remains available');
  assert.equal((await u.projectShowcase(db,id)).project.id,id,'old Radar links still work');
  assert.ok(!u.homepageRecentProjects((await u.projectShowcase(db,id)).projects,now).some(p=>p.id===id));
  const asset='fe000000-0000-4000-b000-00000000000f';
  const edit={summary:'Screened Cypress is a collection of generative forest scenes released by the Cypress team.',
    stage:'live',category:'Community',website:'https://cypress.example.org/',launchUrl:'https://cypress.example.org/',xProfile:'',links:[]};
  sql.prepare("UPDATE project_controls SET payload_json=? WHERE project_id=?").run(JSON.stringify(edit),id);
  assert.ok(!(await u.catalog(db)).projects.some(p=>p.id===id),'reviewed text and website without artwork are insufficient');
  sql.prepare(`INSERT INTO control_project_artwork (id,project_id,uploader_id,object_key,kind,mime,width,height,byte_size,digest,status,created_at)
    VALUES(?,?,'fixture','fixture-art','logo','image/png',640,640,1024,?,'ready',?)`).run(asset,id,'a'.repeat(64),now);
  sql.prepare("UPDATE project_controls SET artwork_override=1,logo_asset_id=? WHERE project_id=?").run(asset,id);
  const released=(await u.catalog(db)).projects.find(p=>p.id===id);
  assert.equal(released?.artwork.logo.id,asset);
  assert.equal(released.listedAt,new Date(now).toISOString(),'promotion does not rewrite first-listing history');
  assert.ok(u.homepageRecentProjects([released],now).length===1);
  assert.deepEqual(u.homepageRecentProjects([released],now+48*3600000),[]);

  sql.prepare("UPDATE project_controls SET visibility='hidden' WHERE project_id=?").run(id);
  await u.populateUnclaimed(db,[drop],now);
  assert.equal((await u.readAutonomousMintDrops(bucket,db,now)).length,0);
  assert.equal(await u.projectShowcase(db,id),null,'moderated records are unavailable even as direct Radar links');
 }finally{sql.close();}
});
