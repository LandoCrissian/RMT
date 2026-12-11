import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {statSync} from 'node:fs';
import {buildSync} from 'esbuild';
const {outputFiles:[{text}]}=buildSync({entryPoints:['lib/app-social.ts'],bundle:true,write:false,format:'esm'});
const {appSocialMetadata,multiSeaCardRevision}=await import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));
test('MultiSea profile publishes separate bilingual social cards without overriding other routes',async()=>{
 for(const lang of ['en','es']){
  const {openGraph,twitter}=appSocialMetadata('multisea',lang);
  const canonical='https://rmtlaunch.fun'+(lang==='es'?'/es':'')+'/apps/multisea';
  assert.equal(openGraph.url,canonical);
  assert.equal(openGraph.locale,lang==='es'?'es_ES':'en_US');
  assert.equal(twitter.card,'summary_large_image');
  assert.equal(twitter.title,openGraph.title);
  assert.equal(twitter.description,openGraph.description);
  assert.equal(twitter.images[0].url,openGraph.images[0].url);
  assert.ok(openGraph.title.startsWith('MultiSea'));
  assert.ok(twitter.images[0].alt.length>20);
  const url=new URL(twitter.images[0].url);
  assert.equal(url.pathname,'/social/multisea-app-center-v'+multiSeaCardRevision+'-'+lang+'.jpg');
  const {width,height,format}=await sharp('public'+url.pathname).metadata();
  assert.deepEqual([width,height,format],[1200,630,'jpeg']);
  assert.ok(statSync("public"+url.pathname).size<150000);
 }
 assert.notEqual(appSocialMetadata('multisea','en').twitter.description,appSocialMetadata('multisea','es').twitter.description);
 assert.deepEqual(appSocialMetadata(undefined,'en'),{});
 assert.deepEqual(appSocialMetadata('other-app','es'),{});
});

test('reviewed apps expose distinct localized share images with canonical links',()=>{
 const urls=new Set();
 for(const slug of ['blockscout','defillama','pons','hoodscan','growthepie','chainlist','noxa','geckoterminal','dexscreener']){
  for(const lang of ['en','es']){
   const {openGraph,twitter}=appSocialMetadata(slug,lang);
   assert.equal(openGraph.url,'https://rmtlaunch.fun'+(lang==='es'?'/es':'')+'/apps/'+slug);
   assert.equal(twitter.card,'summary_large_image');
   assert.equal(twitter.images[0].url,openGraph.images[0].url);
   urls.add(twitter.images[0].url);
  }
 }
 assert.equal(urls.size,18);
});
