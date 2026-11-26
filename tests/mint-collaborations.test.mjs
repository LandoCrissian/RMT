import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles:[bundle]}=await build({stdin:{contents:"export * from './lib/mint-collaborations';export * from './lib/server/mint-collaborations';export * from './lib/radar-directory';export {marketplaceCandidates} from './lib/server/mint-collaboration-sources';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const {leadFromPost,outreachDraft,readMintLeads,writeMintLeads,classifyBuilderInvite,collectionSlug,radarDirectoryProfiles,marketplaceCandidates}=await import('data:text/javascript;base64,'+Buffer.from(bundle.text).toString('base64'));
const invite='We have GTD spots for communities. Apply with your project.';
const add=(revision,id,team='exampleteam',excerpt=invite)=>({revision,action:'add',source:`https://x.com/${team}/status/${id}`,excerpt});
const review=(revision,id,status)=>({revision,action:'review',id,status});

function fakeBucket(){
 let object=null,version=0;
 return {get:async key=>{assert.match(key,/^private\//);return object;},put:async(key,body,{onlyIf})=>{
  assert.match(key,/^private\//);
  if(object?onlyIf.etagMatches!==object.etag:onlyIf.etagDoesNotMatch!=='*')return null;
  object={etag:String(++version),json:async()=>JSON.parse(body)};
  return object;
 }};
}

test('public source must be a direct X post and source identity is canonical across aliases',()=>{
 const lead=leadFromPost('https://twitter.com/ExampleTeam/status/123?s=21#removed',invite,10);
 assert.equal(lead.source,'https://x.com/exampleteam/status/123');
 assert.equal(lead.status,'review');
 assert.equal(lead.signal,'allocation');
 assert.equal(outreachDraft(lead),null);
 for(const url of ['https://x.com.fake.com/example/status/123','https://x.com@fake.com/example/status/123','http://x.com/example/status/123','https://evil@x.com/example/status/123','https://x.com/example/status/123/photo/1','https://x.com:8080/example/status/123','https://x.com/example','https://x.com/example/status/abc'])assert.throws(()=>leadFromPost(url,invite,10),{status:400});
 assert.throws(()=>leadFromPost(lead.source,'short',10),{status:400});
 assert.throws(()=>leadFromPost(lead.source,'x'.repeat(501),10),{status:400});
});

test('announcements and negative or closed invitations cannot become outreach drafts',async()=>{
 const bucket=fakeBucket();
 const ordinary=['A new mint is coming next week.', 'We are not looking for WL collabs at the moment.','WL applications closed. No more slots for projects.'];
 for(const [i,excerpt] of ordinary.entries()){
  const id=String(20+i),next=await writeMintLeads(bucket,add(i,id,'example',excerpt),i);
  assert.equal(next.leads[0].signal,'unclear');
  await assert.rejects(writeMintLeads(bucket,review(next.revision,id,'draft')),{status:400});
 }
});

test('one draft per team, canonical post deduplication, and team-wide opt-out',async()=>{
 const bucket=fakeBucket();
 const first=await writeMintLeads(bucket,add(0,'21'),1);
 assert.equal(first.revision,1);
 const duplicate=await writeMintLeads(bucket,{...add(1,'21'),source:'https://twitter.com/EXAMPLETEAM/status/21?s=42'},2);
 assert.deepEqual(first,duplicate);
 const second=await writeMintLeads(bucket,add(1,'22'),3);
 const draft=await writeMintLeads(bucket,review(second.revision,'21','draft'),4);
 assert.match(outreachDraft(draft.leads[1]),/LAMMB holders/);
 await assert.rejects(writeMintLeads(bucket,review(draft.revision,'22','draft')),{status:400});
 const opt=await writeMintLeads(bucket,review(draft.revision,'22','opt-out'),5);
 assert.ok(opt.leads.every(lead=>lead.status==='opt-out'&&outreachDraft(lead)===null));
 await assert.rejects(writeMintLeads(bucket,add(opt.revision,'23')),{status:400});
 await assert.rejects(writeMintLeads(bucket,review(opt.revision,'21','draft')),{status:400});
});

test('revision and storage preconditions reject conflicting control updates',async()=>{
 const bucket=fakeBucket();
 const result=await Promise.allSettled([writeMintLeads(bucket,add(0,'31')),writeMintLeads(bucket,add(0,'32'))]);
 assert.equal(result.filter(x=>x.status==='fulfilled').length,1);
 assert.equal(result.find(x=>x.status==='rejected').reason.status,409);
 const saved=await readMintLeads(bucket);
 assert.equal(saved.revision,1);
 assert.equal(saved.leads.length,1);
 await assert.rejects(writeMintLeads(bucket,add(0,'33')),{status:409});
});

test('classifies explicit English or Spanish partnership asks without mistaking ordinary phase labels for invitations',()=>{
 assert.equal(classifyBuilderInvite('Collabs open','Looking for NFT communities. Apply for WL spots.')?.signal,'allowlist');
 assert.equal(classifyBuilderInvite('Invitación a colaborar','Buscamos comunidades y ofrecemos cupos de acceso garantizado.')?.signal,'gtd');
 for(const [title,body] of [
  ['GTD mint scheduled','The GTD phase starts tomorrow. Public mint goes first.'],
  ['WL spots for partners','We are not currently accepting applications.'],
  ['Allowlist collabs now closed','We are opening WL slots for projects.'],
  ['Invitación','Ya no aceptamos solicitudes de proyectos para la lista de acceso.'],
  ['GTD phase','Our team will open the mint soon.']
 ])assert.equal(classifyBuilderInvite(title,body),null);
});

test('opt-out follows an approved linked handle between X and the builder inbox',async()=>{
 const bucket=fakeBucket();
 const candidate={id:'rmt:approved',projectId:'community-1',name:'Example Project',title:'GTD spots for partners',excerpt:invite,publishedAt:10,revision:2,handle:'exampleteam',source:'/projects/example-project#updates'};
 const first=await writeMintLeads(bucket,add(0,'51'),10);
 const tracked=await writeMintLeads(bucket,{action:'track',id:candidate.id,revision:first.revision,sourceRevision:2,status:'opt-out'},11,async()=>candidate);
 assert.ok(tracked.leads.every(x=>x.status==='opt-out'));
 await assert.rejects(writeMintLeads(bucket,add(tracked.revision,'52'),12),{status:400});
});

test('marketplace phases stay separate and fail closed on old, finished, inactive or exhausted evidence',()=>{
 const now=97_000_000,frameAt=now-1000;
 const phase=(id,kind,start,end,cap=null)=>({id,kind,label:id,start,end,cap,wei:'0',currency:null,limit:null});
 const drop=(slug,extra={})=>({slug,name:slug,contract:'0x'+'1'.repeat(40),remaining:100,minted:2,at:frameAt,active:null,phases:[phase('p','gtd',now+1000,now+2000)],...extra});
 const drops=[drop('valid'),drop('active',{active:'a',phases:[phase('a','allowlist',now-100,now+100)]}),drop('inactive',{phases:[phase('a','allowlist',now-100,now+100)]}),drop('not-invite',{phases:[phase('p','public',now+100,now+200)]}),drop('stale',{at:now-7_200_001}),drop('expired',{phases:[phase('e','gtd',now-100,now-1)]}),drop('cap',{phases:[phase('p','gtd',now+100,now+200,2)]}),drop('empty',{remaining:0})];
 const result=marketplaceCandidates([{at:frameAt,drops}],now);
 assert.deepEqual(result.filter(x=>x.phase).map(x=>[x.slug,x.phase.state]),[['active','observed'],['valid','upcoming']]);
 assert.ok(result.every(x=>!('signal' in x)&&!('eligible' in x)));
});

test('unambiguous RMT profile links require exact approved canonical collection paths',()=>{
 const market='https://opensea.io/collection/first-set';
 assert.equal(collectionSlug('https://opensea.io.fake/collection/first-set'),undefined);
 assert.equal(collectionSlug('https://opensea.io/collection/first-set/extra'),undefined);
 const a={id:'one',slug:'project-one',name:'One',launchUrl:market};
 const b={id:'two',slug:'project-two',name:'Two',launchUrl:'https://example.org',collections:[{url:market+'/overview'}]};
 assert.deepEqual(radarDirectoryProfiles([a],['first-set','unlisted']),{'first-set':{slug:'project-one',name:'One',id:'one'}});
 assert.deepEqual(radarDirectoryProfiles([a,b],['first-set']),{});
});
