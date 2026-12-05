import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles:[file]}=await build({entryPoints:['lib/radar-testnet-targets.ts'],write:false,format:'esm'});
const {ownerMintLinks}=await import('data:text/javascript;base64,'+Buffer.from(file.text).toString('base64'));
test('owner scheduling links name a reviewed free testnet phase and expire with its exact window',()=>{
 const target={id:'controlled-private',authority:'controlled-payer',label:'Collection',phaseLabel:'Private allowlist',
  collection:'0x'+'A'.repeat(40),phase:'0x'+'B'.repeat(64),chainId:46630,mintPrice:'0',opens:1001,expires:2000};
 const response={radarHandoffVersion:1,targets:[target]};
 const [link]=ownerMintLinks(response,true,1_000_000);
 assert.equal(link.phase,'Lista de acceso privada');
 const url=new URL(link.href,'https://rmtlaunch.fun');
 assert.equal(url.origin,'https://rmtlaunch.fun');assert.equal(url.pathname,'/mint-assist/');assert.equal(url.hash,'#scheduled');
 assert.deepEqual(Object.fromEntries(url.searchParams),{lang:'es',chain:'46630',authority:target.authority,target:target.id,
  collection:target.collection.toLowerCase(),phase:target.phase.toLowerCase(),opens:'1001',expires:'2000'});
 assert.deepEqual(ownerMintLinks({...response,radarHandoffVersion:0},false,1_000_000),[]);
 assert.deepEqual(ownerMintLinks(response,false,2_000_000),[]);
 for(const change of [{chainId:4663},{phase:'no phase'},{expires:90000},{mintPrice:'1'},{authority:'unknown'}])
  assert.deepEqual(ownerMintLinks({...response,targets:[{...target,...change}]},false,1_000_000),[]);
});
