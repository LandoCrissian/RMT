import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {buildSync} from 'esbuild';
import sharp from 'sharp';
const {outputFiles:[{text}]}=buildSync({stdin:{contents:"export * from './lib/premium-experience'; export {seedProjects} from './lib/catalog'; export {outskirtsHomeArt,outskirtsArtwork} from './lib/outskirts-playtest';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const m=await import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));
const now=Date.parse('2026-12-02T12:00:00Z');
const floor={wei:'12500000000000000',observedAt:now-60000,expiresAt:now+300000,stale:false};
const offer={kind:'offer',wei:'10000000000000000',observedAt:now-100000,expiresAt:now+500000};

test('the persistent card mode preserves prior gallery/list preferences and rejects arbitrary preferences',()=>{
 assert.equal(m.directoryMode(null,'list'),'compact');assert.equal(m.directoryMode(null,'grid'),'gallery');
 assert.equal(m.directoryMode('market','list'),'market');assert.equal(m.directoryMode('error','unknown'),'gallery');
});

test('offer-to-floor ratio uses native amounts, not USD conversions',()=>{
 assert.equal(m.offerFloorRatio({...floor,cardUsd:{centsPerEth:200000,asOf:now-640000,stale:true}},offer,now),.8);
 assert.equal(m.formatOfferRatio(.8125,'en-US'),'81.3%');assert.match(m.formatOfferRatio(.8125,'es-ES'),/^81,3/);
});

test('a ratio never compares stale, expired, too far apart, invalid or absent quotes',()=>{
 for(const bad of [undefined,{...floor,stale:true},{...floor,expiresAt:now},{...floor,wei:'0'},{...floor,observedAt:now+1}])assert.equal(m.offerFloorRatio(bad,offer,now),undefined);
 for(const bad of [undefined,{...offer,wei:'NaN'},{...offer,observedAt:now-37*60000},{...offer,kind:'none'},{...offer,expiresAt:now-1}])assert.equal(m.offerFloorRatio(floor,bad,now),undefined);
});

test('curated identities distinguish the FOMO4NFT builder from the Hood Survivors collection',()=>{
 const f=m.seedProjects.find(p=>p.id==='fomo4nft'),h=m.seedProjects.find(p=>p.id==='hood-survivors');
 assert.equal(m.profileKind(f,2),'builder');assert.equal(m.profileKind(h,0),'collection');
 assert.equal(f.collections.filter(c=>c.name==='Chain Society').length,1);
 assert.equal(m.seedProjects.some(p=>p.slug==='chain-society'),false);
});

test('the project media archive only admits approved local artwork paths',()=>{
 for(const path of ['/projects/logo.webp','/experiences/image.webp','/media/control-project-artwork/720','/media/project-artwork/image'])assert.ok(m.approvedMediaUrl(path));
 for(const path of ['//projects/logo.webp','/projects/../test.webp','/projects/a.webp?remote=1','https://images.net/cover.webp','/media/profile-artwork/a'])assert.equal(m.approvedMediaUrl(path),false);
});

test('the WF008.1 media and social card are decoded at their native configured sizes',async()=>{
 const expected=[[m.outskirtsHomeArt,960,540,'webp'],['/social/outskirts-wf008-1-yard.webp',1280,720,'webp'],['/social/outskirts-wf008-1-woods.webp',1200,720,'webp'],[m.outskirtsArtwork,1200,600,'jpeg']];
 for(const [path,w,h,fmt] of expected){const meta=await sharp(await readFile('public'+path)).metadata();assert.deepEqual([meta.width,meta.height,meta.format],[w,h,fmt]);}
});
