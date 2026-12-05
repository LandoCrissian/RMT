// External, read-only probes. Logs only counts and status, never response bodies.
const origin = 'https://rmtlaunch.fun';
const current = value => value && Number.isSafeInteger(value.observedAt) && value.observedAt <= Date.now() && value.expiresAt > Date.now();
const priced = value => current(value) && typeof value.wei === 'string' && /^[1-9][0-9]*$/.test(value.wei);
// The two collectors publish the same immutable boundary independent of their current tip.
let radarAnchor, marketAnchor;
const validAnchor = a => a?.chainId === 4663 && Number.isSafeInteger(a.block) && a.block > 0 && /^0x[0-9a-f]{64}$/.test(a.hash);
const recentObservation = at => Number.isSafeInteger(at) && at <= Date.now() && at > Date.now()-60*60_000;
const checks = [
  ['/api/site-settings', j => typeof j.settings?.maintenance?.enabled === 'boolean'],
  ['/api/catalog', j => Array.isArray(j.projects) && j.projects.length > 0 && Array.isArray(j.categories)],
  ['/api/activity', j => Array.isArray(j.items)],
  ['/api/mint-radar/public-mints', j => {
    radarAnchor=j.anchor;
    const lanes=j.discovery?.coverage??[];
    return j.status==='ok' && Array.isArray(j.rows) && validAnchor(radarAnchor) &&
      ['phases','mints','deployments'].every(id=>lanes.some(l=>l.id===id && l.state!=='unavailable' &&
        recentObservation(l.at) && Number.isSafeInteger(l.through) && l.through>=radarAnchor.block));
  }],
  ['/api/discovery/market', j => {
    const f=j.forward;
    marketAnchor=f?.anchor;
    return validAnchor(marketAnchor) && f.status==='observed' && recentObservation(f.asOf) &&
      f.from===marketAnchor.block+1 && Number.isSafeInteger(f.through) && f.through>=marketAnchor.block;
  }],
  ['/api/mint-radar/intelligence', j => j.status === 'ok' && Array.isArray(j.data) && j.data.length > 0],
  ['/api/discovery/floors', j => {
    const floors = Object.values(j.quotes ?? {}).filter(priced).length;
    const offers = Object.values(j.offers ?? {}).filter(value => value.kind === 'offer' && priced(value)).length;
    console.log('Current collection quotes', JSON.stringify({floors, offers}));
    return floors > 0 && offers > 0;
  }],
];
await Promise.all(checks.map(async ([path, validate]) => {
  try {
    const response = await fetch(origin + path, {redirect:'error', signal:AbortSignal.timeout(15000), headers:{accept:'application/json'}});
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    if (!validate(await response.json())) throw Error('missing expected live evidence');
    console.log(path, 'verified');
  } catch (error) {
    console.error(path, error.message);
    process.exitCode = 1;
  }
}));

if (!validAnchor(radarAnchor) || !validAnchor(marketAnchor) || radarAnchor.hash!==marketAnchor.hash || radarAnchor.block!==marketAnchor.block) {
  console.error('Forward collector boundaries differ or are unverified');
  process.exitCode=1;
}
