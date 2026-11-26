import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {Miniflare,Response as WorkerResponse} from 'miniflare';

// Capture public, read-only RPC evidence in Node first. The isolated Worker
// replays only those exact responses and has no access to the live network.
const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(root,'dist/server'),cfg=JSON.parse(await readFile(path.join(out,'wrangler.json'),'utf8'));
const providers=new Set(['https://rpc.mainnet.chain.robinhood.com','https://robinhood.rpc.pinax.network']);
const methods=new Set(['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_getStorageAt','eth_call']);
const wallet='0x000000000000000000000000000000000000dead';
const capture=[];
const {outputFiles}=await build({stdin:{contents:"export {publicMintWalletRead} from './lib/server/lammb-mint-wallet';",resolveDir:root},
 bundle:true,platform:'node',format:'esm',write:false});
const {publicMintWalletRead}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const originalFetch=globalThis.fetch;
let proof;
try{
 globalThis.fetch=async (url,init)=>{
  const target=new URL(url);
  assert.ok(providers.has(target.origin)&&target.pathname==='/'&&!target.search&&init.method==='POST');
  const calls=JSON.parse(init.body);
  assert.ok(Array.isArray(calls)&&calls.length<=24&&calls.every(x=>methods.has(x.method)));
  const reply=await originalFetch(url,init);
  const body=await reply.text();
  assert.ok(Buffer.byteLength(body)<=524_288);
  capture.push({url:target.origin,request:init.body,status:reply.status,body});
  return new Response(body,{status:reply.status,headers:reply.headers});
 };
 proof=await publicMintWalletRead('guns-of-the-hood',wallet);
}finally{globalThis.fetch=originalFetch;}
assert.ok(capture.length>=3&&proof.block>0);

const pending=[...capture], misses=[];
let allowReplay=true;
// The test hooks only replay already captured responses. Unmatched requests
// are rejected locally and never forwarded to a network.
const outboundService=async request=>{
 const target=new URL(request.url),body=await request.text();
 const index=allowReplay&&request.method==='POST'&&target.pathname==='/'&&!target.search?
  pending.findIndex(p=>p.url===target.origin&&p.request===body):-1;
 if(index<0){
  misses.push({host:target.hostname,method:request.method});
  return new WorkerResponse('RPC request not in the local replay',{status:503});
 }
 const [match]=pending.splice(index,1);
 return new WorkerResponse(match.body,{status:match.status,headers:{'content-type':'application/json'}});
};
const modules=(await readdir(out,{recursive:true})).filter(p=>p!==cfg.main&&/\.m?js$/.test(p));
const wf={modules:[cfg.main,...modules].map(p=>({type:'ESModule',path:path.join(out,p)})),modulesRoot:out,
 compatibilityDate:cfg.compatibility_date,compatibilityFlags:cfg.compatibility_flags,
 bindings:{RMT_PUBLIC_MINT_FINDER:'1',RMT_NFT_DISCOVERY_PUBLIC:'1'},d1Databases:{DB:'rmt-mint-smoke'},r2Buckets:{BUCKET:'rmt-mint-smoke'},
 assets:{directory:path.join(root,'dist/client'),routerConfig:{has_user_worker:true}},outboundService};
const mf=new Miniflare(wf);
const origin='https://rmtlaunch.fun';
const api=(from=origin,slug='guns-of-the-hood')=>mf.dispatchFetch(origin+'/api/lammb-mint-wallet',{
 method:'POST',headers:{origin:from,'content-type':'application/json'},body:JSON.stringify({wallet,slug}),
});
try{
 const db=await mf.getD1Database('DB');
 for(const f of (await readdir(path.join(root,'drizzle'))).filter(p=>p.endsWith('.sql')).sort()){
  const sql=await readFile(path.join(root,'drizzle',f),'utf8');
  const statements=sql.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean);
  if(statements.length)await db.batch(statements.map(x=>db.prepare(x)));
 }
 const bucket=await mf.getR2Bucket('BUCKET');
 const {block,timestamp,nativePriceWei,open,close,walletCap,collectionRemaining}=proof;
 await bucket.put('intelligence/public-mint-finder-v1.json',JSON.stringify({attempt:Date.now(),rows:[{key:'guns-of-the-hood',
  terms:{block,timestamp,nativePriceWei,open,close,walletCap,collectionRemaining}}]}));
 const sample = {chainIdentityBlock:block,slug:'screened-replay', name:'Screened Replay',contract:'0x'+'3'.repeat(40),at:Date.now(),active:null,
  discoveryBlock:block, phases:[{id:'public',kind:'public',start:Date.now()+600_000,end:Date.now()+1_200_000,wei:'0',
  currency:'0x'+'0'.repeat(40),limit:1,cap:null}],remaining:null,minted:null};
 await bucket.put('intelligence/autonomous-mint-radar-v1.json',JSON.stringify({at:Date.now(),
  rows:[{drop:sample,projectId:'guns-of-the-hood'},{drop:{...sample,slug:'hidden-sample',name:'Hidden Sample'},projectId:'hidden-test'}]}));
 const intel=await mf.dispatchFetch(origin+'/api/mint-radar/intelligence');
 assert.equal(intel.status,200);
 const intelligence=await intel.json();
 assert.ok(Array.isArray(intelligence.events)&&Array.isArray(intelligence.data));
 for(const [route,heading] of [['/mint-radar','Mint highlights'],['/es/mint-radar','Acuñaciones destacadas']]){
  const page=await mf.dispatchFetch(origin+route);
  assert.equal(page.status,200,route);
  const html=await page.text(), markup=html.replace(/<script[\s\S]*?<\/script>/g,'');
  assert.ok(markup.includes(heading),route);
  assert.equal((markup.match(/<strong>Screened Replay<\/strong>/g)??[]).length,1,route);
  assert.ok(!markup.includes('<strong>Hidden Sample</strong>'),route);
  assert.ok(!markup.includes('opensea.io/collection/screened-replay'),route);
  assert.ok(markup.includes(route.startsWith('/es/')?'Fuentes de la colección':'Collection evidence')||
    markup.includes(route.startsWith('/es/')?'Contrato detectado':'Contract found'),route);
  if(open <= timestamp && close - timestamp > 86400 && collectionRemaining > 0){
   assert.ok(markup.includes(route.startsWith('/es/') ? 'Abiertas al consultar' : 'Open at last check'),route);
   assert.doesNotMatch(markup, /<strong>\d+ d \d+ h<\/strong>/);
  }
  assert.ok(!markup.includes('Public mint finder')&&!markup.includes('Buscador de acuñaciones públicas'),route);
  assert.equal((markup.match(/<strong>Guns of the Hood<\/strong>/g)??[]).length,1,route);
 }
 for(const route of ['/operations','/es/operations']){
  const response = await mf.dispatchFetch(origin + route);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.doesNotMatch(html, /href="\/lammb-vault#wallet-access"/);
 }
 assert.equal((await api('https://unrelated.invalid')).status,403);
 assert.equal((await api(origin,'unreviewed-contract')).status,400);
 assert.equal(pending.length,capture.length);
 const response=await api();
 const body=await response.json();
 assert.equal(response.status,200,JSON.stringify({body,misses}));
 assert.equal(response.headers.get('cache-control'),'no-store');
 assert.deepEqual(body,proof);
 assert.equal(pending.length,0);
 // Keep this isolated check simple: a hidden listing must not reach the RPC mock.
 const now=Date.now();
 await db.prepare("INSERT INTO project_controls (project_id,visibility,created_at,updated_at) VALUES ('guns-of-the-hood','hidden',?,?)").bind(now,now).run();
 const callsLeft=pending.length;
 assert.equal((await api()).status,404);
 assert.equal(pending.length,callsLeft);
 assert.deepEqual(misses,[]);
 await db.prepare("DELETE FROM project_controls WHERE project_id='guns-of-the-hood'").run();
 allowReplay=false;
 const unavailable=await api();
 assert.equal(unavailable.status,503);
 assert.equal((await unavailable.json()).publicRemaining,undefined);
 console.log(JSON.stringify({check:'built-worker-wallet-replay',httpStatus:response.status,
  block:body.block,publicStatus:body.publicStatus,publicRemaining:body.publicRemaining,providers:[...new Set(capture.map(p=>new URL(p.url).host))],
  english:true,spanish:true,hiddenDenied:true,crossOriginDenied:true,outageWithheld:true}));
}finally{await mf.dispose();}
