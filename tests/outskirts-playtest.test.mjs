import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {buildSync} from 'esbuild';
const {outputFiles:[{text}]}=buildSync({stdin:{contents:"export * from './lib/server/outskirts-feedback';export * from './lib/outskirts-playtest';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const m=await import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));
const input={visitor:'badeabb0-cdef-4267-abcd-123456abcdef',language:'en',device:'iphone',category:'controls',outcome:'lost',rating:4,message:'  The touch controls are readable.  '};
const fixed=Date.parse('2026-11-30T15:00:00Z');
class Bucket{
 records=new Map;
 async put(key,data,opts){assert.equal(opts.onlyIf.etagDoesNotMatch,'*');if(this.records.has(key))return null;this.records.set(key,data);return {key};}
 async list({prefix,limit}){assert.equal(limit,40);return {truncated:false,objects:[...this.records.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))};}
 async get(key){return {json:async()=>JSON.parse(this.records.get(key))};}
}
test('feedback validates enums and bounds, never accepts a client clock or build',()=>{
 assert.equal(m.parsePlaytestReport({...input,build:'forged',createdAt:'yesterday'}).data.message,'The touch controls are readable.');
 for(const bad of [null,[],{...input,visitor:'bad'},{...input,rating:'4'},{...input,message:'long'.repeat(240)},{...input,message:'has a null \x00 inside'},{...input,device:'[arbitrary device]'}])assert.throws(()=>m.parsePlaytestReport(bad));
});
test('conditional feedback write is durable, one daily report per visitor, and excludes raw visitor IDs',async()=>{
 const b=new Bucket();assert.deepEqual(await m.storePlaytestReport(b,input,fixed),{ok:true});
 await assert.rejects(m.storePlaytestReport(b,input,fixed),err=>err.status===429);
 const r=await m.readPlaytestReports(b,new URLSearchParams({build:m.archivedPlaytestVersion}),fixed);
 assert.equal(r.day,'2026-11-30');assert.equal(r.reports.length,1);assert.equal(r.reports[0].build,m.archivedPlaytestVersion);assert.ok(!JSON.stringify(r).includes(input.visitor));
 assert.equal((await m.readPlaytestReports(b,new URLSearchParams('day=2026-11-29'),fixed)).reports.length,0);
 await assert.rejects(m.readPlaytestReports(b,new URLSearchParams('day=2026-11-31'),fixed));
});
test('WF008.1 stores only consented coarse device data and keeps all historical inboxes and daily locks',async()=>{
 const b=new Bucket(),req={...input,format:4,category:'construction',message:'',shareDevice:false,browser:'safari',email:'unused',userAgent:'unused',build:'untrusted'};
 for(const category of m.communityTopics)assert.equal(m.parsePlaytestReport({...req,category}).data.category,category);
 for(const field of ['visitor','device','browser','email','userAgent','outcome'])assert.ok(!(field in m.parsePlaytestReport(req).data));
 assert.equal(m.parsePlaytestReport({...req,shareDevice:true}).data.browser,'safari');
 assert.throws(()=>m.parsePlaytestReport({...req,shareDevice:true,browser:'arbitrary'}));
 assert.throws(()=>m.parsePlaytestReport({...req,message:'example@invalid.test'}),e=>e.code==='feedback_privacy');
 assert.throws(()=>m.parsePlaytestReport({...req,message:'0x'+'a'.repeat(40)}),e=>e.code==='feedback_privacy');
 await m.storePlaytestReport(b,input,fixed);await m.storePlaytestReport(b,{...req,format:2},fixed);await m.storePlaytestReport(b,{...req,format:3},fixed);await m.storePlaytestReport(b,req,fixed);
 assert.equal((await m.readPlaytestReports(b,new URLSearchParams({build:m.previousCommunityVersion}),fixed)).reports[0].build,'wf008-v1');
 const prior=await m.readPlaytestReports(b,new URLSearchParams({build:m.priorCommunityVersion}),fixed);
 assert.equal(prior.reports.length,1);assert.equal(prior.reports[0].build,'wf007-v1');
 await assert.rejects(m.storePlaytestReport(b,req,fixed),e=>e.status===429);
 const current=await m.readPlaytestReports(b,new URLSearchParams(),fixed);
 assert.equal(current.reports.length,1);assert.equal(current.reports[0].build,m.outskirtsVersion);
 assert.equal(current.reports[0].category,'construction');assert.equal(current.reports[0].build,'wf008-1');
 const archived=await m.readPlaytestReports(b,new URLSearchParams({build:m.archivedPlaytestVersion}),fixed);
 assert.equal(archived.reports.length,1);assert.equal(archived.reports[0].category,'controls');
 await assert.rejects(m.readPlaytestReports(b,new URLSearchParams({build:'unknown'}),fixed));
});
test('share card and locale canonicals are route-specific, player runtime suppresses private QA hooks',()=>{
 for(const lang of ['en','es']){
  const meta=m.outskirtsMetadata(lang);
  assert.equal(meta.alternates.canonical,'https://rmtlaunch.fun'+m.outskirtsPath[lang]);
  assert.equal(meta.twitter.card,'summary_large_image');assert.equal(meta.twitter.images[0].width,1200);assert.equal(meta.twitter.images[0].height,600);
  assert.doesNotMatch(meta.description,/303|mint|holder|blockchain/i);
 }
 const html=readFileSync('archive'+m.outskirtsRuntime,'utf8');const js=html.match(/src="\.\/(assets\/[^"]+\.js)"/)[1];
 const gameDir=dirname('archive'+m.outskirtsRuntime);
 assert.ok(readFileSync(join(gameDir,js)).length);
 const bundles=readdirSync(join(gameDir,'assets')).filter(file=>file.endsWith('.js')).map(file=>readFileSync(join(gameDir,'assets',file),'utf8'));
 for(const bundle of bundles)assert.doesNotMatch(bundle,/window\.foundry|stopRecording|sourceRigNodes|lammbs\.outskirts\.wf001\.(save|pref)\.v1/);
 assert.ok(bundles.some(bundle=>bundle.includes('lammbs.outskirts.community.v1.save')));
});

test('multiple topics are additive and validate against the existing primary category',()=>{
 const req={...input,format:4,topics:['controls','graphics','performance']};
 assert.deepEqual(m.parsePlaytestReport(req).data.topics,req.topics);
 for(const topics of [[],['graphics','controls'],['controls','controls'],['controls','<other>'],'controls'])assert.throws(()=>m.parsePlaytestReport({...req,topics}));
 assert.equal(m.parsePlaytestReport({...req,topics:undefined}).data.topics,undefined);
 assert.equal(m.parsePlaytestReport({...req,format:2}).data.topics,undefined);
});
