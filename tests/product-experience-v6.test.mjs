import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';

const {outputFiles:[bundle]}=await build({entryPoints:['lib/library-dashboard.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {libraryBriefing}=await import('data:text/javascript;base64,'+Buffer.from(bundle.text).toString('base64'));
const now=Date.UTC(2026,10,26);
const change=(id,at,update=true)=>({id,name:'Project',slug:'project',title:'Reviewed title',at,update});
const event=(id,startsAt)=>({id,title:'Published event',projectName:'Project',startsAt});
test('briefing shows the latest reviewed change and nearest upcoming event from the existing response',()=>{
 const data={
  changes:[change('earlier',now-100),change('latest',now-1,false),change('future',now+1),change('invalid',NaN)],
  events:[event('later',now+1000),event('nearest',now+1),event('past',now-1),event('invalid',Infinity)],
 };
 const first=libraryBriefing(data,now);
 assert.deepEqual(first.latestChange,data.changes[1]);
 assert.deepEqual(first.nextEvent,data.events[1]);
 assert.deepEqual(first.changes.map(x=>x.id),['earlier','latest']);
 assert.deepEqual(first.events.map(x=>x.id),['later','nearest']);
 assert.equal(libraryBriefing(data,now+2).nextEvent.id,'later');
 assert.equal(libraryBriefing(data,now+1001).nextEvent,null);
 assert.equal(data.changes.length,4);
});
test('the briefing does not invent activity for empty or unavailable data',()=>{
 for(const value of [null,{changes:[],events:[]}]){
  assert.deepEqual(libraryBriefing(value,now),{changes:[],events:[],latestChange:null,nextEvent:null});
 }
});
test('Library uses the same gated recommendation candidates, scopes fetched results and keeps pin filtering transient',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const hub=read('components/Hub.tsx'),dashboard=read('components/LibraryDashboard.tsx'),es=read('lib/spanish-ui.ts');
 assert.match(hub,/storefront.filter\(p=>!saved.includes\(p.id\)&&categoryOverlap\(p\)>0\)/);
 assert.match(hub,/recommendations=\{recommendations\}/);
 assert.match(dashboard,/snapshot\?\.key===snapshotKey\?snapshot:null/);
 assert.match(dashboard,/JSON.stringify\(\[account,ids,refresh\]\)/);
 assert.match(dashboard,/!pinnedOnly\|\|pinSet.has\(p.id\)/);
 assert.doesNotMatch(dashboard,/save\(\{[^}]*pinnedOnly/);
 for(const key of ['Your ecosystem today','Review activity','Next confirmed event','Pinned only','No pinned projects in this view.'])assert.ok(es.includes(JSON.stringify(key)));
});
