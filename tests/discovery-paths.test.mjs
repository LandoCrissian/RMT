import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const out=await build({entryPoints:['lib/discovery-paths.ts'],platform:'node',format:'esm',bundle:true,write:false});
const {pageRange,pageSize,lineup,poster,topics,tour,readTour}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'));
const item=(id,label='Example')=>({id,slug:id,name:id,cover:'/projects/test.webp',links:[{label,url:'https://example.org/'}],accent:'#abc123'});
test('every directory entry is reachable once at each supported size',()=>{
 for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[1366,768]]){
  for(const style of ['list','grid','wide','tiles']){
   const n=pageSize(width,height,style);
   let next=0;
   for(let i=0;i<=pageRange(212,n,0).last;i++){
    const {start,end}=pageRange(212,n,i);assert.equal(start,next);assert.ok(end-start<=n);next=end;
   }
   assert.equal(next,212);
   assert.equal(pageRange(1,n,90).current,0);
   assert.equal(pageRange(0,n,-5).end,0);
  }
 }
});
test('spotlight selection filters unpublished, retired and repeated identifiers',()=>{
 const catalog=[item('vamps'),item('lammbs'),item('outskirts'),item('sentinel'),item('abc')];
 assert.deepEqual(lineup(catalog,[]).map(p=>p.id),['vamps','lammbs']);
 assert.deepEqual(lineup(catalog,['ghost','outskirts','sentinel','abc','abc']).map(p=>p.id),['abc']);
 assert.equal(lineup([{...catalog[0],featured:false}],null).length,0);
 assert.equal(lineup(Array.from({length:10},(_,i)=>item('p'+i)),Array.from({length:10},(_,i)=>'p'+i)).length,6);
});
test('admin art and title override defaults and unsafe colors fall back',()=>{
 const p={...item('vamps','Shadow Crypt'),spotlight:{position:1,headline:'Selected',accent:'url(bad)',artwork:'cover'}};
 assert.equal(poster(p).title,'Selected');
 assert.equal(poster(p).image,p.cover);
 assert.equal(poster(p).tint,'#c5ff45');
});
test('tour prompts require matching published links in both locales',()=>{
 const projects=[item('lammbs','Genesis collection'),item('vamps','VTuber Studio'),item('hoodfi','Look up a name')];
 const en=tour(projects,'intro',false),es=tour(projects,'intro',true);
 assert.equal(en.length,3);
 assert.deepEqual(en.map(s=>s.key),es.map(s=>s.key));assert.notEqual(en[0].answer,es[0].answer);
 assert.equal(tour([{...projects[0],links:[{label:'Genesis collection',url:'javascript:bad'}]}],'intro',false).length,0);
 for(const topic of topics)assert.deepEqual(tour([],topic,true),[]);
});
test('saved tour state rejects broken preferences and duplicate completions',()=>{
 assert.deepEqual(readTour({topic:'admin',done:['a']}),{topic:'intro',done:[]});
 assert.deepEqual(readTour({topic:'make',done:[null,'one','one','two','three','four']}),{topic:'make',done:['one','two','three']});
});
