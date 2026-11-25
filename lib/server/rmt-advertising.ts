import {ADS,CAMPAIGN_MS,PROJECT_ID,isCampaign,isTier,type AdTier} from '../rmt-commercial';
import {InputError} from '../submission-validation';
import {activeControlMemberSql} from './control-sql';
import {publicProjectSql} from './control-visibility';
import {catalog} from './repository';
import {signHmac} from './bounded-data';
import {txPattern} from './lammb-rpc';
import {checkoutMode,ETH_QUOTE_MS,ETH_RECEIPT_GRACE,invoiceWei,readEthPrice,storageOrigins,verifyAdTreasury,verifyNativeEth,type AdEthConfig,type EthInvoice} from './rmt-eth';

const states=['requested','approved','checkout','active','rejected','expired','canceled','reversed'] as const;
type State=typeof states[number];
type Mode='test'|'live';
type Row={id:string;user_id:string;project_id:string;owner_revision:number;tier:AdTier;state:State;mode:Mode|null;subtotal:number;
 created:number;updated:number;checkout_started:number|null;eth_recipient:string|null;eth_wei:string|null;eth_rate:string|null;
 eth_expires:number|null;eth_hash:string|null;eth_paid_at:number|null;eth_review:number;starts:number|null;ends:number|null;
 reason:string|null;impressions?:number;clicks?:number;verified?:number;};
const invoiceOf=(r:Row):EthInvoice|null=>r.eth_recipient&&r.eth_wei&&r.eth_rate&&r.checkout_started&&r.eth_expires?
 {recipient:r.eth_recipient,wei:r.eth_wei,rate:r.eth_rate,issued:r.checkout_started,expires:r.eth_expires}:null;
const reject=(message:string,status=409)=>new InputError(message,status);
const rowFor=(db:D1Database,id:string)=>db.prepare('SELECT * FROM rmt_ad_campaigns WHERE id=?').bind(id).first<Row>();
function ownerSql(a:string){
  return `EXISTS(SELECT 1 FROM project_owners o WHERE o.project_id=${a}.project_id AND o.user_id=${a}.user_id
    AND o.status='active' AND o.revision=${a}.owner_revision) AND ${activeControlMemberSql(a+'.user_id')} AND ${publicProjectSql(a+'.project_id')}`;
}
const statsSql=`COALESCE((SELECT sum(m.count) FROM rmt_ad_metrics m WHERE m.campaign_id=c.id AND m.kind='impression'),0) AS impressions,
 COALESCE((SELECT sum(m.count) FROM rmt_ad_metrics m WHERE m.campaign_id=c.id AND m.kind='click'),0) AS clicks`;
const partnerView=(r:Row,now=Date.now())=>({id:r.id,projectId:r.project_id,tier:r.tier,state:r.state==='active'&&r.ends!==null&&r.ends<=now?'completed':r.state,
  verified:r.verified===undefined?undefined:Boolean(r.verified),mode:r.mode,subtotal:r.subtotal,created:r.created,starts:r.starts,ends:r.ends,reason:r.reason,
  impressions:r.impressions??0,clicks:r.clicks??0,invoice:invoiceOf(r),paidHash:r.eth_hash,needsReview:Boolean(r.eth_review)});
const staffView=partnerView;
const ids=(id:unknown)=>{
  if(!isCampaign(id))throw reject('Choose a valid campaign.',400);return id;
};
async function expireUnissued(db:D1Database,now:number){
  await db.prepare("UPDATE rmt_ad_campaigns SET state='expired',updated=? WHERE state='checkout' AND eth_hash IS NULL AND COALESCE(eth_expires,checkout_started)<=?")
    .bind(now,now-ETH_RECEIPT_GRACE).run();
}
export async function sponsorDesk(db:D1Database,user:string,staff:boolean,config:AdEthConfig,owner=false){
  const now=Date.now();
  const own=await db.prepare(`SELECT c.*, ${statsSql}, (${ownerSql('c')}) AS verified FROM rmt_ad_campaigns c WHERE c.user_id=? ORDER BY c.created DESC LIMIT 60`).bind(user).all<Row>();
  const directory=await catalog(db);
  const owned=await db.prepare("SELECT project_id FROM project_owners WHERE user_id=? AND status='active'").bind(user).all<{project_id:string}>();
  const ownedIds=new Set(owned.results.map(x=>x.project_id));
  const campaignProjects=directory.projects.filter(x=>ownedIds.has(x.id)).map(x=>({id:x.id,name:x.name}));
  let admin;
  if(staff){
    const [queue,ledger]=await Promise.all([
      db.prepare(`SELECT c.*, ${statsSql}, (${ownerSql('c')}) AS verified FROM rmt_ad_campaigns c ORDER BY (c.state='requested') DESC,c.created DESC LIMIT 80`).all<Row>(),
      db.prepare(`SELECT count(*) AS payments,COALESCE(sum(eth_review),0) AS review,
        COALESCE(sum(CAST(substr(eth_wei,1,length(eth_wei)-9) AS INTEGER)),0) AS upper,
        COALESCE(sum(CAST(substr(eth_wei,-9) AS INTEGER)),0) AS lower,
        COALESCE(sum(CASE WHEN eth_review=0 THEN subtotal ELSE 0 END),0) AS deliveredReference
        FROM rmt_ad_campaigns WHERE mode='live' AND eth_hash IS NOT NULL`)
        .first<{payments:number;review:number;upper:number;lower:number;deliveredReference:number}>(),
    ]);
    admin={canInspect:owner,queue:queue.results.map(r=>staffView(r)),ledger:{payments:ledger?.payments??0,review:ledger?.review??0,
      deliveredReference:ledger?.deliveredReference??0,
      wei:(BigInt(ledger?.upper??0)*BigInt(1_000_000_000)+BigInt(ledger?.lower??0)).toString()}};

  }
  return {campaigns:own.results.map(r=>partnerView(r,now)),projects:campaignProjects,checkout:checkoutMode(config),staff:admin};
}
export async function requestCampaign(db:D1Database,user:string,project:unknown,tier:unknown){
  if(typeof project!=='string'||!PROJECT_ID.test(project)||!isTier(tier))throw reject('Choose a verified project and campaign tier.',400);
  const now=Date.now(),id=crypto.randomUUID();
  await expireUnissued(db,now);
  const result=await db.prepare(`INSERT INTO rmt_ad_campaigns(id,user_id,project_id,owner_revision,tier,state,subtotal,created,updated)
    SELECT ?,o.user_id,o.project_id,o.revision,?,'requested',?,?,? FROM project_owners o
    WHERE o.project_id=? AND o.user_id=? AND o.status='active' AND ${activeControlMemberSql('o.user_id')} AND ${publicProjectSql('o.project_id')}
      AND NOT EXISTS(SELECT 1 FROM rmt_ad_campaigns c WHERE c.project_id=o.project_id AND
        (c.state IN ('requested','approved','checkout') OR (c.state='active' AND c.ends>?)) AND ${ownerSql('c')})`)
    .bind(id,tier,ADS[tier].cents,now,now,project,user,now).run();
  if(result.meta.changes!==1)throw reject('This project needs an active verified owner and cannot have another open campaign.');
  return {id};
}
export async function reviewCampaign(db:D1Database,actor:string,id:unknown,decision:unknown,reason:unknown,mode:Mode){
  const key=ids(id),now=Date.now(),memo=typeof reason==='string'?reason.trim():null;
  if(!['approve','reject','stop'].includes(String(decision))||memo&&memo.length>280)throw reject('Choose a valid review action.',400);
  if(decision==='approve'){
    await expireUnissued(db,now);
    const r=await rowFor(db,key);
    if(!r)throw reject('Campaign not found.',404);
    const change=await db.prepare(`UPDATE rmt_ad_campaigns AS c SET state='approved',mode=?,updated=?,reviewer=?,reason=?
      WHERE c.id=? AND c.state='requested' AND ${ownerSql('c')} AND
        (SELECT count(*) FROM rmt_ad_campaigns other WHERE other.tier=c.tier AND other.mode=? AND
          (other.state IN ('approved','checkout') OR (other.state='active' AND other.ends>?)) AND ${ownerSql('other')})<?`)
      .bind(mode,now,actor,memo,key,mode,now,ADS[r.tier].capacity).run();
    if(change.meta.changes!==1)throw reject('Campaign cannot be approved. Check project ownership, status and tier capacity.');
  }else{
    const state=decision==='reject'?'rejected':'canceled';
    const prior=decision==='reject'?['requested','requested','requested']:['approved','active','checkout'];
    const change=await db.prepare("UPDATE rmt_ad_campaigns SET state=?,updated=?,reviewer=?,reason=? WHERE id=? AND state IN (?,?,?)")
      .bind(state,now,actor,memo,key,...prior).run();
    if(change.meta.changes!==1)throw reject('Campaign state changed. Refresh and try again.');
  }
  return {saved:true};
}
export async function cancelRequest(db:D1Database,user:string,id:unknown){
  const change=await db.prepare("UPDATE rmt_ad_campaigns SET state='canceled',updated=? WHERE id=? AND user_id=? AND state IN ('requested','approved')")
    .bind(Date.now(),ids(id),user).run();
  if(change.meta.changes!==1)throw reject('Only your unpaid requests or approved offers can be canceled.');
}
export async function beginCampaignCheckout(db:D1Database,config:AdEthConfig,user:string,id:unknown,origin:string){
  const key=ids(id),mode=checkoutMode(config);
  if(!mode)throw reject('Checkout is not active yet.',503);
  if(!storageOrigins.has(origin))throw reject('Open RMT on its production hostname to pay.',403);
  const recipient=config.RMT_AD_ETH_TREASURY!.toLowerCase();
  const find=()=>db.prepare(`SELECT * FROM rmt_ad_campaigns c WHERE c.id=? AND c.user_id=? AND c.mode='live'
    AND c.state IN ('approved','checkout') AND ${ownerSql('c')}`).bind(key,user).first<Row>();
  await expireUnissued(db,Date.now());
  const row=await find();
  if(!row)throw reject('The campaign is not approved for ETH checkout.');
  const existing=invoiceOf(row);
  if(existing){
    if(existing.expires<=Date.now())throw reject('This quote expired. Do not send ETH. If you already paid, submit the transaction hash.');
    if(existing.recipient!==recipient)throw reject('This quote uses a retired receiving wallet. Contact RMT before sending anything.');
    return {invoice:existing};
  }
  if(row.state!=='approved')throw reject('Contact RMT to review this prior checkout.');
  await verifyAdTreasury(recipient);
  const price=await readEthPrice();
  const issued=Date.now(),expires=issued+ETH_QUOTE_MS;
  for(let trial=0;trial<4;trial++){
    const wei=invoiceWei(row.subtotal,price.cents,(crypto.getRandomValues(new Uint32Array(1))[0]%999999)+1);
    const change=await db.prepare(`UPDATE OR IGNORE rmt_ad_campaigns AS c SET state='checkout',checkout_started=?,
      eth_recipient=?,eth_wei=?,eth_rate=?,eth_expires=?,updated=? WHERE c.id=? AND c.user_id=? AND c.state='approved'
      AND c.mode='live' AND c.eth_wei IS NULL AND ${ownerSql('c')}`).bind(issued,recipient,wei,price.rate,expires,issued,key,user).run();
    if(change.meta.changes===1)return {invoice:{recipient,wei,rate:price.rate,issued,expires}};
    const latest=await find(), prior=latest&&invoiceOf(latest);
    if(prior&&prior.expires>Date.now()&&prior.recipient===recipient)return {invoice:prior};
    if(!latest||latest.state!=='approved')throw reject('Campaign authority changed.');
  }
  throw reject('Could not reserve an exact payment amount. Try again.',503);
}
export async function reconcileEthCampaign(db:D1Database,id:unknown,value:unknown,user?:string){
  if(typeof value!=='string'||!txPattern.test(value))throw reject('Paste the 0x transaction hash from Robinhood Chain.',400);
  const hash=value.toLowerCase(),row=await rowFor(db,ids(id));
  if(!row||user!==undefined&&row.user_id!==user)throw reject('Campaign not found.',404);
  const invoice=invoiceOf(row);
  if(!invoice||row.mode!=='live')throw reject('There is no ETH quote for this campaign.');
  if(row.eth_hash){
    if(row.eth_hash!==hash)throw reject('A different payment is already recorded. Contact RMT for duplicate transfers.');
    return {settled:true,review:Boolean(row.eth_review)};
  }
  const proof=await verifyNativeEth(hash,invoice);
  if(!proof)return {pending:true};
  const now=Date.now(),inTime=Number(proof.timestamp<=invoice.expires);
  const eligible=`c.state='checkout' AND ${ownerSql('c')} AND ?=1 AND
    (SELECT count(*) FROM rmt_ad_campaigns other WHERE other.tier=c.tier AND other.mode='live' AND other.id<>c.id
      AND other.state='active' AND other.ends>? AND ${ownerSql('other')})<?`;
  const gate=[inTime,now,ADS[row.tier].capacity];
  const changed=await db.prepare(`UPDATE rmt_ad_campaigns AS c SET eth_hash=?,eth_payer=?,eth_block=?,eth_block_hash=?,eth_paid_at=?,
    eth_review=CASE WHEN ${eligible} THEN 0 ELSE 1 END,
    state=CASE WHEN ${eligible} THEN 'active' ELSE 'canceled' END,
    starts=CASE WHEN ${eligible} THEN ? ELSE NULL END,
    ends=CASE WHEN ${eligible} THEN ? ELSE NULL END,updated=?
    WHERE c.id=? AND c.mode='live' AND c.eth_hash IS NULL AND c.eth_recipient=? AND c.eth_wei=?
    AND NOT EXISTS(SELECT 1 FROM rmt_ad_campaigns linked WHERE linked.eth_hash=?)`)
    .bind(hash,proof.payer,proof.block,proof.blockHash,proof.timestamp,...gate,...gate,...gate,now,...gate,now+CAMPAIGN_MS,
      now,row.id,invoice.recipient,invoice.wei,hash).run();
  const updated=await rowFor(db,row.id);
  if((changed.meta.changes!==1&&updated?.eth_hash!==hash)||!updated)throw reject('That payment is already attached elsewhere or the campaign changed.');
  return {settled:true,review:Boolean(updated.eth_review)};
}
export async function sponsoredPlacements(db:D1Database,now=Date.now()){
  const rows=await db.prepare(`SELECT c.id,c.project_id,c.tier FROM rmt_ad_campaigns c WHERE c.mode='live' AND c.eth_hash IS NOT NULL AND c.state='active' AND c.starts<=? AND c.ends>? AND ${ownerSql('c')}
    ORDER BY CASE c.tier WHEN 'premier' THEN 0 WHEN 'spotlight' THEN 1 ELSE 2 END,c.starts,c.id LIMIT 24`).bind(now,now).all<{id:string;project_id:string;tier:AdTier}>();
  if(!rows.results.length)return [];
  const directory=await catalog(db);
  const projects=new Map(directory.projects.map(p=>[p.id,p]));
  return rows.results.flatMap(a=>{const p=projects.get(a.project_id);return p?[{id:a.id,projectId:a.project_id,tier:a.tier,name:p.name,slug:p.slug}]:[];});
}
export async function adMetric(db:D1Database,secret:string,request:Request,id:unknown,kind:unknown,now=Date.now()){
  if(!isCampaign(id)||(kind!=='click'&&kind!=='impression'))throw reject('Invalid metric.',400);
  const source=request.headers.get('cf-connecting-ip')??'',ua=request.headers.get('user-agent')??'';
  if(secret.length<32||!/^[\da-f:.]{3,45}$/i.test(source)||!ua||ua.length>512||/bot|crawl|spider|headless/i.test(ua))return;
  const day=new Date(now).toISOString().slice(0,10),digest=await signHmac(secret,day+'\n'+id+'\n'+source+'\n'+ua);
  const bucket=(digest[0]*256+digest[1])%4096,index=Math.floor(bucket/4)+1,bit=1<<(bucket%4);
  const digits='0123456789abcdef',blank='0'.repeat(1024),initial=blank.slice(0,index-1)+digits[bit]+blank.slice(index);
  await db.prepare(`INSERT INTO rmt_ad_metrics(campaign_id,day,kind,count,seen)
    SELECT c.id,?,?,1,? FROM rmt_ad_campaigns c WHERE c.id=? AND c.mode='live' AND c.eth_hash IS NOT NULL AND c.state='active' AND c.starts<=? AND c.ends>? AND ${ownerSql('c')}
    ON CONFLICT(campaign_id,day,kind) DO UPDATE SET count=count+1,seen=
      substr(seen,1,?-1)||substr('0123456789abcdef',((instr('0123456789abcdef',substr(seen,?,1))-1) | ?)+1,1)||substr(seen,?+1)
    WHERE ((instr('0123456789abcdef',substr(seen,?,1))-1) & ?)=0`)
    .bind(day,kind,initial,id,now,now,index,index,bit,index,index,bit).run();
}
