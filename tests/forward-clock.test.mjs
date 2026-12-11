import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import worker,{runForwardClock} from '../infra/forward-clock.mjs';

const env={RMT_FORWARD_CLOCK_KEY:'ab01'.repeat(16)};
const tick=minute=>Date.UTC(2026,11,5,10,minute);
const endpoint='https://rmtlaunch.fun/api/automation/market-intelligence';

test('scheduler is cron-only and signs the exact operation and UTC slot using the text of the secret',async()=>{
  const config=JSON.parse(await readFile(new URL('../infra/forward-clock.wrangler.jsonc',import.meta.url),'utf8'));
  assert.equal(worker.fetch,undefined);
  assert.equal(config.workers_dev,false);assert.equal(config.preview_urls,false);
  assert.equal(config.observability.traces.enabled,false);assert.equal(config.observability.logs.invocation_logs,true);
  assert.equal(config.routes,undefined);assert.deepEqual(config.triggers.crons,['* * * * *']);
  for(const minute of [7,22,37,52]){
    const seen=[];
    const slot=Math.floor(tick(minute)/900000)*900;
    const report=await runForwardClock(tick(minute),env,async(url,init)=>{
      const op=init.headers['x-rmt-market-operation'];seen.push(op);
      assert.equal(url,endpoint);assert.equal(init.method,'POST');assert.equal(init.redirect,'manual');
      const opSlot=op==='nft-discovery-shadow'?Math.floor(tick(minute)/300000)*300:slot;
      assert.equal(init.headers['x-rmt-clock-slot'],String(opSlot));
      const signature=createHmac('sha256',Buffer.from(env.RMT_FORWARD_CLOCK_KEY,'utf8')).update(['rmt-forward-clock-v1',opSlot,op].join('\n')).digest('hex');
      assert.equal(init.headers['x-rmt-clock-signature'],signature);
      return Response.json({status:'observed',untrustedExtra:'exclude-me'});
    });
    assert.deepEqual(seen,['nft-radar-enrichment','nft-discovery-shadow',...(minute===7?['sales']:[]),'directory-floors','directory-offers','chain-shadow']);
    assert.equal(report.slot,slot);assert.doesNotMatch(JSON.stringify(report),/exclude-me|ab01/);
  }
});

test('intermediate five-minute ticks run only finalized discovery',async()=>{
  for(const minute of [2,12,17,27,32,42,47,57]){
    const report=await runForwardClock(tick(minute),env,async(_,init)=>{
      assert.equal(Number(init.headers['x-rmt-clock-slot']),Math.floor(tick(minute)/300000)*300);
      return Response.json({status:'observed'});
    });
    assert.deepEqual(report.results.map(x=>x.operation),['nft-discovery-shadow']);
  }
});

test('benign nested enrichment is recognized and failed chain lanes are identified under a successful outer result',async()=>{
  const report=await runForwardClock(tick(22),env,async(_,init)=>{
    const op=init.headers['x-rmt-market-operation'];
    if(op==='nft-radar-enrichment')return Response.json({status:{status:'not-needed',ignored:'secret-fixture'}});
    if(op==='nft-discovery-shadow')return Response.json({status:'observed',lanes:{mints:{status:'advanced'},phases:{status:'unavailable'},deployments:{status:'caught-up'}},publicRadar:{enrichment:{status:'not-needed'}}});
    return Response.json({status:'recent'});
  });
  assert.equal(report.results[0].status,'not-needed');
  assert.equal(report.results[1].enrichment,'not-needed');
  assert.deepEqual(report.results[1].unavailableLanes,['phases']);
  assert.doesNotMatch(JSON.stringify(report),/secret-fixture/);
});

test('a shared marketplace cooldown never cancels chain dispatch and no operation is retried',async()=>{
  const seen=[];
  const report=await runForwardClock(tick(7),env,async(_,init)=>{
    const op=init.headers['x-rmt-market-operation'];seen.push(op);
    return Response.json({status:op==='nft-radar-enrichment'?'cooldown-hold':'observed'});
  });
  assert.deepEqual(seen,['nft-radar-enrichment','nft-discovery-shadow','chain-shadow']);
  assert.deepEqual(report.results.filter(x=>x.status==='skipped-market').map(x=>x.operation),['sales','directory-floors','directory-offers']);
  const nested=await runForwardClock(tick(22),env,async(_,init)=>Response.json(init.headers['x-rmt-market-operation']==='nft-discovery-shadow'
    ?{status:'observed',publicRadar:{enrichment:{status:'marketplace-http',code:429}}}:{status:'recent'}));
  assert.equal(nested.results.find(x=>x.operation==='directory-floors').status,'skipped-market');
  assert.equal(nested.results.at(-1).status,'recent');
});

test('invalid bindings, unexpected trigger times and a denied signature fail closed',async()=>{
  const noFetch=()=>assert.fail('Unexpected network request');
  await assert.rejects(runForwardClock(tick(7),{},noFetch),/signing key/);
  await assert.rejects(runForwardClock(tick(7),{RMT_FORWARD_CLOCK_KEY:'AB01'.repeat(16)},noFetch),/signing key/);
  await assert.rejects(runForwardClock(tick(6),env,noFetch),/Unexpected clock/);
  const report=await runForwardClock(tick(7),env,async()=>new Response(null,{status:401}));
  assert.equal(report.results[0].http,401);
  assert.ok(report.results.slice(1).every(x=>x.status==='skipped-auth'));
  let disabledRetries=false;
  await assert.rejects(worker.scheduled({scheduledTime:tick(7),noRetry:()=>{disabledRetries=true;}},{}),/signing key/);
  assert.equal(disabledRetries,true);
});


test('redirects, non-JSON, malformed JSON and transport failures remain distinct without logging response content',async()=>{
 for(const [mock,status,http] of [
   [()=>Response.redirect('https://untrusted.invalid/private-marker',307),'redirect-rejected',307],
   [()=>new Response('<html>private-marker</html>',{headers:{'content-type':'text/html'}}),'non-json',200],
   [()=>new Response('private-marker',{headers:{'content-type':'application/json'}}),'malformed-json',200],
   [()=>new Response(null,{status:503}),'http-error',503],
   [()=>{throw Error('private-marker');},'transport-error',undefined],
 ]){
   let calls=0;
   const report=await runForwardClock(tick(12),env,async(url,init)=>{
     assert.equal(url,endpoint);assert.equal(init.redirect,'manual');calls++;return mock();
   });
   assert.equal(calls,1);assert.equal(report.results[0].status,status);assert.equal(report.results[0].http,http);
   assert.doesNotMatch(JSON.stringify(report),/private-marker|untrusted/);
 }
});

test('scheduled workerd dispatch signs its request and sends it exactly once to the pinned upstream',async t=>{
 const {Miniflare}=await import('miniflare');
 const main=await readFile(new URL('../infra/forward-clock.mjs',import.meta.url),'utf8');
 const seen=[];
 const mf=new Miniflare({compatibilityDate:'2026-05-15',modules:true,bindings:env,script:main,
   outboundService:request=>{
     seen.push({url:request.url,method:request.method,operation:request.headers.get('x-rmt-market-operation'),
       slot:request.headers.get('x-rmt-clock-slot'),signature:request.headers.get('x-rmt-clock-signature')});
     return Response.json({status:'observed'});
   }});
 t.after(()=>mf.dispose());
 const deployed=await mf.getWorker();
 const result=await deployed.scheduled({scheduledTime:tick(12),cron:'2-59/5 * * * *'});
 assert.deepEqual(result,{outcome:'ok',noRetry:true});
 const slot=String(Math.floor(tick(12)/300000)*300);
 assert.deepEqual(seen,[{url:endpoint,method:'POST',operation:'nft-discovery-shadow',slot,
   signature:createHmac('sha256',Buffer.from(env.RMT_FORWARD_CLOCK_KEY,'utf8')).update(['rmt-forward-clock-v1',slot,'nft-discovery-shadow'].join('\n')).digest('hex')}]);
});
test('interleaved ticks dispatch one recovery request with no marketplace operations',async t=>{
 const {Miniflare}=await import('miniflare');
 const script=await readFile(new URL('../infra/forward-clock.mjs',import.meta.url),'utf8'),seen=[];
 const mf=new Miniflare({modules:true,script,compatibilityDate:'2026-05-15',bindings:env,outboundService:r=>{
  seen.push([r.headers.get('x-rmt-market-operation'),r.headers.get('x-rmt-clock-slot')]);return Response.json({status:'not-needed'});
 }});
 t.after(()=>mf.dispose());
 const w=await mf.getWorker();
 for(const m of [5,6])await w.scheduled({scheduledTime:tick(m),cron:'* * * * *'});
 assert.deepEqual(seen,[5,6].map(m=>['index-recovery',String(tick(m)/1000)]));
});
