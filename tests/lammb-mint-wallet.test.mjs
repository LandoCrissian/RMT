import assert from 'node:assert/strict';
import {test} from 'node:test';
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
const {outputFiles:[bundle]}=await build({stdin:{contents:"export * from './lib/lammb-mint-wallet';export {codeMatches,walletMintRead,suitedApeHolderRead} from './lib/server/lammb-mint-wallet';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const {mutantHolderCheck,originalSuitedApeContract,walletDrops,isWalletDrop,publicWalletCheck,ethPrice,codeMatches,walletMintRead,suitedApeHolderRead}=await import('data:text/javascript;base64,'+Buffer.from(bundle.text).toString('base64'));
const enc=(...x)=>'0x'+x.map(n=>BigInt(n).toString(16).padStart(64,'0')).join('');
const terms=enc(100000000000000n,1000,2000,10,1000,1), stats=enc(3,94,100);
test('public check reconciles wallet and collection caps, exact ETH and block evidence',()=>{
 const x=publicWalletCheck(terms,stats,345,1500);
 assert.equal(x.publicRemaining,6);assert.equal(x.publicStatus,'room');assert.equal(x.minted,3);
 assert.equal(x.block,345);assert.equal(ethPrice(x.nativePriceWei),'0.0001');
 assert.equal(publicWalletCheck(terms,enc(9,90,100),345,1500).publicRemaining,1);
 assert.ok(!Object.hasOwn(x,'eligible')&&!Object.hasOwn(x,'wallet'));
});
test('no allocation is projected outside the public phase or when exhausted',()=>{
 assert.equal(publicWalletCheck(terms,stats,345,999).publicStatus,'upcoming');
 assert.equal(publicWalletCheck(terms,stats,345,2000).publicStatus,'closed');
 assert.equal(publicWalletCheck(terms,stats,345,2000).publicRemaining,null);
 assert.equal(publicWalletCheck(terms,enc(10,94,100),345,1500).publicStatus,'wallet-cap');
 assert.equal(publicWalletCheck(terms,enc(2,100,100),345,1500).publicStatus,'sold-out');
});
test('malformed payloads, unsupported slugs, invalid counters and changed code fail closed',async()=>{
 assert.equal(isWalletDrop('__proto__'),false);assert.equal(isWalletDrop('wearers'),true);
 assert.equal(publicWalletCheck(terms,enc(0,130,100),345,1500),null);
 assert.equal(publicWalletCheck(terms,enc(131,100,120),345,1500),null);
 assert.equal(publicWalletCheck(terms,'0x',345,1500),null);
 assert.equal(publicWalletCheck(enc(0,2000,1000,10,0,0),stats,345,1500),null);
 assert.equal(codeMatches('0x00','bc36789e7a1e281436464229828f817d6612f7b477d66591ff96a9e064bcc98a'),true);
 assert.equal(codeMatches('0x01','bc36789e7a1e281436464229828f817d6612f7b477d66591ff96a9e064bcc98a'),false);
 const actions=[];
 await assert.rejects(walletMintRead('wearers','0x'+'ab'.repeat(20),async fn=>fn(async(method,args)=>{actions.push([method,args]);return method==='eth_getCode'?'0x01':args[0].to===walletDrops.wearers.address?stats:terms;},{number:345,timestamp:1500})));
 assert.ok(actions.every(([method,args])=>['eth_getCode','eth_call'].includes(method)&&args[1]==='0x159'));
});
test('browser request is explicit POST with no wallet sign, connect, credential store or transaction methods',()=>{
 const component=readFileSync('components/LammbMintWalletCheck.tsx','utf8');
 const route=readFileSync('app/api/lammb-mint-wallet/route.ts','utf8');
 assert.match(component,/method:'POST'/);assert.match(component,/credentials:'omit'/);
 assert.doesNotMatch(component,/eth_send|personal_sign|window\.ethereum|localStorage/);
 assert.match(route,/readMutation\(request\)/);assert.doesNotMatch(route,/console\.|sessionStorage|eth_send/);
});

test('Mutant holder prerequisite reads only the pinned collection at the verified block',async()=>{
 const wallet='0x'+'ab'.repeat(20),calls=[];
 const chain=async fn=>fn(async(method,args)=>{calls.push([method,args]);return enc(3);},{number:345,timestamp:1500});
 assert.equal(isWalletDrop(mutantHolderCheck),false);
 const result=await suitedApeHolderRead(wallet,chain);
 assert.deepEqual(result,{kind:'holder-balance',holdings:3,block:345,timestamp:1500});
 assert.deepEqual(calls,[['eth_call',[{to:originalSuitedApeContract,data:'0x70a08231'+'0'.repeat(24)+wallet.slice(2),gas:'0x493e0'},'0x159']]]);
 assert.equal(Object.hasOwn(result,'eligible'),false);
 await assert.rejects(suitedApeHolderRead(wallet,async fn=>fn(async()=>null,{number:345,timestamp:1500})));
});
