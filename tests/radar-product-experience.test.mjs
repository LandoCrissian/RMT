import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {outputFiles:[bundle]}=await build({stdin:{
 contents:`export {renderToStaticMarkup} from 'react-dom/server';export {createElement} from 'react';
 export {RadarIntelligence,RadarProjectTimeline} from './components/RadarIntelligence';export {RadarCollectionEvidence,RadarArtwork} from './components/RadarCollectionEvidence';`,
 resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}});
const pkg={exports:{}};new Function('module','exports','require',bundle.text)(pkg,pkg.exports,createRequire(import.meta.url));
const {createElement,renderToStaticMarkup,RadarIntelligence,RadarProjectTimeline,RadarCollectionEvidence,RadarArtwork}=pkg.exports;
const render=(component,props)=>renderToStaticMarkup(createElement(component,props));
const at=Date.UTC(2026,10,26,17);
const events=[
 {id:'a',projectId:'matched',name:'By the River',kind:'announcement',title:'November update',at,href:'/projects/by-the-river#updates'},
 {id:'b',projectId:'other',name:'Second project',kind:'marketplace',at,href:'https://opensea.io/collection/second'},
];
const intel={events,data:[]};
const row={chainIdentityBlock:12,artwork:undefined,market:null,profile:undefined};
test('Radar distinguishes unconfirmed data, listed collection links, and exact evidence',()=>{
 const pending=render(RadarCollectionEvidence,{row,es:false});
 assert.match(pending,/Not confirmed/);assert.match(pending,/Not available yet/);assert.doesNotMatch(pending,/<a |Exact contract match/);
 const listed=render(RadarCollectionEvidence,{row:{...row,market:'https://opensea.io/collection/old'},es:false});
 assert.match(listed,/Collection link/);assert.doesNotMatch(listed,/Exact contract match/);
 const found=render(RadarCollectionEvidence,{row,evidence:{marketplace:'https://opensea.io/collection/exact',website:null,x:null,image:'https://i.seadn.io/art.png',checkedAt:at},es:true});
 assert.match(found,/Coincidencia exacta de contrato/);assert.match(found,/De la colección identificada/);assert.match(found,/Sin confirmar aquí/);assert.match(found,/2026-11-26T17:00:00.000Z/);
 assert.doesNotMatch(render(RadarArtwork,{}),/<img /);
});
test('activity is an opt-in disclosure and route locale applies only to internal links',()=>{
 const html=render(RadarIntelligence,{intel,error:false,es:true,scope:{kind:'all'}});
 assert.match(html,/<details class="radar-intel"><summary>/);
 assert.match(html,/href="\/es\/projects\/by-the-river#updates"/);
 assert.match(html,/href="https:\/\/opensea.io\/collection\/second"/);
 assert.match(html,/2 novedades/);
 assert.match(html,/Actualización publicada del creador/);
});
test('following activity does not confuse account loading, guest or failure with an empty feed',()=>{
 const out=(scope,error=false)=>render(RadarIntelligence,{intel,error,es:false,scope});
 assert.match(out({kind:'loading'}),/Loading your followed projects/);
 assert.match(out({kind:'guest'}),/Sign in to see activity/);
 assert.match(out({kind:'unavailable'}),/Followed projects could not be loaded/);
 assert.match(out({kind:'followed',ids:new Set()}),/Follow a project from its mint details/);
 const scoped=out({kind:'followed',ids:new Set(['matched'])},true);
 assert.match(scoped,/November update/);assert.match(scoped,/Showing the last loaded activity/);
 assert.doesNotMatch(scoped,/Second project/);
});
test('mint browsing precedes optional activity and the storefront keeps its carousel',()=>{
 const feed=readFileSync('components/MintRadarFeed.tsx','utf8'),hub=readFileSync('components/Hub.tsx','utf8');
 assert.ok(feed.indexOf('className="radar-toolbar"')<feed.indexOf('<RadarIntelligence key='));
 assert.match(hub,/<DiscoveryCarousel key=\{item\} kind="arrivals"/);
 assert.match(hub,/className="fresh-radar-link" href=\{path\('\/mint-radar'\)\}/);
});
test('marketplace coverage is reported as pending or partial without implying an event',()=>{
 const view=marketplaceCoverage=>render(RadarIntelligence,{intel:{data:[],events:[],marketplaceCoverage},error:false,es:false,scope:{kind:'all'}});
 assert.match(view('pending'),/OpenSea matches have not been confirmed here yet/);
 assert.match(view('partial'),/OpenSea coverage is partial/);
 assert.match(view('pending'),/0 updates/);
});

test('Radar destinations are native same-tab links, including external evidence and activity',()=>{
 const collection=render(RadarCollectionEvidence,{row:{...row,market:events[1].href},es:false});
 const activity=render(RadarIntelligence,{intel,error:false,es:false,scope:{kind:'all'}});
 const timeline=render(RadarProjectTimeline,{events,es:true});
 for(const html of [collection,activity,timeline]){
  assert.match(html,/href="https:\/\/opensea.io\/collection\/second" rel="noreferrer"/);
  assert.doesNotMatch(html,/target=|window\.open/);
 }
 assert.match(timeline,/href="\/es\/projects\/by-the-river#updates"/);
 const feed=readFileSync('components/MintRadarFeed.tsx','utf8');
 assert.doesNotMatch(feed,/target="_blank"|window\.open/);
});
