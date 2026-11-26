import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles:[bundle]}=await build({stdin:{contents:"export * from './lib/mint-collaborations';export * from './lib/server/mint-collaborations';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const {leadFromPost,outreachDraft,readMintLeads,writeMintLeads}=await import('data:text/javascript;base64,'+Buffer.from(bundle.text).toString('base64'));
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
