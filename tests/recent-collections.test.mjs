import assert from 'node:assert/strict';
import test from 'node:test';
import {access} from 'node:fs/promises';
import {buildSync} from 'esbuild';

const compiled=buildSync({
  stdin:{contents:`export {recentCollections} from './lib/recent-collections';
    export {novemberCollections} from './lib/november-collections';
    export {seedProjects} from './lib/catalog';
    export {activeCuratedClassification} from './lib/server/taxonomy';
    export {translatedProjectCopy} from './lib/spanish-project-copy';
    export {recentProjects} from './lib/project-discovery';`,resolveDir:process.cwd()},
  bundle:true,write:false,format:'esm',platform:'node',
});
const api=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));

test('new collection listings have unique stable routes, source artwork, and Spanish copy',async()=>{
  assert.equal(new Set(api.seedProjects.map(p=>p.slug)).size,api.seedProjects.length);
  for(const project of [...api.recentCollections,...api.novemberCollections]){
    assert.equal(project.classification.primary,'nft');
    assert.equal(project.claimed,false);
    assert.ok(api.translatedProjectCopy(project,'tagline'));
    assert.ok(api.translatedProjectCopy(project,'description'));
    await access(new URL('public'+project.cover,new URL('../',import.meta.url)));
  }
});

test('marketplace destinations point to the two verified Robinhood Chain collections only',()=>{
  const [exit,cubist,syndicate]=api.recentCollections;
  assert.equal(exit.launchUrl,'https://opensea.io/collection/exit-liquidity-society-packs');
  assert.equal(cubist.launchUrl,'https://opensea.io/collection/cubist-hoods-genesis-bmt-collection');
  for(const listed of [exit,cubist]){
    assert.equal(listed.collections[0].url,listed.launchUrl);
    assert.equal(listed.collections[0].chain,'Robinhood Chain');
  }
  assert.equal(syndicate.stage,'starting');
  assert.equal(syndicate.sourceStatus,'details-pending');
  assert.equal(syndicate.launchUrl,'https://syndicaterhc.org/#collection');
  assert.equal(syndicate.collections,undefined);
  assert.ok(!syndicate.links.some(link=>new URL(link.url).hostname==='opensea.io'));
});

test('curated default categories reflect current labels and exclude archived categories',()=>{
  const defaults=api.recentCollections[1].classification;
  assert.deepEqual(api.activeCuratedClassification(defaults,new Map([['art','New art label'],['communities','Community']])),{
    primary:'art',secondary:['communities'],labels:{art:'New art label',communities:'Community'},
  });
  assert.equal(api.activeCuratedClassification(defaults,new Map()),undefined);
});

test('all requested November listings point to unique Robinhood Chain OpenSea pages without claiming ownership',()=>{
  const slugs=['guns-of-the-hood','digitalhumans','rhmachines','toysrh','hex-lings','rektobear'];
  assert.deepEqual(api.novemberCollections.map(p=>new URL(p.launchUrl).pathname.split('/').at(-1)),slugs);
  for(const project of api.novemberCollections){
    assert.equal(project.collections.length,1);
    assert.equal(project.collections[0].chain,'Robinhood Chain');
    assert.equal(project.collections[0].url,project.launchUrl);
    assert.equal(new URL(project.launchUrl).origin,'https://opensea.io');
    assert.equal(project.claimed,false);
    assert.equal(api.seedProjects.filter(p=>p.collections?.some(c=>c.url===project.launchUrl)).length,1);
  }
});

test('New to RMT shows the latest batch first without removing older listings',()=>{
  const newest=api.recentProjects(api.seedProjects);
  assert.equal(newest.length,6);
  assert.ok(newest.every(p=>p.listedAt==='2026-12-15'));
  assert.deepEqual(new Set(api.recentProjects(api.seedProjects,15).map(project=>project.id)),new Set(['mintropolis','yorozu','pingwallet','truehold','sounder','dexproof','madeonsol',...api.novemberCollections.map(project=>project.id),'fomo4nft','hood-survivors']));
});
