import {limitedBody,object} from './bounded-data';
import {scoutName,scoutAddress,type SourceItem,type SourceReport,type SourceName} from '../scout-feed';

const feeds={
 hood:'https://hoodl2.com/api/v1/entities?sort=updated&limit=100',
 crius:'https://api.crius.sh/v1/robinhood/tokens?list=new&clean=true&min_liquidity_usd=1000&limit=50'
};
const minute=60_000,day=1440*minute;
const iso=(s:unknown)=>typeof s==='string'&&/^\d{4}-\d\d-\d\d(?:T.*(?:Z|[+-]\d\d:\d\d))?$/.test(s)?Date.parse(s):NaN;
function count(v:unknown){
 return typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:undefined;
}
function unique(items:SourceItem[]){
 const seen=new Set<string>();
 return items.sort((a,b)=>b.at-a.at).filter(x=>!seen.has(x.key)&&!!seen.add(x.key));
}
// External listings get only a source reference. Never render their unreviewed
// app URLs, images, descriptions, social handles or calls to action.
export function readHood(raw:unknown,now:number):SourceItem[]{
 const rows=object(raw).data;
 if(!Array.isArray(rows)||rows.length>100)throw Error('Shape');
 return unique(rows.flatMap((x):SourceItem[]=>{
  const row=object(x),slug=row.slug,name=scoutName(row.name);
  if(typeof slug!=='string'||!/^[a-z0-9][a-z0-9-]{0,95}$/.test(slug)||!name||
   !['company','infrastructure','protocol_component','defi','payments_app','stablecoin'].includes(String(row.type))||
   /adjacent|testnet|unconfirmed|inactive|archived|retired/i.test(String(row.category)+' '+String(row.status))||
   !Array.isArray(row.chains)||!row.chains.some(v=>typeof v==='string'&&/^robinhood(?:[ -]?chain)?(?: mainnet)?$/i.test(v)))return [];
  const listed=iso(row.firstListedAt),changed=iso(row.lastContentUpdatedAt);
  const at=Math.max(listed||0,changed||0);
  if(at<=now-30*day||at>now)return [];
  const kind=changed===at&&changed!==listed?'revised':'external';
  const category=typeof row.category==='string'&&/^[a-z-]{1,44}$/.test(row.category)?row.category:undefined;
  return [{key:'hood-'+slug,name,kind,at,category,href:'https://hoodl2.com/entity/'+slug}];
 }));
}
export function readCrius(raw:unknown,now:number):SourceItem[]{
 const {data,meta}=object(raw),m=object(meta),at=count(m.block_ts),block=count(m.block);
 if(!Array.isArray(data)||data.length>50||m.chain!=='robinhood'||m.list!=='new'||!at||!block||
   at>now||now-at>30*minute)throw Error('Wrong feed or expired');
 return unique(data.flatMap((x):SourceItem[]=>{
  const row=object(x),contract=scoutAddress(row.address),name=scoutName(row.name);
  const time=count(row.created_ts),height=count(row.created_block),liquidity=row.liquidity_usd;
  if(!contract||!name||!time||time>at||time<=now-7*day||!height||height>block||
    typeof liquidity!=='number'||!Number.isFinite(liquidity)||liquidity<1000||liquidity>1e12)return [];
  return [{key:'token-'+contract,name,kind:'token',contract,at:time,href:'https://robinhoodchain.blockscout.com/address/'+contract,
   category:row.launchpad==='pons'?'Pons':undefined,
   sample:{at,holders:count(row.holders),traders:count(object(row.traders)['1h']),liquidity:Math.round(liquidity)}}];
 }));
}
type Cache={retry:number;report?:SourceReport;reason?:string};
const absent:SourceReport={checked:0,items:[],status:'unavailable'};
function prior(report:SourceReport|undefined,now:number,interval:number):SourceReport{
 if(!report||!Array.isArray(report.items)||!report.checked||report.checked>now||now-report.checked>day)return absent;
 return {...report,status:now-report.checked>=interval?'delayed':'ok'};
}
// A visitor cannot trigger a request for an arbitrary token or URL. Each of
// the two public feeds has a separate refresh lease and independent cooldown.
export async function scoutSource(bucket:R2Bucket|undefined,name:SourceName,now=Date.now(),request=fetch):Promise<SourceReport>{
 if(!bucket)return absent;
 const key='intelligence/scout-v1/'+name+'.json',interval=(name==='hood'?30:10)*minute;
 const old=await bucket.get(key),cache=await old?.json<Cache>();
 const fallback=prior(cache?.report,now,interval);
 if(cache&&cache.retry>now)return {...fallback,reason:cache.reason};
 const lease=await bucket.put(key,JSON.stringify({report:cache?.report,retry:now+interval}),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}});
 if(!lease)return fallback;
 const onlyIf={etagMatches:lease.etag};
 async function failure(reason:string,retry=now+interval){
  await bucket!.put(key,JSON.stringify({report:cache?.report,retry,reason}),{onlyIf}).catch(()=>null);
  return {...fallback,reason};
 }
 let stage='network';
 try{
  const response=await request(feeds[name],{headers:{Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(6500)});
  if(!response.ok){
   const wait=response.headers.get('retry-after')||'';
   const retry=/^\d+$/.test(wait)?now+Number(wait)*1000:Date.parse(wait);
   return failure('http-'+response.status,Number.isFinite(retry)&&retry>now+interval?retry:now+interval);
  }
  stage="format";
  const raw=JSON.parse(new TextDecoder().decode(await limitedBody(response.body,1_500_000)));
  const checked=Math.max(now,Date.now());
  stage="validation";
  const fresh=name==='hood'?readHood(raw,checked):readCrius(raw,checked);
  // Keep the actual first and latest measurements of the same contract. A
  // disappearance from a top-N list says nothing about current liquidity.
  const records=new Map(fallback.items.map(item=>[item.key,item]));
  if(name==='crius')for(const item of fresh){
   const saved=records.get(item.key);
   if(saved?.sample&&item.sample&&saved.at===item.at&&saved.sample.at<item.sample.at)item.first=saved.first??saved.sample;
   if(saved?.sample&&item.sample&&saved.at===item.at&&saved.sample.at>=item.sample.at){item.sample=saved.sample;item.first=saved.first;}
   records.set(item.key,item);
  }
  const items=name==='hood'?fresh:unique([...records.values()].filter(v=>v.at>checked-7*day)).slice(0,180);
  stage="storage";
  const report:SourceReport={checked,items,status:'ok'};
  return await bucket.put(key,JSON.stringify({retry:checked+interval,report}),{onlyIf})?report:fallback;
 }catch{return failure(stage)}
}

// The enrichment queue covers only a small number of contracts. Query the
// dated, already-public system listings independently of that queue.
export async function publicSightings(db:D1Database|undefined,now=Date.now()){
 if(!db)return [];
 const found=await db.prepare(`SELECT project_id AS id,created_at AS at,
   coalesce(nullif(name_override,''),json_extract(definition_json,'$.name')) AS name
   FROM project_controls WHERE source='admin' AND visibility='public'
   AND project_id LIKE 'chain-4663-%' AND created_at>? AND created_at<=?
   AND json_extract(definition_json,'$.launchUrl')='https://robinhoodchain.blockscout.com/address/0x'||substr(project_id,12)
   ORDER BY created_at DESC,project_id LIMIT 3100`)
  .bind(now-30*day,now).all<{id:string;at:number;name:string}>();
 return found.results.flatMap(({id,name,at})=>/^chain-4663-[0-9a-f]{40}$/.test(id)&&scoutName(name)&&count(at)&&at<=now&&at>now-30*day?[{id,name,at}]:[]);
}
