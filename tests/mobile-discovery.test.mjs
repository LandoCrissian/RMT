import assert from 'node:assert/strict';
import test from 'node:test';
import {buildSync} from 'esbuild';
const compiled=buildSync({entryPoints:['lib/mobile-discovery.ts'],platform:'node',bundle:true,format:'esm',write:false});
const kit=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
test('directory remembers only supported densities and keeps four grid rows',()=>{
  assert.deepEqual(['2','3','4','1','5',null,'04'].map(kit.parseDensity),[2,3,4,null,null,null,null]);
  assert.deepEqual([null,2,3,4].map(d=>kit.directoryPageSize(d,'grid')),[8,8,12,16]);
  assert.equal(kit.directoryPageSize(4,'list'),8);
});
test('resizing the same result set can keep the top project in its new page',()=>{
  for(const size of [8,12,16]) for(let index=1;index<=41;index++){
    const page=kit.pageForItem(index,size);
    assert.ok((page-1)*size<index&&page*size>=index);
  }
  assert.equal(kit.pageForItem(0,8),1);
});
test('local widget order ignores injected or repeated types and stays bounded',()=>{
  assert.deepEqual(kit.widgetOrder(['library','ignored','library','calendar']),['library','calendar','arrivals','explore']);
  assert.deepEqual(kit.widgetOrder('bad'),['arrivals','calendar','library','explore']);
  assert.deepEqual(kit.moveWidget(kit.widgetOrder(null),'calendar',-1),['calendar','arrivals','library','explore']);
  assert.deepEqual(kit.moveWidget(kit.widgetOrder(null),'arrivals',-1),kit.widgetOrder(null));
});
test('all 35 projects remain reachable across grid sizes and compact mode',async()=>{
 const bundle=buildSync({entryPoints:['lib/project-discovery.ts'],platform:'node',bundle:true,format:'esm',write:false});
 const {paginateDiscoveryProjects}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
 const projects=Array.from({length:35},(_,i)=>({id:String(i)}));
 for(const density of [2,3,4])for(const mode of ['grid','list']){
  const pageSize=kit.directoryPageSize(density,mode);
  const pages=Array.from({length:Math.ceil(35/pageSize)},(_,i)=>paginateDiscoveryProjects(projects,{page:i+1,pageSize}));
  assert.deepEqual(pages.flatMap(p=>p.items),projects);
  assert.equal(pages.at(-1).end,35);
  for(const page of pages)for(const size of [8,12,16]){
   assert.ok(paginateDiscoveryProjects(projects,{page:kit.pageForItem(page.start,size),pageSize:size}).items.includes(page.items[0]));
  }
 }
});
