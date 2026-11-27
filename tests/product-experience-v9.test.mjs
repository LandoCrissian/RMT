import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import sharp from 'sharp';
const {outputFiles:[bundle]}=await build({stdin:{contents:"export * from './lib/project-discovery';export {seedProjects} from './lib/catalog';export * from './lib/responsive-project-art';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false});
const mod={exports:{}};new Function('module','exports','require',bundle.text)(mod,mod.exports,createRequire(import.meta.url));
const {seedProjects,discoverProjects,rankDiscoveryProjects,sortDiscoveryMatches,paginateDiscoveryProjects,responsiveProjectArt}=mod.exports;
test('shared relevance ranking preserves pagination, alternate sorts, and scope',()=>{
 for(const language of ['en','es'])for(const query of ['sui','a','@Diggy','0x0000000000000000000000000000000000000000','coleccionables','']){
  const options={language,query,savedIds:seedProjects.map(p=>p.id)};
  const rank=rankDiscoveryProjects(seedProjects,options);
  assert.deepEqual(discoverProjects(seedProjects,{...options,pageSize:5}),paginateDiscoveryProjects(rank,{pageSize:5}));
  for(const sort of ['name','recent'])assert.deepEqual(discoverProjects(seedProjects,{...options,sort,page:2}),paginateDiscoveryProjects(sortDiscoveryMatches(rank,sort),{page:2}));
 }
});
test('responsive derivatives are smaller, have the same crop, and retain original fallbacks',async()=>{
 const manifest=JSON.parse(readFileSync('lib/responsive-project-art.json','utf8'));
 for(const [source,entry] of Object.entries(manifest)){
  const out=responsiveProjectArt(source,'50vw');
  assert.match(out.srcSet,new RegExp(source+' '+entry.width+'w$'));
  for(const [path,width] of entry.variants){
   const meta=await sharp('public'+path).metadata();
   assert.equal(meta.width,width);
   assert.ok(Math.abs(meta.height-width*entry.height/entry.width)<1.01);
   assert.ok(statSync('public'+path).size<statSync('public'+source).size);
  }
 }
 assert.deepEqual(responsiveProjectArt('/media/project-artwork/id','50vw'),{});
});
test('fresh home data is reused without changing explicit invalidation or Radar references',()=>{
 const read=p=>readFileSync(p,'utf8');
 assert.match(read('lib/server/public-home.tsx'),/catalogSeeded=\{!settings.maintenance.enabled\}/);
 const hub=read('components/Hub.tsx');
 assert.match(hub,/catalogSeeded&&!radarReferenceFromLocation/);
 assert.match(hub,/listenForCatalogChanges\(.*refreshCatalog\(true\)/);
 assert.match(hub,/event.persisted.*refreshCatalog\(true\)/);
 assert.doesNotMatch(read('components/Studio.tsx'),/fetch\('\/api\/catalog'/);
});
