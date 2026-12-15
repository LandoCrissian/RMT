import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';
import {build} from 'esbuild';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

const {outputFiles:[bundle]} = await build({
  entryPoints:['components/DiscoveryQuote.tsx'], bundle:true, write:false,
  platform:'node', format:'cjs', jsx:'automatic', external:['react','./MarketCurrency'],
});
let currency;
const pkg = {exports:{}};
const require = createRequire(import.meta.url);
new Function('module','exports','require',bundle.text)(pkg, pkg.exports, path =>
  path === './MarketCurrency' ? {useMarketCurrency:() => ({currency})} : require(path));

const now = Date.UTC(2026,11,15,18,30);
const floor = {wei:'2000000000000000', observedAt:now-60000, expiresAt:now+60000, stale:false, cents:200000};
const bid = {kind:'offer', wei:'1000000000000000', observedAt:now-120000, expiresAt:now+60000};
function render({ask, offer, unit='USD', es=false, fallback, usd} = {}) {
  currency = unit;
  const floors = {
    floorFor:id => id === 'one' ? ask : undefined,
    offerFor:id => id === 'one' ? {observation:offer, usd} : {},
  };
  return renderToStaticMarkup(createElement(pkg.exports.default,{id:'one', floors, es, now, fallback}));
}

test('the floor and bid have independent lifetimes and conversions', () => {
  const html = render({ask:floor, offer:bid, usd:{centsPerEth:200000}});
  assert.match(html, /Floor <b>≈\$4.00/);
  assert.match(html, /Bid <b>≈\$2.00/);
  assert.match(html, /OpenSea · 18:28–18:29 UTC/);
  for (const ask of [undefined,{...floor,stale:true},{...floor,expiresAt:now}]) {
    const bidOnly = render({ask, offer:bid, fallback:'Unavailable'});
    assert.match(bidOnly, /Bid <b>0.001 WETH/);
    assert.doesNotMatch(bidOnly, /Floor|Unavailable/);
  }
});

test('the ETH preference uses native units and localized labels', () => {
  const html = render({ask:floor, offer:bid, unit:'ETH', es:true, usd:{centsPerEth:200000}});
  assert.match(html, /Mínimo <b>0.002 ETH/);
  assert.match(html, /Oferta <b>0.001 WETH/);
  assert.doesNotMatch(html, /\$/);
});

test('expired bids, malformed values and empty books never produce prices', () => {
  for (const offer of [{...bid,expiresAt:now},{...bid,kind:'none'},{...bid,wei:'invalid'}]) {
    const askOnly = render({ask:floor, offer});
    assert.match(askOnly, /Floor/);
    assert.doesNotMatch(askOnly, /Bid/);
    assert.equal(render({offer, fallback:'Project summary'}), 'Project summary');
  }
  assert.equal(render(), '');
});
test('last floor has its own time, currency and 24 hour limit, separate from a live bid',()=>{
 const ask={...floor,stale:true,observedAt:now-7200000,expiresAt:now-3600000};
 const html=render({ask,offer:bid});
 assert.match(html,/Last floor <b>0.002 ETH/);
 assert.match(html,/12-15 16:30 UTC/);
 assert.match(html,/Bid <b>0.001 WETH/);
 assert.match(render({ask:{...ask,usdCentsPerEth:100000},es:true}),/Último mínimo <b>≈\$2.00/);
 assert.equal(render({ask:{...ask,observedAt:now-86400000,expiresAt:now-86000000}}),'');
 assert.equal(render({ask:{...ask,observedAt:now+500}}),'');
});
