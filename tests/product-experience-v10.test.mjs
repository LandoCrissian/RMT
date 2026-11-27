import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
const read=p=>readFileSync(p,'utf8');
const {outputFiles:[bundle]}=await build({entryPoints:['lib/public-locales.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {publicRouteLanguage,localizedPath,publicPageAlternates}=await import('data:text/javascript;base64,'+Buffer.from(bundle.text).toString('base64'));

test('mining has explicit locale alternates without rewriting API or owner links',()=>{
 assert.equal(publicRouteLanguage('/es/bitcoin-mining'),'es');
 assert.equal(localizedPath('/bitcoin-mining#markets','es'),'/es/bitcoin-mining#markets');
 assert.equal(localizedPath('/es/bitcoin-mining','en'),'/bitcoin-mining');
 assert.equal(localizedPath('/api/lammb-market/overview','es'),'/api/lammb-market/overview');
 assert.equal(localizedPath('/lammb-vault/market/owner','es'),'/lammb-vault/market/owner');
 assert.equal(publicPageAlternates('mining','es').languages.en,'https://rmtlaunch.fun/bitcoin-mining');
});

test('utility skip links retain an explicit focus target, including the existing Mint Desk anchor',()=>{
 assert.match(read('components/RmtOperationsNav.tsx'),/href=\{"#"\+contentId\}/);
 for(const name of ['RmtPublicOperations','RmtPublicTreasury','RmtNftTrading','LammbMarketDesk','LammbMiningOwner'])assert.match(read('components/'+name+'.tsx'),/id="operations-content" tabIndex=\{-1\}/);
 assert.match(read('components/LammbMintDesk.tsx'),/contentId="mint-desk"/);
});

test('new low-emphasis sidebar color meets normal text contrast against the existing sidebar',()=>{
 const css=read('app/accessibility-v10.css');
 const fg=css.match(/sidebar-foot\{color:#([0-9a-f]{6})\}/)[1];
 const luminance=hex=>hex.match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((v,c,i)=>v+c*[.2126,.7152,.0722][i],0);
 assert.ok((luminance(fg)+.05)/(luminance('101216')+.05)>=4.5);
 assert.match(css,/scroll-padding-block:/);
 assert.match(css,/min-block-size:44px/);
});
