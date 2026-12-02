import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const hub=read('components/Hub.tsx'), css=read('components/product-experience.css'), es=read('lib/spanish-ui.ts');
test('public entry prioritizes the curated directory and Radar without displacing the carousel',()=>{
 assert.ok(hub.indexOf('discovery-intro-actions')<hub.indexOf('kind="arrivals"'));
 assert.match(hub,/className="directory-jump" onClick=\{focusDirectory\}/);
 assert.match(hub,/\.focus\(\{ preventScroll: true \}\)/);
 assert.match(hub,/<DiscoveryCarousel key=\{item\} kind="arrivals"/);
 assert.doesNotMatch(read('components/mobile-refinement.css'),/discovery-landing>\.page-heading.*clip-path/);
});
test('mobile Vaults is localized, Mint Radar lives in Discover, and account remains reachable',()=>{
 assert.match(hub,/id==='vaults'\?<a key=\{id\} href=\{path\('\/vaults'\)\}/);
 assert.match(hub,/onClick=\{\(\) => go\('account'\)\}/);
 assert.doesNotMatch(hub,/className="nav-item" href=\{path\('\/operations'\)\}/);
 assert.match(hub,/className="fresh-radar-link" href=\{path\('\/mint-radar'\)\}/);
 assert.match(css,/--rmt-touch-target:44px/);
 assert.match(es,/"Library": "Biblioteca"/);
});
test('project destination text comes from the same approved link and is localized',()=>{
 assert.match(hub,/href=\{selected\.launchUrl\}/);
 assert.match(hub,/showcase-launch-context[^\n]+domain\(selected\.launchUrl\)/);
 assert.match(es,/"Opens on": "Se abre en"/);
 assert.match(es,/"Do you build \{project\}\?":/);
});
