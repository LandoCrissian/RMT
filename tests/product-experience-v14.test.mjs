import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';

const file=path=>readFileSync(path,'utf8');
const importTs=async path=>import('data:text/javascript;base64,'+Buffer.from(transformSync(file(path),{loader:'ts',format:'esm'}).code).toString('base64'));
const {spanishText}=await importTs('lib/spanish-ui.ts');
const {localizedPath}=await importTs('lib/public-locales.ts');
const {signInHref,continuationFromSearch}=await importTs('lib/account-navigation.ts');

test('builder entry uses the two existing journeys and respects each intake setting',()=>{
 const invite=file('components/BuilderInvitation.tsx'),hub=file('components/Hub.tsx');
 assert.match(invite,/if\(!submissionsOpen&&!claimsOpen\)return null/);
 assert.match(invite,/\{submissionsOpen\?<.*onClick=\{onSubmit\}/s);
 assert.match(invite,/\{claimsOpen\?<.*onClick=\{onFind\}/s);
 assert.match(hub,/discoveryLanding&&<BuilderInvitation.*onSubmit=\{openStudioApplication\} onFind=\{findBuilderProject\}/s);
 assert.match(hub,/function findBuilderProject\(\).*window.scrollTo\(\{top:0,behavior:'instant'\}\).*searchRef.current\?\.focus\(\{preventScroll:true\}\)/s);
 assert.doesNotMatch(invite,/fetch\(|localStorage|sessionStorage|recordSiteMetric/);
});
test('claim sign-in preserves the existing project and language without changing proof',()=>{
 const view=file('components/ClaimProject.tsx');
 assert.match(view,/signInHref\(localized\("\/#claim\/" \+ encodeURIComponent\(project.id\)\)\)/);
 assert.match(view,/RMT ownership verification for \$\{project.name\}: \$\{claim.verificationCode\}/);
 assert.match(view,/path==="wallet"&&options\?\.walletContract&&session\.userId/);
 for(const label of ['Create my proof code','Submit ownership proof']) assert.ok(view.includes('{t("'+label+'")}'));
 for(const language of ['en','es']){
  const claim=localizedPath('/#claim/1kiss',language);
  const href=new URL(signInHref(claim),'https://rmtlaunch.fun');
  assert.equal(continuationFromSearch(href.search)?.href,claim);
  assert.equal(href.pathname,language==='es'?'/es':'/');
 }
});
test('acquisition, paused intake and manual proof copy are localized',()=>{
 for(const label of ['You build it. We help people discover it.','Find my project','New ownership claims are temporarily paused.',
 'New project applications are temporarily paused.','Sign in to claim','Claim your project','Submit ownership proof',
 'Nothing changes until it’s approved.','Sign in to submit a free listing and track its review. No wallet is required to apply.'])
  assert.notEqual(spanishText(label),label);
});
test('promotional source cards are standalone and approval-neutral',()=>{
 for(const lang of ['en','es']){
  const svg=file('examples/builder-acquisition/rmt-builder-invite-'+lang+'.svg');
  assert.match(svg,/viewBox="0 0 1200 630"/);
  assert.ok(svg.includes('xml:lang="'+lang+'"'));
  assert.doesNotMatch(svg,/<(?:image|script|foreignObject)\b/);
  assert.match(svg,/rmtlaunch\.fun/);
 }
});
