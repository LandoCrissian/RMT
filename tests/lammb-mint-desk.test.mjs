import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {build} from 'esbuild';
const {outputFiles:[bundle]}=await build({stdin:{contents:"export * from './lib/lammb-mint-desk';export {publicRouteLanguage} from './lib/public-locales';export {renderToStaticMarkup} from 'react-dom/server';export {createElement} from 'react';export {LammbLiveRadar} from './components/LammbLiveRadar';export {LammbMintDesk} from './components/LammbMintDesk';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}});
const pkg={exports:{}};new Function('module','exports','require',bundle.text)(pkg,pkg.exports,createRequire(import.meta.url));
const {mintDrops,reviewedDrop,publicRouteLanguage,renderToStaticMarkup,createElement,LammbMintDesk,LammbLiveRadar}=pkg.exports;
test('real reviewed drop records have unique HTTPS venues, positive limits and explicit native prices',()=>{
 assert.equal(new Set(mintDrops.map(d=>d.id)).size,3);
 for(const d of mintDrops){assert.equal(new URL(d.source).origin,'https://opensea.io');assert.equal(d.checked,'2026-11-25');
  for(const p of d.stages){assert.ok(Number.isSafeInteger(p.limit)&&p.limit>0);assert.match(p.priceEth,/^\d+(\.\d+)?$/);}
 }
});
test('observed public phase does not prove wallet eligibility, gas, or a verified funded exit',()=>{
 for(const d of mintDrops){const r=reviewedDrop(d);assert.deepEqual([r.wallet,r.gas,r.exit],[null,null,null]);assert.equal(r.decision,d.state==='ended'?'closed':'unverified');}
 const [drop]=mintDrops;
 assert.equal(reviewedDrop({...drop,stages:[...drop.stages,drop.stages.at(-1)]}).phase,null);
 assert.equal(reviewedDrop({...drop,state:'ended'}).phase,null);
});
test('HTML has visible records without JavaScript, explains missing inputs and links sources',()=>{
 const en=renderToStaticMarkup(createElement(LammbMintDesk,{}));
 const es=renderToStaticMarkup(createElement(LammbMintDesk,{language:'es'}));
 for(const [doc,label] of [[en,'Not checked'],[es,'Sin comprobar']]){
  for(const drop of mintDrops){assert.ok(doc.includes(drop.name));assert.ok(doc.includes(drop.source));}
  assert.equal((doc.match(/<summary>/g)||[]).length,3);
  assert.ok(doc.includes(label));assert.doesNotMatch(doc,/<script|Connect wallet|Mint now|Buy now|NaN/i);
 }
 assert.equal(publicRouteLanguage('/es/lammb-vault/mint-desk'),'es');
});

test('public Mint Radar puts highlights first and wallet tools in a closed bottom drawer in both languages',()=>{
 for(const [language,title] of [['en','Mint highlights'],['es','Acuñaciones destacadas']]){
  const radar=createElement(LammbLiveRadar,{r:null,now:Date.UTC(2026,10,26,2),es:language==='es'});
  const doc=renderToStaticMarkup(createElement(LammbMintDesk,{language,radar}));
  assert.ok(doc.includes(title));
  assert.ok(doc.indexOf('id="mint-highlights"')<doc.indexOf('id="mint-wallet"'));
  assert.match(doc,/<details class="md-wallet radar-wallet" id="mint-wallet">/);
  assert.doesNotMatch(doc,/id="mint-observed"|id="mint-archive"/);
  assert.ok(doc.includes('Announced')||doc.includes('Anunciada'));
  assert.ok(doc.includes(language==='es'?'Filtrar acuñaciones':'Filter mints'));
  assert.ok(doc.includes(language==='es'?'Titulares LAMMB':'LAMMB holders'));
  assert.ok(doc.includes(language==='es'?'¿Preparas una acuñación?':'Launching a mint?'));
  assert.ok(doc.includes((language==='es'?'/es':'/')+'?studio=add#studio'));
  assert.match(doc,/aria-pressed="true">(?:All|Todas)<\/button>/);
 }
 assert.equal(publicRouteLanguage('/es/mint-radar'),'es');
 assert.equal(publicRouteLanguage('/es/operations'),'es');
 assert.equal(publicRouteLanguage('/es/treasury'),'es');
 assert.equal(publicRouteLanguage('/es/operations/nft-trading'),'es');
});
