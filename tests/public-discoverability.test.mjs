import assert from 'node:assert/strict';
import test from 'node:test';
import {buildSync} from 'esbuild';

const {outputFiles:[{text}]}=buildSync({
  stdin:{contents:`export {availableSitemap} from './lib/server/public-sitemap';
    export {followPublicLink} from './components/public-link';
    export {homepageMetadata,homepageArtwork,flagship,classic,spanishFlagship} from './lib/homepage-art';`,resolveDir:process.cwd()},
  bundle:true,write:false,platform:'node',format:'esm',logLevel:'silent',
});
const {availableSitemap,followPublicLink,homepageMetadata,homepageArtwork,flagship,classic,spanishFlagship}=await import(
  'data:text/javascript;base64,'+Buffer.from(text).toString('base64'));

test('public sitemap advertises the actual canonical routes once and encodes project slugs',async()=>{
  const response=await availableSitemap(async()=>({projects:[{slug:'vamps'},{slug:'lammbs'},{slug:'vamps'},{slug:'<space & /test>'}]}));
  assert.equal(response.status,200);
  assert.match(response.headers.get('content-type'),/^application\/xml/);
  assert.equal(response.headers.get('cache-control'),'no-store');
  const body=await response.text();
  assert.deepEqual([...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(result=>result[1]), [
    'https://rmtlaunch.fun/','https://rmtlaunch.fun/calendar','https://rmtlaunch.fun/guide','https://rmtlaunch.fun/bitcoin-mining',
    'https://rmtlaunch.fun/es','https://rmtlaunch.fun/es/guia','https://rmtlaunch.fun/es/calendar','https://rmtlaunch.fun/apps','https://rmtlaunch.fun/es/apps','https://rmtlaunch.fun/outskirts','https://rmtlaunch.fun/es/outskirts','https://rmtlaunch.fun/operations','https://rmtlaunch.fun/es/operations','https://rmtlaunch.fun/operations/signal-room','https://rmtlaunch.fun/es/operations/signal-room','https://rmtlaunch.fun/mint-radar','https://rmtlaunch.fun/es/mint-radar','https://rmtlaunch.fun/operations/nft-trading','https://rmtlaunch.fun/es/operations/nft-trading','https://rmtlaunch.fun/es/bitcoin-mining','https://rmtlaunch.fun/treasury','https://rmtlaunch.fun/es/treasury',
    'https://rmtlaunch.fun/apps/multisea','https://rmtlaunch.fun/es/apps/multisea',
    'https://rmtlaunch.fun/projects/vamps','https://rmtlaunch.fun/es/projects/vamps',
    'https://rmtlaunch.fun/projects/lammbs','https://rmtlaunch.fun/es/projects/lammbs',
    'https://rmtlaunch.fun/projects/%3Cspace%20%26%20%2Ftest%3E','https://rmtlaunch.fun/es/projects/%3Cspace%20%26%20%2Ftest%3E',
  ]);
  for (const [en,es] of [['https://rmtlaunch.fun/','https://rmtlaunch.fun/es'], ['https://rmtlaunch.fun/guide','https://rmtlaunch.fun/es/guia'], ['https://rmtlaunch.fun/bitcoin-mining','https://rmtlaunch.fun/es/bitcoin-mining'], ['https://rmtlaunch.fun/operations/signal-room','https://rmtlaunch.fun/es/operations/signal-room'], ['https://rmtlaunch.fun/apps/multisea','https://rmtlaunch.fun/es/apps/multisea'], ['https://rmtlaunch.fun/projects/vamps','https://rmtlaunch.fun/es/projects/vamps']]) {
    for (const loc of [en,es]) {
      const entry = body.split('<url>').find(row => row.startsWith('<loc>'+loc+'</loc>'));
      assert.ok(entry.includes('hreflang="en" href="'+en+'"'));
      assert.ok(entry.includes('hreflang="es" href="'+es+'"'));
      assert.ok(entry.includes('hreflang="x-default" href="'+en+'"'));
    }
  }
});

test('a catalog failure keeps crawlers from replacing the sitemap with an empty list',async()=>{
  const response=await availableSitemap(async()=>{throw Error('private connection detail');});
  assert.equal(response.status,503);
  assert.equal(response.headers.get('retry-after'),'300');
  assert.equal(await response.text(),'');
});

test('public link enhancement preserves modified clicks and lets basic clicks open the existing experience',()=>{
  let followed=0,prevented=0;
  const event={button:0,preventDefault(){prevented+=1;}};
  for(const mods of [{button:1},{metaKey:true},{ctrlKey:true},{altKey:true},{shiftKey:true},{defaultPrevented:true}]){
    followPublicLink({...event,...mods},()=>followed++);
  }
  assert.equal(followed,0);
  assert.equal(prevented,0);
  followPublicLink(event,()=>followed++);
  assert.equal(followed,1);
  assert.equal(prevented,1);
});

test('homepage metadata describes the catalog while preserving the selected share art',()=>{
  const meta=homepageMetadata(flagship);
  assert.match(meta.title,/Robinhood Chain Projects/);
  assert.match(meta.description,/independent/);
  assert.equal(meta.alternates.canonical,'https://rmtlaunch.fun/');
  assert.equal(meta.openGraph.images[0].url,'https://rmtlaunch.fun'+flagship);
  assert.equal(meta.twitter.card,'summary_large_image');
  assert.equal(meta.twitter.images[0].url,meta.openGraph.images[0].url);
  assert.equal(meta.twitter.title,'RMT — Explore Robinhood Chain');
  assert.equal(homepageArtwork('/social/home-flagship-v1.jpg'),flagship);
  assert.equal(homepageMetadata(classic).twitter.images[0].url,'https://rmtlaunch.fun'+classic);
  const custom='/media/homepage-art/'+'a'.repeat(64)+'.png';
  assert.equal(homepageMetadata(custom).twitter.images[0].url,'https://rmtlaunch.fun'+custom);
  const es=homepageMetadata(flagship,'es');
  assert.equal(es.alternates.canonical,'https://rmtlaunch.fun/es');
  assert.equal(es.twitter.images[0].url,'https://rmtlaunch.fun'+spanishFlagship);
  assert.match(es.twitter.images[0].alt,/Posibilidades infinitas/);
});
