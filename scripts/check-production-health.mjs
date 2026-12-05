// External, read-only probes. Logs only counts and status, never response bodies.
const origin = 'https://rmtlaunch.fun';
const current = value => value && Number.isSafeInteger(value.observedAt) && value.observedAt <= Date.now() && value.expiresAt > Date.now();
const priced = value => current(value) && typeof value.wei === 'string' && /^[1-9][0-9]*$/.test(value.wei);
const checks = [
  ['/api/site-settings', j => typeof j.settings?.maintenance?.enabled === 'boolean'],
  ['/api/catalog', j => Array.isArray(j.projects) && j.projects.length > 0 && Array.isArray(j.categories)],
  ['/api/activity', j => Array.isArray(j.items)],
  ['/api/mint-radar/public-mints', j => j.status === 'ok' && Array.isArray(j.rows) && Number.isSafeInteger(j.chainCheckedAt)],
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
