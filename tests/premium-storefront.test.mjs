import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Featured leads the compact shelves, all discovery rails get the gated catalog',()=>{
 const hub=read('components/Hub.tsx');
 assert.ok(hub.indexOf('<EcosystemSpotlight builder={ecosystemBuilder}')>=0 && hub.indexOf('<EcosystemSpotlight builder={ecosystemBuilder}')<hub.indexOf('kind="arrivals"'));
 assert.doesNotMatch(read('components/EcosystemSpotlight.tsx')+hub,/OutskirtsSpotlight|outskirtsPath|premium-game-link/);
 assert.match(hub,/className="directory-jump" onClick=\{focusDirectory\}/);
 assert.doesNotMatch(hub,/<Research headingRef|RMT Sentinel/);
 assert.doesNotMatch(hub,/<ProjectSpotlights/);
 assert.match(hub,/orderedSpotlights\(storefront\)/);
 assert.match(hub,/<DiscoveryMomentum projects=\{storefront\}/);
 const rails=read('components/DiscoveryPulse.tsx');
 assert.match(rails,/<ProjectMomentumRail projects=\{projects\}/);
 assert.match(rails,/marketEnabled&&<MarketMomentumRail projects=\{projects\}/);
 assert.match(hub,/latest.length\?<DiscoveryCarousel/);
});
test('the storefront snapshots require recent evidence and suppress empty rails',()=>{
 const p=read('components/DiscoveryPulse.tsx');
 assert.match(p,/Date.now\(\)-value.asOf<900_000/);
 assert.match(p,/row.visitors>=8/);
 assert.match(p,/row.sales>0/);
 assert.match(p,/if\(!entries.length\)return null/);
 const spot=read('components/ProjectSpotlights.tsx');
 assert.match(spot,/kind="featured"/);
 assert.match(spot,/RMT creator project/);
 assert.match(spot,/spotlightImage\(project, settings.artwork\)/);
});
