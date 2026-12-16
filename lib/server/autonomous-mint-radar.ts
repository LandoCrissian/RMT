import {forwardAnchor} from './forward-anchor';
import {parseRadarDrop, radarObject, type Drop, type Radar} from '../lammb-mint-radar';
import {collectionSlug} from '../radar-directory';
import {radarPlaceholderDescription} from '../storefront-readiness';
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
import {screenChainProjectBatch} from './chain-project-screen';
import {recordRadarLifecycle} from './radar-lifecycle';
import {readOpenSeaCredential} from './opensea-rotation';

const snapshotKey = 'intelligence/autonomous-mint-radar-v1.json';
const freshness = 60 * 60_000;
const native = '0x' + '0'.repeat(40);
type Candidate = Awaited<ReturnType<typeof refreshPublicMintIntake>>[number];
type Published = {drop: Drop; projectId: string};
type Benchmark = {from: number; through: number; reference: number; matched: number; extra: number};
export type RadarContractReceipt={contract:string;slug:string;at:number};
type Snapshot = {at: number; rows: Published[]; benchmark: Benchmark | null; enrichmentCursor?: string;contractReceipts?:RadarContractReceipt[];dropMetrics?:Drop[]};
type EnrichmentFailure = 'cooldown'|'missing-credential'|'rate-limited'|'marketplace-http'|'invalid-contract'|'slug-conflict'|'invalid-drop'|'upstream-error';
type Enrichment = {status:EnrichmentFailure; retryAt?:number; code?:number}|{status:'read';drop:Drop};

export function reconcileAutonomousDrop(candidate: Candidate, radar: Radar, now: number): Drop | null {
 const {evidence}=candidate;
 if(evidence.kind!=='schedule')return null;
 const {schedule, contract} = evidence;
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

export async function populateUnclaimed(db: D1Database, drops: Drop[], now: number): Promise<Published[]> {
 if (!drops.length) return [];
 const {projects} = await administrativeCatalog(db);
 const rows: Published[] = [];
 for (const drop of drops) {
  const id = 'chain-4663-' + drop.contract.slice(2);
  const url = 'https://robinhoodchain.blockscout.com/address/' + drop.contract;
  const matches = projects.filter(p => p.id === id || [p.launchUrl, ...(p.collections ?? []).map(c => c.url)]
   .some(link => link===url || (!!drop.marketplaceSlug && collectionSlug(link) === drop.marketplaceSlug)));
  if (matches.length > 1) continue;
  if (matches[0]) { rows.push({drop, projectId: matches[0].id}); continue; }
  if (projects.some(p => normalizeName(p.name) === normalizeName(drop.name))) continue;
  // Store a system-sourced listing in the existing moderation catalog. Stable IDs
  // and atomic guards prevent duplicate listings or reviving a hidden record.
  const description = radarPlaceholderDescription;
  const project: Project = {id, slug: id, name: drop.name, tagline: description, description,
   category: 'Community', stage: 'building', website: '', launchUrl: url, launchLabel: 'View contract', links: [],
   initials: drop.name.slice(0, 2).toUpperCase(), accent: '#c6ff42', cover: 'community', claimed: false,
   source: 'curated', listedAt: new Date(now).toISOString()};
  const name = normalizeName(drop.name), host = projectIdentityKey(url);
  if (name.length < 2 || !/[\p{L}]/u.test(drop.name) || /https?:|www\.|\.(?:com|xyz|io)\b/i.test(drop.name)) continue;
  const inserted = await db.prepare(`INSERT OR IGNORE INTO project_controls
   (project_id,source,definition_json,name_override,normalized_name,normalized_host,base_override_revision,visibility,featured,revision,created_at,updated_at)
   SELECT ?,'admin',?,'',?,?,0,'public',0,1,?,?
   WHERE NOT EXISTS(SELECT 1 FROM submissions WHERE status<>'rejected' AND (normalized_name=? OR normalized_host=?))
     AND (SELECT COUNT(*) FROM project_controls WHERE source='admin' AND created_at >= ? AND project_id LIKE 'chain-4663-%') < 100
   RETURNING project_id`)
   .bind(id,JSON.stringify({...project,initialCategories:['nft']}),name,host,now,now,name,host,now-86_400_000).first<{project_id:string}>();
  if (inserted?.project_id === id) { rows.push({drop, projectId: id}); projects.push(project); }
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
  (row.drop.chainIdentityBlock || row.drop.phases.some(phase => phase.end > now)))
  .map(row => ({...row.drop,publishedProjectId:row.projectId}));
}

export async function readRadarSnapshotTime(bucket:R2Bucket,now:number){
 const row=await (await bucket.get(snapshotKey))?.json<{at?:number}>();
 return typeof row?.at==='number'&&Number.isSafeInteger(row.at)&&row.at>0&&row.at<=now?row.at:null;
}

export function withAutonomousMintDrops(radar: Radar | null, drops: Drop[], now: number): Radar | null {
 if (!drops.length) return radar;
 const base = radar ?? {attempt:0,completeAt:0,retryAt:0,frames:[],status:'waiting',feedOk:0,detailOk:0,limit:null,quota:null};
 return {...base, frames:[{at:now,drops}, ...base.frames]};
}

async function benchmarkCoverage(bucket: R2Bucket, through: number): Promise<Benchmark | null> {
 const [, reference] = chainProviders();
 if (!Number.isSafeInteger(through) || through <= forwardAnchor.block || await reference.rpc('eth_chainId', []) !== '0x1237') return null;
 const finalized = parseBlock(await reference.rpc('eth_getBlockByNumber', ['finalized', false]));
 if (finalized.number < through) return null;
 const from = Math.max(forwardAnchor.block + 1, through - 127);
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

async function screenCandidates(candidates:Candidate[],finalized:number){
 const chunks:Candidate[][]=[];
 for(let i=0;i<candidates.length;i+=3)chunks.push(candidates.slice(i,i+3));
 const results:(Drop|null|undefined)[]=[];
 // Two bounded batch readers at a time, even during full historical catch-up.
 for(let i=0;i<chunks.length;i+=2){
  const screened=await Promise.all(chunks.slice(i,i+2).map(async chunk=>{
   try{return await screenChainProjectBatch(chunk.map(x=>x.evidence),finalized);}
   catch{return chunk.map(()=>undefined);}
  }));
  results.push(...screened.flat());
 }
 return results;
}

export async function publishAutonomousMintRadar(bucket: R2Bucket, db: D1Database, radar: Radar, now: number, through: number, bootstrap?:string, rotation?:string, phaseThrough=through,mintThrough=through) {
 const [prior, candidates, benchmark, activity] = await Promise.all([bucket.get(snapshotKey), refreshPublicMintIntake(bucket,now),
  benchmarkCoverage(bucket,through).catch(() => null),replayDiscovery(bucket,'mints').catch(()=>null)]);
 const previous = await prior?.json<Snapshot>();
 if (previous && previous.at >= now) return {status:'recent'};
 const queued = candidates.filter(candidate => candidate.evidence.kind==='schedule' && candidate.evidence.schedule &&
  candidate.evidence.schedule.ends * 1000 > now && !reconcileAutonomousDrop(candidate,radar,now));
 const last = queued.findIndex(candidate => candidate.evidence.contract === previous?.enrichmentCursor);
 const candidate = queued.length ? queued[(last+1) % queued.length] : null;
 const enrichment:Enrichment|null = candidate
  ? await enrichCandidate(bucket,candidate,now,bootstrap,rotation).catch(() => ({status:'upstream-error' as const}))
  : null;
 const enriched = enrichment?.status === 'read' ? enrichment.drop : null;
 const enrichmentCursor = candidate && enrichment && !['cooldown','missing-credential','rate-limited'].includes(enrichment.status)
  ? candidate.evidence.contract : previous?.enrichmentCursor;
 const observed=new Map<string,number>();
 const samples=new Map<string,string>();
 for(const event of activity?.rows??[]){
  if(event.kind==='mint'){
   observed.set(event.contract,(observed.get(event.contract)??0)+1);
   if(/^0x[a-f0-9]{64}$/.test(event.tx))samples.set(event.contract,event.tx);
  }
 }
 const scheduled=candidates.filter(x=>x.evidence.kind==='schedule');
 const eligibleMints=candidates.filter(x=>x.evidence.kind==='mint'&&x.evidence.block<=mintThrough);
 const deployments=candidates.filter(x=>x.evidence.kind==='deployment');
 const preferred=[...deployments.slice(0,4),...eligibleMints.slice(0,8),...scheduled,...deployments.slice(4),...eligibleMints.slice(8)].slice(0,30);
 const checked=await screenCandidates(preferred,Math.max(phaseThrough,mintThrough));
 const drops=preferred.flatMap((candidate,index)=>{
  const contract=candidate.evidence.contract;
  const cached=previous?.rows.find(row=>row.drop.contract===contract)?.drop;
  // Rejected identity is withheld. If a provider fails, keep only recent identity
  // evidence and discard old schedule claims until a fresh check succeeds.
  const drop=checked[index] ?? (checked[index]===undefined && cached?.chainIdentityBlock && now-cached.at<freshness
   ? {...cached,phases:[],discoveryBlock:undefined} : null);
  if(!drop)return [];
  const matchingMarket=radar.frames.flatMap(frame=>frame.drops).find(row=>row.contract===contract);
  const marketSlug=contract===enriched?.contract?enriched.slug:matchingMarket?.slug??cached?.marketplaceSlug;
  // Marketplace metadata is optional and never substitutes for schedule evidence.
  const count=observed.get(contract);
  const mintActivity=count&&activity?.from!==null&&activity?.through!==null&&activity?.from!==undefined&&activity?.through!==undefined
    ?{count,from:activity.from,through:activity.through,sampleTx:samples.get(contract)}:undefined;
  return [{...drop,marketplaceSlug:marketSlug,mintActivity}];
 });
 const outcome = enrichment?.status === 'read'
  ? {status:reconcileAutonomousDrop({...candidate!,collectionSlug:enrichment.drop.slug},
      withAutonomousMintDrops(radar,[enrichment.drop],now)!,now)?'matched':'schedule-mismatch'}
  : enrichment ?? {status:'not-needed'};
 const nameCounts=new Map<string,number>();
 for(const drop of drops){
  const name=normalizeName(drop.name);
  nameCounts.set(name,(nameCounts.get(name)??0)+1);
 }
 const unambiguous=drops.filter(drop=>nameCounts.get(normalizeName(drop.name))===1);
 const rows = await populateUnclaimed(db,unambiguous,now);
 // Only the exact-address contract endpoint followed by an exact chain Drop
 // can produce a receipt. Snapshot row slugs alone are never identity receipts.
 const cachedReceipts=(previous?.contractReceipts??[]).filter(r=>r.at<=now&&r.at>now-freshness&&r.contract!==enriched?.contract);
 const contractReceipts=(enriched?[{contract:enriched.contract,slug:enriched.slug,at:now},...cachedReceipts]:cachedReceipts).slice(0,24);
 const dropMetrics=[...(enriched?[enriched]:[]),...(previous?.dropMetrics??[]).filter(d=>d.at<=now&&d.at>now-2*24*freshness&&d.contract!==enriched?.contract)].slice(0,40);
 const saved = await bucket.put(snapshotKey,JSON.stringify({at:now,rows,benchmark,enrichmentCursor,contractReceipts,dropMetrics}),
  {onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}});
 if(saved)await recordRadarLifecycle(bucket,rows,now,[...(enriched?[enriched]:[]),...radar.frames.flatMap(frame=>frame.drops)]).catch(()=>false);
 return {status:saved?'observed':'concurrent', candidates:candidates.length, screened:checked.filter(x=>x!==undefined).length, identityVerified:drops.length, rejected:checked.filter(x=>x===null).length, unavailable:checked.filter(x=>x===undefined).length, schedulesVerified:drops.filter(x=>x.discoveryBlock).length, duplicateNames:drops.length-unambiguous.length, listed:rows.length, awaitingMarketplace:queued.length, enrichment:outcome, benchmark};
}
