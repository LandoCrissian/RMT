import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles:[bundle]}=await build({stdin:{contents:"export * from './lib/lammb-mint-radar';export * from './lib/lammb-mint-announcements';export * from './lib/server/lammb-mint-radar';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const {parseRadarDrop,currentPhase,rankRadar,discoverySlugs,radarWatchlist,radarDetailCandidates,mintAnnouncements,priceEth,refreshMintRadar,readMintRadar,hour}=await import('data:text/javascript;base64,'+Buffer.from(bundle.text).toString('base64'));
const now=Date.UTC(2026,10,25,18), address='0x'+'2'.repeat(40), currency='0x'+'0'.repeat(40);
const ph=(id,type,label,override={})=>({uuid:id,stage_type:type,label,price:'0',price_currency_address:currency,max_per_wallet:'1',start_time:new Date(now-1000).toISOString(),end_time:new Date(now+10000).toISOString(),...override});
const info=(slug='wearers',override={})=>({collection_slug:slug,collection_name:slug,chain:'robinhood',contract_address:address,is_minting:true,active_stage:{uuid:'b'},max_supply:'100',total_supply:'89',stages:[ph('a','signed_presale','Allowlist GTD'),ph('b','public_sale','Public',{price:'1000000000000000'})],...override});
test('validates source identity and rejects wrong chain, mismatched slug and invalid contract',()=>{
 for(const z of [{chain:'base'},{collection_slug:'spoof'},{contract_address:'0x123'}])assert.equal(parseRadarDrop(info('wearers',z),'wearers',now),null);
 assert.deepEqual(discoverySlugs({drops:[info(),info('wrong',{chain:'base'}),info('../../path')]}),['wearers']);
 assert.equal(discoverySlugs({error:'bad'}),null);
});
test('source-stated stages, exact native prices, capped supply and stale/ended status',()=>{
 const d=parseRadarDrop(info(),'wearers',now);assert.equal(d.phases[0].kind,'gtd');assert.equal(priceEth(d.phases[1]),'0.001');
 assert.equal(currentPhase(d,now).remaining,11);assert.equal(currentPhase(d,now+2*hour+1).kind,'stale');
 assert.equal(currentPhase(d,now+10000).kind,'unconfirmed');
 const f=parseRadarDrop(info('test',{active_stage:{uuid:'x'},stages:[ph('x','signed_presale','FCFS',{max_token_supply_for_stage:'90'})]}),'test',now);
 assert.equal(currentPhase(f,now).remaining,1);assert.equal(f.phases[0].kind,'fcfs');
 const unknown=parseRadarDrop(info('test',{active_stage:{uuid:'x'},stages:[ph('x','custom','GTD')]}),'test',now);
 assert.equal(unknown.phases[0].kind,'unknown');
 assert.equal(rankRadar([f,d],now)[0].slug,'wearers');
});
function bucket(){let o=null,seq=0;return {get:async k=>k.endsWith('radar-v1.json')?o:null,put:async(k,text,{onlyIf})=>{
 if(onlyIf.etagMatches!==undefined&&onlyIf.etagMatches!==o?.etag||onlyIf.etagDoesNotMatch==='*'&&o)return null;
 const current=JSON.parse(text);o={etag:String(++seq),json:async()=>structuredClone(current)};return o;
 }};}
test('bounded shared lease, public discovery, and append-only observations by contract',async()=>{
 const b=bucket(); let calls=0,phase=0;
 const read=async(url,init)=>{calls++;assert.equal(init.method,undefined);assert.equal(init.redirect,'manual');
 const u=new URL(url),slug=u.pathname.split('/').at(-1);
 return Response.json(u.search?{drops:[info('new-one')]}:info(slug,{total_supply:String(89+phase)}),{headers:{'x-ratelimit-limit':'600','x-ratelimit-remaining':'550'}});
 };
 await Promise.all([1,2].map(()=>refreshMintRadar(b,'long-fixture-token',undefined,now,read)));
 let {r}=await readMintRadar(b,now);assert.equal(calls,6);assert.equal(r.detailOk,4);assert.equal(r.feedOk,2);assert.equal(r.limit,600);assert.equal(r.frames[0].drops[0].slug,'new-one');
 phase++;await refreshMintRadar(b,'long-fixture-token',undefined,now+hour,read);
 ({r}=await readMintRadar(b,now+hour));assert.deepEqual(r.frames.map(f=>f.drops[0].minted),[90,89]);
});
test('429 halts before other reads and honors Retry-After',async()=>{
 const b=bucket();let calls=0;const read=async()=>{calls++;return new Response('',{status:429,headers:{'retry-after':'7200'}})};
 await refreshMintRadar(b,'long-fixture-token',undefined,now,read);await refreshMintRadar(b,'long-fixture-token',undefined,now+hour,read);
 const {r}=await readMintRadar(b,now+hour);assert.equal(calls,1);assert.equal(r.retryAt,now+2*hour);assert.equal(r.status,'http-429');
});

test('rotating discovery retains earlier drops for display without adding them to the execution frame',async()=>{
 const b=bucket(),slugs=['new-1','new-2','new-3','new-4','new-5','new-6'];let calls=0;
 const read=async(url)=>{calls++;const u=new URL(url);return Response.json(u.search?{drops:slugs.map(s=>info(s))}:info(u.pathname.split('/').at(-1)));};
 for(let i=0;i<3;i++)await refreshMintRadar(b,'long-fixture-token',undefined,now+i*hour,read);
 const {r}=await readMintRadar(b,now+2*hour);
 assert.equal(calls,18);
 assert.equal(r.frames[0].drops.length,4);
 const watch=radarWatchlist(r.frames,now+2*hour);
 assert.ok(slugs.every(slug=>watch.some(x=>x.drop.slug===slug)));
 assert.ok(watch.some(x=>x.previous));assert.ok(watch.some(x=>!x.previous));
 assert.equal(radarWatchlist(r.frames,now+26*hour).length,0);
 assert.ok(radarDetailCandidates(slugs,now).includes('officialmutantape'));
});
test('creator watch includes announced free mints without inventing venue links or resolving conflicting times',()=>{
 const found=mintAnnouncements(now);
 assert.deepEqual(found.map(x=>x.id),['founders-lantern','vicehood-rh','outlawsxnft','suited-apes-mutant-mint']);
 assert.deepEqual(found.map(x=>x.accessKind),['public','unverified','unverified','holders']);
 assert.equal(found[0].destination,undefined);
 assert.equal(found[2].windowEnd-found[2].startsAt,30*60_000);
 assert.deepEqual(mintAnnouncements(Date.UTC(2026,11,2)),[]);
});
