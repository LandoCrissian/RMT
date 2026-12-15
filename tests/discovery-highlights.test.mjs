import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {statSync} from 'node:fs';
const {outputFiles:[bundle]}=await build({stdin:{contents:`
 export * from './lib/discovery-highlights';
 export {seedProjects} from './lib/catalog';
 export {pinned,imageFor,visible} from './lib/nft-discovery';
`,resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false});
const module={exports:{}};
new Function('module','exports','require',bundle.text)(module,module.exports,createRequire(import.meta.url));
const {highlights,comparePair,seedProjects,pinned,visible,recommendations,tileArt,imageFor}=module.exports;
const now=Date.UTC(2026,11,15,12);
const projects=visible(seedProjects).map(p=>({...p,listedAt:undefined}));
const args={projects,events:[],unread:[],saved:[],recent:[],now,personal:false,window:null};
test('quiet days have three stable, distinct picks without false claims of activity',()=>{
 const a=highlights({...args,hero:'vamps'});
 assert.equal(a.length,3);
 assert.ok(a.every(c=>c.type==='pick'&&c.project.id!=='vamps'));
 assert.equal(new Set(a.map(c=>c.project.id)).size,3);
 assert.deepEqual(a,highlights({...args,hero:'vamps',projects:[...projects].reverse(),now:now+30000}));
 assert.notDeepEqual(a,highlights({...args,hero:'vamps',now:now+86400000}));
 assert.deepEqual(highlights({...args,projects:[]}),[]);
});
test('upcoming events, new reviews and verified windows obey separate expiry times',()=>{
 const from=130438241;
 const window={from,through:from+4095,start:now-4000,at:now-2000,checked:now-1000,
 rows:[{contract:pinned.get('vamps').contract,tx:'0x'+'8'.repeat(64),last:from,transactions:2,recipients:1,mints:0,transfers:3}]};
 const events=[{id:'previous',title:'Previous',startsAt:now-100},{id:'next',title:'Next',startsAt:now+500}];
 const listed=projects.map(p=>({...p,listedAt:new Date(p.id==='lammbs'?now-200:now+200).toISOString()}));
 const cards=highlights({...args,projects:listed,events,window});
 assert.deepEqual(cards.map(c=>c.type),['event','active','new']);
 assert.equal(cards[0].event.id,'next');assert.equal(cards[1].count,2);assert.equal(cards[2].project.id,'lammbs');
 assert.ok(highlights({...args,projects:listed,events,window,now:now+3*86400000}).every(c=>c.type==='pick'));
 assert.ok(highlights({...args,window:{...window,through:from}}).every(c=>c.type!=='active'));
});
test('only visible saved updates or visits can lead the personal view',()=>{
 const saved=['lammbs','removed'],recent=['vamps'];
 const unread=['removed','lammbs'].map(pid=>({kind:'post',at:now-1000,pid}));
 const rows=highlights({...args,saved,unread,recent,personal:true});
 assert.equal(rows[0].project.id,'lammbs');
 assert.equal(rows[1].type,'resume');
 assert.equal(rows[2].type,'suggestion');
 assert.equal(new Set(rows.map(c=>c.project.id)).size,3);
 assert.deepEqual(highlights({...args,personal:true,saved:['removed'],recent:['hidden']}),[]);
 const recs=recommendations(projects,saved,recent);
 assert.ok(recs.length>0&&recs.every(({p})=>![...saved,...recent].includes(p.id)));
});
test('comparison preserves explicit choices, skips unknowns and uses distinct published ids',()=>{
 const ids=['one','two','three'];
 assert.deepEqual(comparePair(ids,['one','one','hidden'],['three']),['one','three']);
 assert.deepEqual(comparePair(ids,['two','one'],['three']),['two','one']);
 assert.deepEqual(comparePair(ids,[],[]),['one','two']);
 assert.deepEqual(comparePair([],['one'],['two']),[]);
});
test('small discovery art is an existing smaller local variant or the original source',()=>{
 let changed=0;
 for(const p of projects){
  const src=imageFor(p),small=tileArt(p);
  if(src===small)continue;
  changed++;
  assert.ok(statSync('public'+small).size<statSync('public'+src).size);
 }
 assert.ok(changed>0);
});
