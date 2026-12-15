import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
const {outputFiles:[bundle]}=await build({entryPoints:['lib/recent-projects.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {readRecentProjects,rememberRecentProject,visibleRecentProjects}=await import('data:text/javascript;base64,'+Buffer.from(bundle.text).toString('base64'));
const now=Date.UTC(2026,10,26);
test('recent projects expire, order correctly, ignore invalid data and retain a bounded history',()=>{
 const raw=JSON.stringify([{id:'one',at:now-10},{id:'one',at:now-5},{id:'future',at:now+1},{id:'expired',at:now-31*86400000},{id:'https://example.com',at:now},null,{id:'two',at:now-7}]);
 assert.deepEqual(readRecentProjects(raw,now),[{id:'one',at:now-5},{id:'two',at:now-7}]);
 assert.deepEqual(readRecentProjects('{',now),[]);
 const history=JSON.stringify(Array.from({length:20},(_,i)=>({id:'project-'+i,at:now-i})));
 const updated=rememberRecentProject(history,'project-3',now);
 assert.equal(updated.length,12);
 assert.equal(updated[0].id,'project-3');
 assert.equal(updated.filter(v=>v.id==='project-3').length,1);
});
test('history only displays current published project objects in visit order',()=>{
 const visits=['hidden','pending','one','two','three','four','five'].map(id=>({id,at:now}));
 const published=['two','four','five','one','three'].map(id=>({id,name:'Current '+id}));
 assert.deepEqual(visibleRecentProjects(visits,published).map(p=>p.name),['Current one','Current two','Current three','Current four']);
});
test('the storefront projection drives history and recommendations and descriptions precede intelligence',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const h=read('components/Hub.tsx'),l=read('components/LibraryDashboard.tsx');
 assert.match(h,/viewedId=openProjectId\?\?\(showDiscovery\?viewed:undefined\)/);
 assert.match(h,/useRecentProjects\(recentScope,viewedId,section==='library'\|\|showDiscovery,storefront\)/);
 assert.match(h,/onViewed=\{setViewed\}/);
 assert.match(read('components/ExploreRmt.tsx'),/onViewed\?\.\(selected\?\.id\)/);
 assert.match(h,/personalCategories.size\?storefront.filter/);
 assert.ok(h.indexOf('className="showcase-about"')<h.indexOf('<ProjectIntelligence'));
 assert.match(l,/!query.trim\(\)&&<section className="ld-panel ld-briefing"/);
 assert.match(l,/activityAnchor.current\?\.focus\(\)/);
});
