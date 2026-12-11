const endpoint = 'https://rmtlaunch.fun/api/automation/market-intelligence';
const encoder = new TextEncoder();
const marketplaceHolds = new Set([
  'cooldown', 'cooldown-hold', 'limited', 'rate-limited', 'budget-low',
  'missing-credential', 'credential-rejected', 'not-configured',
]);
const outcomes = new Set([
  ...marketplaceHolds, 'observed', 'recent', 'concurrent', 'duplicate', 'deferred',
  'verified', 'idle', 'not-found', 'identity-mismatch', 'advanced', 'caught-up', 'unverified',
  'unavailable', 'upstream-unavailable', 'incomplete', 'disabled', 'royalty-backlog',
  'not-needed', 'matched', 'schedule-mismatch', 'invalid-contract', 'slug-conflict',
  'invalid-drop', 'upstream-error', 'marketplace-http',
]);
const dispatchFailures=new Set(['transport-timeout','transport-error','redirect-rejected','http-error','non-json','malformed-json','body-timeout','body-read-error','unknown-response']);
const timeouts = {
  'index-recovery': 53_000,
  'nft-radar-enrichment': 45_000, 'nft-discovery-shadow': 105_000,
  'chain-shadow': 85_000, sales: 180_000, 'directory-floors': 45_000, 'directory-offers': 45_000,
};

async function dispatch(operation, key, slot, request) {
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode('rmt-forward-clock-v1\n'+slot+'\n'+operation));
  const signature = Array.from(new Uint8Array(mac), byte=>byte.toString(16).padStart(2,'0')).join('');
  const signal=AbortSignal.timeout(timeouts[operation]);
  let response;
  try {
    response=await request(endpoint,{method:'POST',redirect:'manual',signal,
      headers:{'x-rmt-clock-slot':String(slot),'x-rmt-clock-signature':signature,'x-rmt-market-operation':operation}});
  } catch {
    return {operation,status:signal.aborted?'transport-timeout':'transport-error'};
  }
  const http=response.status;
  if(http>=300&&http<400){
    void response.body?.cancel().catch(()=>{});
    return {operation,http,status:'redirect-rejected'};
  }
  if(!response.ok){
    void response.body?.cancel().catch(()=>{});
    return {operation,http,status:'http-error'};
  }
  if(!/^application\/(?:[\w.+-]+\+)?json(?:\s*;|$)/i.test(response.headers.get('content-type')??'')){
    void response.body?.cancel().catch(()=>{});
    return {operation,http,status:'non-json'};
  }
  let data;
  try { data=await response.json(); }
  catch(error){
    return {operation,http,status:signal.aborted?'body-timeout':error instanceof SyntaxError?'malformed-json':'body-read-error'};
  }
  const primary = typeof data?.status==='object' ? data.status : data;
  const status = outcomes.has(primary?.status) ? primary.status : 'unknown-response';
  // The chain scanner can also report a nested OpenSea check; its public RPC scan stays independent.
  const enrichment = data?.publicRadar?.enrichment;
  const hold = marketplaceHolds.has(status) || marketplaceHolds.has(enrichment?.status) ||
    (status==='marketplace-http' && [401,403,429].includes(primary.code)) ||
    (enrichment?.status==='marketplace-http' && [401,403,429].includes(enrichment.code)) ||
    ['http-429','http-401','http-403','rate-limit-hold'].some(c=>Number(data?.failures?.[c])>0);
  const unavailableLanes = ['phases','mints','deployments'].filter(lane=>data?.lanes?.[lane]?.status==='unavailable');
  return {operation, http:response.status, status, hold, ...(unavailableLanes.length?{unavailableLanes}:{}),
    ...(enrichment?{enrichment:outcomes.has(enrichment.status)?enrichment.status:'unknown-response'}:{})};
}

export async function runForwardClock(scheduledTime, env, request=fetch) {
  const minute = new Date(scheduledTime).getUTCMinutes();
  if (!Number.isSafeInteger(scheduledTime) || scheduledTime<0 || minute%5!==2) throw Error('Unexpected clock invocation.');
  if (!/^[a-f0-9]{64}$/.test(env.RMT_FORWARD_CLOCK_KEY??'')) throw Error('Clock signing key unavailable.');
  const key = await crypto.subtle.importKey('raw',encoder.encode(env.RMT_FORWARD_CLOCK_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const slot = Math.floor(scheduledTime/900_000)*900;
  const discoverySlot = Math.floor(scheduledTime/300_000)*300;
  const operations = minute%15===7
    ? ['nft-radar-enrichment','nft-discovery-shadow',...(minute===7?['sales']:[]),'directory-floors','directory-offers','chain-shadow']
    : ['nft-discovery-shadow'];
  const results = [];
  let hold = false, denied = false;
  for (const operation of operations) {
    const chain = operation==='chain-shadow' || operation==='nft-discovery-shadow';
    if (denied || (hold && !chain)) {
      results.push({operation,status:denied?'skipped-auth':'skipped-market'});
      continue;
    }
    const result = await dispatch(operation,key,operation==='nft-discovery-shadow'?discoverySlot:slot,request);
    results.push(result);
    denied = result.http===401 || result.http===403;
    if (result.hold || result.http===429 || (!chain && dispatchFailures.has(result.status))) hold=true;
  }
  return {slot,discoverySlot,results};
}

export default {
  async scheduled(controller, env) {
    // Admission is persisted by RMT per operation and slot. Never retry a partially dispatched tick.
    controller.noRetry();
    const at=controller.scheduledTime;
    if(new Date(at).getUTCMinutes()%5!==2){
      if(!/^[a-f0-9]{64}$/.test(env.RMT_FORWARD_CLOCK_KEY??''))throw Error('Clock signing key unavailable.');
      const key=await crypto.subtle.importKey('raw',encoder.encode(env.RMT_FORWARD_CLOCK_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);
      const slot=Math.floor(at/60000)*60;
      const result=await dispatch('index-recovery',key,slot,fetch);
      console.log(JSON.stringify({slot,lane:slot%120?'discovery':'market',result}));
      if(!['observed','recent','concurrent','not-needed','cooldown','royalty-backlog'].includes(result.status))throw Error('Recovery tick unavailable');
      return;
    }
    const report = await runForwardClock(at,env);
    console.log(JSON.stringify(report));
    const failures = new Set([...dispatchFailures,'unavailable','upstream-unavailable','upstream-error','marketplace-http','incomplete','credential-rejected','missing-credential','not-configured','disabled']);
    if (report.results.some(r=>r.unavailableLanes?.length || failures.has(r.status) || failures.has(r.enrichment))) {
      throw Error('Forward clock operation failed; see bounded status report.');
    }
  },
};
