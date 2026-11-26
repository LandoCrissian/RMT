import {parseRadarDrop, radarObject, type Drop, type Radar} from '../lammb-mint-radar';
import {collectionSlug} from '../radar-directory';
import {normalizeName, projectIdentityKey} from '../submission-validation';
import type {Project} from '../catalog';
import {administrativeCatalog} from './repository';
import {publicProjectSql} from './control-visibility';
import {refreshPublicMintIntake} from './public-mint-intake';
import {chainProviders} from './chain-market';
import {replayDiscovery, scanDiscovery} from './nft-discovery';
import {parseBlock} from './lammb-rpc';
import {openSeaCooldown, openSeaRetryAfter, holdOpenSea} from './opensea-cooldown';
import {boundedBody} from './bounded-market-body';
import {readOpenSeaCredential} from './opensea-rotation';

const snapshotKey = 'intelligence/autonomous-mint-radar-v1.json';
const freshness = 60 * 60_000;
const native = '0x' + '0'.repeat(40);
type Candidate = Awaited<ReturnType<typeof refreshPublicMintIntake>>[number];
type Published = {drop: Drop; projectId: string};
type Benchmark = {from: number; through: number; reference: number; matched: number; extra: number};
type Snapshot = {at: number; rows: Published[]; benchmark: Benchmark | null; enrichmentCursor?: string};
type EnrichmentFailure = 'cooldown'|'missing-credential'|'rate-limited'|'marketplace-http'|'invalid-contract'|'slug-conflict'|'invalid-drop'|'upstream-error';
type Enrichment = {status:EnrichmentFailure; retryAt?:number; code?:number}|{status:'read';drop:Drop};

export function reconcileAutonomousDrop(candidate: Candidate, radar: Radar, now: number): Drop | null {
 const {schedule, contract} = candidate.evidence;
 if (!schedule || schedule.ends * 1000 <= now || !candidate.collectionSlug) return null;
 const details = radar.frames.flatMap(frame => frame.drops);
 const canonical = details.find(drop => drop.slug === candidate.collectionSlug && drop.contract === contract);
 if (!canonical || canonical.at > now || now - canonical.at >= freshness) return null;
 if (details.some(drop => drop.slug === canonical.slug && drop.contract !== contract)) return null;
 if (!/[\p{L}]/u.test(canonical.name) || /https?:|www\.|\.(?:com|xyz|io)\b/i.test(canonical.name)) return null;
 const phase = canonical.phases.find(p => p.kind === 'public' && p.start === schedule.starts * 1000 &&
  p.end === schedule.ends * 1000 && p.wei === schedule.priceWei && p.currency === native && p.limit === schedule.walletCap);
 if (!phase) return null;
 // Preserve only the independently corroborated public phase. Never infer wallet eligibility.
 return {...canonical, active: canonical.active === phase.id ? phase.id : null, phases: [phase], discoveryBlock:candidate.evidence.block};
}

async function populateUnclaimed(db: D1Database, drops: Drop[], now: number): Promise<Published[]> {
 if (!drops.length) return [];
 const {projects} = await administrativeCatalog(db);
 const rows: Published[] = [];
 for (const drop of drops) {
  const id = 'chain-4663-' + drop.contract.slice(2), url = 'https://opensea.io/collection/' + drop.slug;
  const matches = projects.filter(p => [p.launchUrl, ...(p.collections ?? []).map(c => c.url)]
   .some(link => collectionSlug(link) === drop.slug));
  if (matches.length > 1) continue;
  if (matches[0]) { rows.push({drop, projectId: matches[0].id}); continue; }
  if (projects.some(p => normalizeName(p.name) === normalizeName(drop.name))) continue;
  // Store a system-sourced listing in the existing moderation catalog. Stable IDs
  // and atomic guards prevent duplicate listings or reviving a hidden record.
  const description = 'Automatically discovered on Robinhood Chain. Verified public mint schedule. Unclaimed listing.';
  const project: Project = {id, slug: id, name: drop.name, tagline: description, description,
   category: 'Community', stage: 'building', website: '', launchUrl: url, launchLabel: 'View on OpenSea', links: [],
   initials: drop.name.slice(0, 2).toUpperCase(), accent: '#c6ff42', cover: 'community', claimed: false,
   source: 'curated', listedAt: new Date(now).toISOString()};
  const name = normalizeName(drop.name), host = projectIdentityKey(url);
  if (name.length < 2 || !/[\p{L}]/u.test(drop.name) || /https?:|www\.|\.(?:com|xyz|io)\b/i.test(drop.name)) continue;
  const inserted = await db.prepare(`INSERT OR IGNORE INTO project_controls
   (project_id,source,definition_json,name_override,normalized_name,normalized_host,base_override_revision,visibility,featured,revision,created_at,updated_at)
   SELECT ?,'admin',?,'',?,?,0,'public',0,1,?,?
   WHERE NOT EXISTS(SELECT 1 FROM submissions WHERE status<>'rejected' AND (normalized_name=? OR normalized_host=?))
     AND (SELECT COUNT(*) FROM project_controls WHERE project_id LIKE 'chain-4663-%') < 100`)
   .bind(id,JSON.stringify({...project,initialCategories:['nft']}),name,host,now,now,name,host).run();
  if (inserted.meta.changes === 1) { rows.push({drop, projectId: id}); projects.push(project); }
 }
 return rows;
}

export async function readAutonomousMintDrops(bucket: R2Bucket | undefined, db: D1Database | undefined, now: number) {
 const snapshot = await (await bucket?.get(snapshotKey))?.json<Snapshot>();
 if (!snapshot || !db || snapshot.at > now || now - snapshot.at >= freshness || !snapshot.rows.length) return [];
 const visible = await db.prepare(`SELECT value AS id FROM json_each(?) WHERE ${publicProjectSql('value')}`)
  .bind(JSON.stringify(snapshot.rows.map(row => row.projectId))).all<{id:string}>();
 const ids = new Set(visible.results.map(row => row.id));
 return snapshot.rows.filter(row => ids.has(row.projectId) && now - row.drop.at < freshness &&
  row.drop.phases.some(phase => phase.end > now)).map(row => row.drop);
}

export function withAutonomousMintDrops(radar: Radar | null, drops: Drop[], now: number): Radar | null {
 if (!drops.length) return radar;
 const base = radar ?? {attempt:0,completeAt:0,retryAt:0,frames:[],status:'waiting',feedOk:0,detailOk:0,limit:null,quota:null};
 return {...base, frames:[{at:now,drops}, ...base.frames]};
}

async function benchmarkCoverage(bucket: R2Bucket, through: number): Promise<Benchmark | null> {
 const [, reference] = chainProviders();
 if (!Number.isSafeInteger(through) || through < 128 || await reference.rpc('eth_chainId', []) !== '0x1237') return null;
 const finalized = parseBlock(await reference.rpc('eth_getBlockByNumber', ['finalized', false]));
 if (finalized.number < through) return null;
 const from = through - 127;
 const [expected, phases, mints] = await Promise.all([scanDiscovery(reference, 'all', from, through),
  replayDiscovery(bucket, 'phases'), replayDiscovery(bucket, 'mints')]);
 if ([phases, mints].some(page => page.from === null || page.from > from || page.through === null || page.through < through)) return null;
 const ids = new Set([...phases.rows, ...mints.rows].filter(e => e.block >= from && e.block <= through).map(e => e.id));
 const matched = expected.filter(e => ids.has(e.id)).length;
 return {from, through, reference: expected.length, matched, extra: ids.size - matched};
}

// Fill one missing detail per tick using the existing shared API key and cooldown.
async function enrichCandidate(bucket:R2Bucket, candidate:Candidate, now:number, bootstrap?:string, rotation?:string):Promise<Enrichment> {
 const cooldown = await openSeaCooldown(bucket,now);
 if (cooldown) return {status:'cooldown',retryAt:cooldown};
 const token = await readOpenSeaCredential(bucket,bootstrap,rotation,now);
 if (!token) return {status:'missing-credential'};
 async function get(path:string) {
  const response = await fetch('https://api.opensea.io/api/v2/'+path, {redirect:'manual',
   headers:{'x-api-key':token!, accept:'application/json'},signal:AbortSignal.timeout(3_400)});
  if (response.status === 429) {
   const retryAt = openSeaRetryAfter(response.headers,now);
   await holdOpenSea(bucket,retryAt);
   await response.body?.cancel();
   return {status:'rate-limited' as const,retryAt};
  }
  if (!response.ok) {
   await response.body?.cancel();
   return {status:'marketplace-http' as const,code:response.status};
  }
  return {status:'ok' as const, body:radarObject(JSON.parse(await boundedBody(response,350_000)))};
 }
 const address = candidate.evidence.contract;
 const result = await get('chain/robinhood/contract/'+address);
 if (result.status !== 'ok') return result;
 const identity = result.body, slug = identity.collection;
 if (typeof slug !== 'string' || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug) ||
  String(identity.address).toLowerCase() !== address ||
  !['erc721','erc1155'].includes(String(identity.contract_standard).toLowerCase())) return {status:'invalid-contract'};
 if (candidate.collectionSlug && candidate.collectionSlug !== slug) return {status:'slug-conflict'};
 const detailResult = await get('drops/'+slug);
 if (detailResult.status !== 'ok') return detailResult;
 const detail = parseRadarDrop(detailResult.body,slug,now);
 if (!detail || detail.contract !== address) return {status:'invalid-drop'};
 return {status:'read',drop:detail};
}

export async function publishAutonomousMintRadar(bucket: R2Bucket, db: D1Database, radar: Radar, now: number, through: number, bootstrap?:string, rotation?:string) {
 const [prior, candidates, benchmark] = await Promise.all([bucket.get(snapshotKey), refreshPublicMintIntake(bucket,now),
  benchmarkCoverage(bucket,through).catch(() => null)]);
 const previous = await prior?.json<Snapshot>();
 if (previous && previous.at >= now) return {status:'recent'};
 const queued = candidates.filter(candidate => candidate.evidence.schedule &&
  candidate.evidence.schedule.ends * 1000 > now && !reconcileAutonomousDrop(candidate,radar,now));
 const last = queued.findIndex(candidate => candidate.evidence.contract === previous?.enrichmentCursor);
 const candidate = queued.length ? queued[(last+1) % queued.length] : null;
 const enrichment:Enrichment|null = candidate
  ? await enrichCandidate(bucket,candidate,now,bootstrap,rotation).catch(() => ({status:'upstream-error' as const}))
  : null;
 const enriched = enrichment?.status === 'read' ? enrichment.drop : null;
 const enrichmentCursor = candidate && enrichment && !['cooldown','missing-credential','rate-limited'].includes(enrichment.status)
  ? candidate.evidence.contract : previous?.enrichmentCursor;
 const drops = candidates.flatMap(candidate => {
  const direct = enriched?.contract === candidate.evidence.contract ? enriched : null;
  const cached = previous?.rows.find(row => row.drop.contract === candidate.evidence.contract)?.drop;
  const current = radar.frames.flatMap(frame => frame.drops).find(drop => drop.contract === candidate.evidence.contract);
  const detail = [direct,cached,current].filter((drop):drop is Drop=>!!drop).sort((a,b)=>b.at-a.at)[0];
  const source = detail ? withAutonomousMintDrops(radar,[detail],now)! : radar;
  const drop = reconcileAutonomousDrop(detail ? {...candidate,collectionSlug:detail.slug} : candidate,source,now);
  return drop ? [drop] : [];
 }).slice(0, 12);
 const outcome = enrichment?.status === 'read'
  ? {status:drops.some(drop=>drop.contract===enrichment.drop.contract)?'matched':'schedule-mismatch'}
  : enrichment ?? {status:'not-needed'};
 const rows = await populateUnclaimed(db,drops,now);
 const saved = await bucket.put(snapshotKey,JSON.stringify({at:now,rows,benchmark,enrichmentCursor}),
  {onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}});
 return {status:saved?'observed':'concurrent', candidates:candidates.length, corroborated:drops.length, listed:rows.length, awaitingMarketplace:queued.length, enrichment:outcome, benchmark};
}
