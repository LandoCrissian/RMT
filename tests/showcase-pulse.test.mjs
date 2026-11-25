import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {buildSync} from 'esbuild';

const compiled=buildSync({stdin:{contents:`
  export {projectAccent,showcaseArtwork} from './lib/showcase-artwork';
  export {seedProjects} from './lib/catalog';
  export {editorialCalendar,editorialCalendarEntry} from './lib/editorial-events';
  export {calendarExport} from './lib/event-export';
  export {projectMomentum,momentumWindow} from './lib/server/project-momentum';
  export {localizedPath,publicRouteLanguage} from './lib/public-locales';`,resolveDir:process.cwd()},
  bundle:true,write:false,format:'esm',platform:'node'});
const api=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
const project=(id)=>api.seedProjects.find(p=>p.id===id);

test('showcase preserves square and wide wordmark artwork without losing scenic banners or reviewed overrides',()=>{
  assert.equal(api.showcaseArtwork(project('exit-liquidity-society-packs')).mode,'preserve');
  assert.equal(api.showcaseArtwork(project('cubist-hoods')).mode,'preserve');
  assert.equal(api.showcaseArtwork(project('tmo-initiates')).mode,'preserve');
  assert.equal(api.showcaseArtwork(project('the-syndicate')).mode,'cinematic');
  assert.deepEqual(api.showcaseArtwork(project('suited-apes')),{image:'/projects/suited-apes-official-hero.webp',mode:'cinematic'});
  const approved={...project('the-syndicate'),presentation:{hero:'/media/control-project-artwork/fixture',accent:'#FF304A'}};
  assert.equal(api.projectAccent(approved),'#FF304A');
  assert.equal(api.showcaseArtwork(approved).image,'/media/control-project-artwork/fixture');
  assert.equal(api.showcaseArtwork({...approved,presentation:{hero:'//fallback.example/image'}}).image,approved.cover);
  assert.equal(api.showcaseArtwork({...approved,presentation:undefined,cover:''}).mode,'none');
});

test('announced Fight Night, snapshot and holder mint stay distinct, with correct UTC and downloadable dates',()=>{
  const projectRows=[project('suited-apes')];
  const entries=api.editorialCalendar(projectRows);
  assert.deepEqual(entries.map(e=>new Date(e.startsAt).toISOString()),['2026-11-28T02:00:00.000Z','2026-11-30T07:59:00.000Z','2026-11-30T12:00:00.000Z']);
  assert.equal(api.editorialCalendar(projectRows,entries[0].startsAt+1).length,2);
  assert.equal(api.editorialCalendar([],entries[0].startsAt).length,0);
  assert.equal(api.editorialCalendar(projectRows,entries.at(-1).startsAt+1).length,0);
  assert.ok(entries.every(e=>e.endsAt===null && e.editorial && !e.featured && e.es.title));
  assert.equal(api.editorialCalendarEntry(projectRows[0],'missing'),undefined);
  for(const event of entries)assert.deepEqual(api.editorialCalendarEntry(projectRows[0],event.id),event);
  assert.match(api.calendarExport(api.editorialCalendarEntry(projectRows[0],'suited-apes-mutant-mint')),/DTSTART:20261130T120000Z/);
  assert.equal(api.localizedPath('/events/'+entries[2].id,'es'),'/es/events/'+entries[2].id);
  assert.equal(api.publicRouteLanguage('/es/events/'+entries[2].id),'es');
});

test('momentum requires stronger unique audience growth and excludes hidden, unknown and sparse projects',async(t)=>{
  const now=Date.parse('2026-11-25T18:00:00Z'),raw=new DatabaseSync(':memory:');t.after(()=>raw.close());
  raw.exec(`CREATE TABLE analytics_events (project_id TEXT,day TEXT,kind TEXT,visitor TEXT);
    CREATE TABLE submissions(id TEXT,status TEXT);
    CREATE TABLE project_controls(project_id TEXT,source TEXT,visibility TEXT);
    INSERT INTO project_controls VALUES ('lammbs','existing','hidden');`);
  const insert=raw.prepare('INSERT INTO analytics_events VALUES (?,?,?,?)');
  for(const p of ['suited-apes','lammbs','not-public','vamps','the-syndicate']){
    for(let i=0;i<(p==='vamps'?7:12);i++)insert.run(p,'2026-11-24','project_view','visitor-'+i);
    for(let i=0;i<(p==='the-syndicate'?10:2);i++)insert.run(p,'2026-11-16','project_view','visitor-'+i);
    for(let i=0;i<20;i++)insert.run(p,'2026-11-25','project_view','today-'+i);
  }
  for(let i=0;i<20;i++)insert.run('vamps','2026-11-24','project_view','visitor-0');
  for(let i=0;i<20;i++)insert.run('vamps','2026-11-24','impression','impression-'+i);
  for(let i=0;i<20;i++)insert.run('vamps','2026-11-24','project_view','');
  const db={prepare(sql){return {bind(...args){return {async all(){
    const statement=raw.prepare(sql);return {results:statement.all(Object.fromEntries(args.map((v,i)=>[String(i+1),v])))};
  }};}};}};
  assert.deepEqual(api.momentumWindow(now),{start:'2026-11-11',current:'2026-11-18',end:'2026-11-25'});
  assert.deepEqual(await api.projectMomentum(db,now),[{projectId:'suited-apes',visitors:12}]);
});
