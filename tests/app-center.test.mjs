import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildSync} from 'esbuild';
const {outputFiles:[{text}]}=buildSync({stdin:{contents:`
 export * from './lib/app-center';
 export {localizedPath,publicRouteLanguage,appPageAlternates} from './lib/public-locales';
 export {mobileBackRoute} from './lib/mobile-back';
 `,resolveDir:process.cwd()},bundle:true,write:false,format:'esm'});
const {listApps,findApp,reviewedLaunch,parseAppCategory,reviewedAppStopHref,reviewedExternalHref,appProjectAccess,localizedPath,publicRouteLanguage,appPageAlternates,mobileBackRoute}=await import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));

test('catalog contains reviewed guides and does not invent entries for other categories',()=>{
 const ms=findApp('multisea');
 assert.deepEqual(listApps().map(a=>a.slug),['multisea','blockscout','defillama','pons','hoodscan','growthepie','chainlist','noxa','geckoterminal','dexscreener']);
 for(const a of listApps()){
  assert.ok(a.about.en&&a.about.es&&a.subtitle.en&&a.subtitle.es);
  assert.equal(reviewedLaunch(a),a.launchUrl);
  for(const suffix of ['?track=x','#fragment','/wrong']) assert.equal(reviewedLaunch({...a,launchUrl:a.launchUrl+suffix}),null);
  assert.equal(reviewedLaunch({...a,status:'disabled'}),null);
 }
 assert.deepEqual(listApps('marketplaces'),[ms]);
 assert.deepEqual(listApps('games'),[]);
 assert.equal(findApp('not-registered'),undefined);
 assert.equal(parseAppCategory(['tools','games']),undefined);
 assert.equal(parseAppCategory('__proto__'),undefined);
 assert.equal(parseAppCategory('tools'),'tools');
 assert.ok(ms.subtitle.en&&ms.subtitle.es);
});
test('external and opt-in referral destinations are exact and reject unreviewed variants',()=>{
 const origin='https://multisea.io';
 assert.equal(reviewedExternalHref(origin+'/',origin),origin+'/');
 assert.equal(reviewedExternalHref(origin+'/?ref=bude',origin,'bude'),origin+'/?ref=bude');
 for(const url of ['http://multisea.io/','https://multisea.io.evil.test/','https://multisea.io@else.test/','https://user@multisea.io/','https://multisea.io:123/','https://multisea.io/jump','https://multisea.io/#z','https://multisea.io/?ref=bude']){
  assert.equal(reviewedExternalHref(url,origin),null,url);
 }
 for(const suffix of ['?ref=other','?ref=bude&next=x','?ref=bude&ref=bude','?redirect=a'])assert.equal(reviewedExternalHref(origin+'/'+suffix,origin,'bude'),null);
 const source=readFileSync('components/AppCenter.tsx','utf8');
 assert.equal((source.match(/rel="noopener noreferrer"/g)||[]).length,3);
 assert.doesNotMatch(source,/<iframe|<form|\bfetch\(|postMessage|recordSiteMetric|localStorage/i);
});
test('Library and Studio resolve only reviewed catalog bindings and verified ownership',()=>{
 const project={id:'known',visible:true,storefrontReady:true,viewerIsVerifiedOwner:true};
 const allowed={status:'listed',binding:{projectId:'known',state:'approved'}};
 assert.deepEqual(appProjectAccess(findApp('multisea'),project),{canUseProjectBookmark:false,canOpenManagement:false});
 for(const [app,p] of [[allowed,{...project,id:'other'}],[allowed,{...project,visible:false}],[allowed,{...project,storefrontReady:false}],[{...allowed,status:'disabled'},project],[{...allowed,binding:{...allowed.binding,state:'revoked'}},project]]){
  assert.deepEqual(appProjectAccess(app,p),{canUseProjectBookmark:false,canOpenManagement:false});
 }
 assert.deepEqual(appProjectAccess(allowed,{...project,viewerIsVerifiedOwner:false}),{canUseProjectBookmark:true,canOpenManagement:false});
 assert.deepEqual(appProjectAccess(allowed,project),{canUseProjectBookmark:true,canOpenManagement:true});
});
test('regional paths, canonical pairing and safe mobile back include App Center',()=>{
 assert.equal(localizedPath('/apps?category=marketplaces','es'),'/es/apps?category=marketplaces');
 assert.equal(localizedPath('/es/apps/multisea','en'),'/apps/multisea');
 assert.equal(publicRouteLanguage('/es/apps/multisea'),'es');
 assert.equal(appPageAlternates('es','multisea').canonical,'https://rmtlaunch.fun/es/apps/multisea');
 assert.equal(mobileBackRoute('https://rmtlaunch.fun/es/apps/multisea','https://rmtlaunch.fun'),true);
 assert.equal(mobileBackRoute('https://multisea.io/','https://rmtlaunch.fun'),false);
});

test('App Center uses native RMT controls and the original, local MultiSea assets',()=>{
 const source=readFileSync('components/AppCenter.tsx','utf8');
 const css=readFileSync('components/app-center.css','utf8');
 assert.deepEqual([...source.matchAll(/<img\b[^>]*src="([^"]+)"/g)].map(m=>m[1]),['/icons/rmt-mark-v5.png']);
 const brand=findApp('multisea').brand;
 assert.deepEqual([brand.width,brand.height],[1500,502]);
 assert.ok(brand.alt.en&&brand.alt.es);
 for(const [path,digest] of [[brand.banner,'a3c98b42327e85f051cd76d9e893db03b9fdd947beac76a7326d3ac03003f1bd'],[brand.icon,'fac6226fa1b9cda464f0b93155e46d2e46b6e1e4855f19dadd1191eea73b1dca']]){
  assert.match(path,/^\/app-center\/multisea\/[a-z0-9-]+\.webp$/);
  assert.equal(createHash('sha256').update(readFileSync('public'+path)).digest('hex'),digest);
 }
 assert.match(source,/alt=\{brand.alt\[lang\]\}/);
 assert.doesNotMatch(source,/<picture|<iframe|function Waves/);
 assert.match(source,/button button-lime ac-cta/);
 assert.match(readFileSync('components/AppShelf.tsx','utf8'),/a\.slug!==featured\.slug/);
 assert.match(css,/background:var\(--bg\)/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});

test('provider guide entry points are exact, referral-free and unavailable for other providers',()=>{
 const app=findApp('multisea');
 assert.equal(reviewedAppStopHref(app,'collections'),'https://multisea.io/#collections');
 assert.equal(reviewedAppStopHref(app,'launchpad'),'https://multisea.io/launchpad/');
 assert.equal(reviewedAppStopHref(app,'/launchpad?ref=bude'),null);
 for(const candidate of [{...app,status:'disabled'},{...app,slug:'other'},{...app,origin:'https://other.test'},{...app,stops:[]}]){
  assert.equal(reviewedAppStopHref(candidate,'collections'),null);
 }
 assert.match(app.stops[1].description.en,/Demo.*example/);
 assert.match(app.stops[1].description.es,/Demo.*ejemplo/);
});
