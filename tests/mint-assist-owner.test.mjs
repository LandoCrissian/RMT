import assert from 'node:assert/strict';
import {test} from 'node:test';
import {relayMintAssist} from '../lib/server/mint-assist-relay.mjs';

const origin='https://rmtlaunch.fun';
const upstream='https://lammb-mint-assist.wise-elf-8473.chatgpt.site';
const env={RMT_MINT_ASSIST_SITES_TOKEN:'test-dispatch-token',RMT_MINT_ASSIST_BRIDGE_SECRET:'6'.repeat(64)};
const request=(path,init)=>new Request(origin+path,init);
const signIn=path=>'/?continue='+encodeURIComponent(path)+'#account';
const noRelay=()=>{throw Error('Unexpected relay');};

test('guests see RMT sign-in and members cannot load scripts or scheduling data',async()=>{
  let calls=0;
  const fetcher=()=>{calls++;throw Error('Unexpected relay');};
  for(const [status,route] of [[401,'/mint-assist/?lang=es'],[403,'/mint-assist/'],[401,'/mint-assist/app.mjs'],[403,'/mint-assist/api/testnet-delivery']]){
    const r=await relayMintAssist(request(route),env,async()=>status,signIn,fetcher);
    assert.equal(r.status,status);
    assert.match(r.headers.get('cache-control'),/no-store/);
    assert.doesNotMatch(await r.text(),/wise-elf|private.schedul/);
  }
  assert.equal(calls,0);
});

test('only the pinned owner beta and vetted operations receive the two server credentials',async()=>{
  const req=request('/mint-assist/api/scheduling/schedule',{method:'POST',headers:{origin,
    'content-type':'application/json',cookie:'private-session','oai-authenticated-user-id':'forged','x-rmt-mint-bridge':'overridden-by-server'},
    body:'{"signature":"test-fixture"}'});
  const r=await relayMintAssist(req,env,async()=>200,signIn,async(url,init)=>{
    assert.equal(url.href,upstream+'/rmt-owner-bridge/api/scheduling/schedule');
    assert.equal(init.redirect,'manual');
    assert.equal(init.headers.get('origin'),upstream);
    assert.equal(init.headers.get('cookie'),null);
    assert.equal(init.headers.get('oai-authenticated-user-id'),null);
    assert.equal(init.headers.get('x-rmt-mint-bridge'),env.RMT_MINT_ASSIST_BRIDGE_SECRET);
    assert.equal(init.headers.get('oai-sites-authorization'),'Bearer '+env.RMT_MINT_ASSIST_SITES_TOKEN);
    assert.equal(new TextDecoder().decode(init.body),'{"signature":"test-fixture"}');
    return Response.json({id:'fixture-queue'},{headers:{'set-cookie':'stripped','x-private':'stripped'}});
  });
  assert.equal(r.status,200);
  assert.equal(r.headers.get('set-cookie'),null);
  assert.equal(r.headers.get('x-private'),null);
  assert.deepEqual(await r.json(),{id:'fixture-queue'});
});

test('rejects cross-site writes, mainnet transfer endpoints, identity bootstrap and oversized inputs',async()=>{
  for(const [path,method,headerOrigin,status,body] of [
    ['/api/scheduling/draft','POST','https://other.test',403,'{}'],
    ['/api/scheduling/schedule','POST',origin,413,'x'.repeat(8193)],
    ['/api/scheduling/identity','POST',origin,404,'{}'],
    ['/api/scheduling/draft','GET',origin,404],
    ['/api/stash','GET',origin,404],
    ['/api/receipt','GET',origin,404],
    ['/%61pi/scheduling/job','POST',origin,404,'{}'],
  ]){
    const r=await relayMintAssist(request('/mint-assist'+path,{method,headers:{origin:headerOrigin,'content-type':'application/json'},body}),env,async()=>200,signIn,noRelay);
    assert.equal(r.status,status,path);
  }
});

test('missing credentials, redirect and unexpected sign-in HTML fail closed',async()=>{
  for(const [cfg,response] of [
    [{},Response.json({ok:true})],
    [env,Response.redirect('https://untrusted.test')],
    [env,new Response('foreign login',{headers:{'content-type':'text/html'}})],
  ]){
    const r=await relayMintAssist(request('/mint-assist/api/radar'),cfg,async()=>200,signIn,async()=>response);
    assert.equal(r.status,503);
    assert.equal(r.headers.get('location'),null);
  }
  const path=await relayMintAssist(request('/mint-assist?lang=es'),env,async()=>200,signIn,noRelay);
  assert.equal(path.status,308);
  assert.equal(path.headers.get('location'),'/mint-assist/?lang=es');
});
