import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('floor chart sizes the graph, not the disclosure icon',()=>{
 const css=source('components/project-intelligence.css');
 assert.match(css,/\.pi-history summary>svg\{width:16px;height:16px\}/);
 assert.match(css,/\.pi-history \.pi-chart\{[^}]*width:100%;max-width:100%/);
 assert.doesNotMatch(css,/\.pi-history svg\{/);
 const component=source('components/ProjectIntelligence.tsx');
 assert.match(component,/\{hasHistory&&<details/);
 assert.match(component,/<svg className="pi-chart"/);
});

test('changed core workspace controls have Spanish copy',()=>{
 const glossary=source('lib/spanish-ui.ts');
 for(const label of ['Saved data and privacy','Administration','Library sections','Filters and display','Edit {project}','In development','View project page','Profile sections','Manage artwork','Image requirements','Loading followed projects…','Continue with Google']) {
  assert.ok(glossary.includes(JSON.stringify(label)+':'),label);
 }
});
