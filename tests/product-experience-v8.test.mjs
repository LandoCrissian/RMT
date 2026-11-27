import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
const {outputFiles:[file]}=await build({stdin:{contents:"export * from './lib/utility-presentation'; export {renderToStaticMarkup} from 'react-dom/server'; export {createElement} from 'react'; export * from './components/utility-ui'; export * from './components/UtilityMiningChart'; export * from './components/RmtOperationsNav'; export * from './components/LammbNftPaper';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}});
const pkg={exports:{}};new Function('module','exports','require',file.text)(pkg,pkg.exports,createRequire(import.meta.url));
const {utilityUsd,utilityCount,utilityInstant,utilityTime,renderToStaticMarkup:html,createElement:h,UtilityTime,UtilityStatus,UtilityMiningChart,RmtOperationsNav,LammbNftPaper}=pkg.exports;
test('utility formatting separates observed zero from unknown and uses validated UTC instants',()=>{
 assert.equal(utilityUsd(0,'en'),'$0.00');
 assert.match(utilityUsd(-109,'en'),/-\$1\.09/);
 assert.match(utilityUsd(109,'es'),/1[.,]09/);
 for(const v of [null,undefined,NaN,Infinity,2.5])assert.equal(utilityUsd(v,'en'),'—');
 assert.equal(utilityCount(0,'es'),'0');
 assert.equal(utilityCount(null,'en'),'—');
 assert.equal(utilityInstant(0),null);
 assert.equal(utilityInstant(8_640_000_000_000_001),null);
 assert.match(utilityTime(1795752500000,'es'),/ UTC$/);
 assert.doesNotMatch(html(h(UtilityTime,{at:0})),/<time/);
 assert.match(html(h(UtilityStatus,{tone:'limited'},'Partial coverage')),/data-tone="limited"[^>]*>Partial coverage/);
});
test('navigation uses honest modes, active routes and language availability',()=>{
 const en=html(h(RmtOperationsNav,{active:'paper'})),es=html(h(RmtOperationsNav,{es:true})),owner=html(h(RmtOperationsNav,{active:'mining',owner:true}));
 assert.match(en,/href="\/operations\/nft-trading" aria-current="page">Paper Trading/);
 assert.match(es,/href="\/es\/operations" aria-current="page">Resumen/);
 assert.match(es,/href="\/bitcoin-mining" aria-label="Minería \(en inglés\)"/);
 assert.doesNotMatch(owner,/<nav/);
});
test('paper view preserves the public receipt sentinel and does not mark unverified legacy results as profit',()=>{
 const state={run:1795752500000,fxAt:null,initialEth:null,lastEth:null,cash:2000,realized:0,drawdown:0,inventory:[],checks:{status:'not-checked'},log:[{at:1795752500000,reason:'no-market'}]};
 const en=html(h(LammbNftPaper,{state,es:false})),legacy=html(h(LammbNftPaper,{state,es:true,audit:'unverifiable',receipt:{}}));
 assert.match(en,/No net-positive paper result has been verified yet\./);
 assert.match(en,/<table[^>]*>.*Recent paper decisions/);
 assert.match(en,/datetime="2026-/i);
 assert.match(en,/Booked gas[^<]*—/);
 assert.doesNotMatch(legacy,/md-profit-title/);
 assert.match(legacy,/registros históricos sin verificar/);
});

test('mining chart keeps missing hours as gaps and identifies each series without color',()=>{
 const base=1795752000000;
 const graph=html(h(UtilityMiningChart,{points:[{hour:base,ask:21600,hashvalue:24200},{hour:base+3600000,ask:22000,hashvalue:24500},{hour:base+3*3600000,ask:22400,hashvalue:25100}]}));
 assert.match(graph,/stroke-dasharray="6 4"/);
 assert.match(graph,/d="M[^"]*L[^"]*M[^"]*"/);
 assert.match(graph,/sats per PH\/s-day/);
 assert.match(graph,/Latest rental/);
 const empty=html(h(UtilityMiningChart,{points:[]}));
 assert.match(empty,/Waiting for a verified snapshot/);
 assert.doesNotMatch(empty,/<svg[^>]+role="img"/);
});
