import assert from 'node:assert/strict';
import test from 'node:test';
import {buildSync} from 'esbuild';
import {readFileSync} from 'node:fs';
const {outputFiles:[{text}]}=buildSync({entryPoints:['lib/market-display.ts'],write:false,bundle:true,platform:'node',format:'esm'});
const {marketPrice,readMarketCurrency,floorChart}=await import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));
const now=Date.UTC(2026,11,2),h=3_600_000;
const point=(hours,rate=210000,value='20000000000000000')=>({observedAt:now-hours*h,expiresAt:now-hours*h+55*60_000,wei:value,usdCentsPerEth:rate});

test('currency respects native WETH for offers and only displays USD when a valid rate exists',()=>{
 const wei='20000000000000000';
 assert.equal(readMarketCurrency(null),'USD');
 assert.equal(readMarketCurrency('ETH'),'ETH');
 assert.equal(readMarketCurrency('BTC'),'USD');
 assert.deepEqual(marketPrice(wei,210000,'ETH','en','WETH'),{text:'0.02 WETH',unit:'WETH',approximate:false});
 assert.deepEqual(marketPrice(wei,undefined,'USD','en'),{text:'0.02 ETH',unit:'ETH',approximate:false});
 assert.deepEqual(marketPrice(wei,210000,'USD','en'),{text:'≈$42.00',unit:'USD',approximate:true});
 assert.equal(marketPrice(wei,210000,'ETH','es').text,'0,02 ETH');
});

test('floor chart uses verified observations, original USD rates, no invented points and explicit ETH fallback',()=>{
 const history=[point(1),point(8*24),point(2,200000),point(3,100000),point(3,120000),point(-1)];
 const usd=floorChart(history,'USD',now);
 assert.equal(usd.available,true);
 assert.equal(usd.unit,'USD');
 assert.deepEqual(usd.points.map(x=>[x.observedAt,x.value]),[[now-3*h,24],[now-2*h,40],[now-h,42]]);
 const missing=floorChart(history.map(p=>({...p,usdCentsPerEth:undefined})),'USD',now);
 assert.equal(missing.unit,'ETH');assert.equal(missing.available,true);assert.equal(missing.points.length,3);
 assert.equal(floorChart([point(2),point(1)],'USD',now).available,false);
});
test('public vault detail retains a bilingual, read-only disclosure layout',()=>{
 const page=readFileSync('components/RmtVaults.tsx','utf8');
 for(const key of ['overview','eligibility','assets','history'])assert.match(page,new RegExp('id="'+key+'"'));
 assert.match(page,/No verified assets or balances/);
 assert.match(page,/No verified events/);
 assert.doesNotMatch(page,/fetch\(|sendTransaction|connectWallet|approveAllowance/);
 assert.match(readFileSync('components/Studio.tsx','utf8'),/path\('\/vaults\/studio'\)/);
});
