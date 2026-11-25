import {ADS,CAMPAIGN_MS,PROJECT_ID,isCampaign,isTier,type AdTier} from '../rmt-commercial';
import {InputError} from '../submission-validation';
import {activeControlMemberSql} from './control-sql';
import {publicProjectSql} from './control-visibility';
import {catalog} from './repository';
import {checkoutMode,isMoney,object,sessionPath,signHmac,storageOrigins,stripe,STRIPE_CHARGE,STRIPE_INTENT,STRIPE_SESSION,unavailable,type AdStripeConfig} from './rmt-stripe';

const CHECKOUT_MS=45*60_000;
const states=['requested','approved','checkout','active','rejected','expired','canceled','reversed'] as const;
type State=typeof states[number];
type Mode='test'|'live';
type Row={id:string;user_id:string;project_id:string;owner_revision:number;tier:AdTier;state:State;mode:Mode|null;subtotal:number;
 created:number;updated:number;checkout_started:number|null;checkout_origin:string|null;stripe_session:string|null;stripe_intent:string|null;stripe_charge:string|null;
 tax:number;gross:number;fee:number|null;refunded:number;starts:number|null;ends:number|null;reviewer:string|null;reason:string|null; impressions?:number;clicks?:number;verified?:number;};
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
  impressions:r.impressions??0,clicks:r.clicks??0});
const staffView=(r:Row)=>({...partnerView(r),stripeSession:r.stripe_session,charge:r.stripe_charge,subtotal:r.subtotal,tax:r.tax,gross:r.gross,fee:r.fee,refunded:r.refunded});
const ids=(id:unknown)=>{
  if(!isCampaign(id))throw reject('Choose a valid campaign.',400);return id;
};
async function expireUnissued(db:D1Database,now:number){
  await db.prepare("UPDATE rmt_ad_campaigns SET state='expired',updated=? WHERE state='checkout' AND stripe_session IS NULL AND checkout_started<=?")
    .bind(now,now-CHECKOUT_MS-120_000).run();
}
export async function sponsorDesk(db:D1Database,user:string,staff:boolean,config:AdStripeConfig){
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
      db.prepare(`SELECT COUNT(*) AS payments,COALESCE(SUM(gross),0) AS gross,COALESCE(SUM(subtotal),0) AS subtotal,
        COALESCE(SUM(tax),0) AS tax,COALESCE(SUM(refunded),0) AS refunded,COALESCE(SUM(fee),0) AS knownFees,
        COALESCE(SUM(fee IS NULL),0) AS pendingFees,COALESCE(SUM(CASE WHEN fee IS NOT NULL AND state<>'reversed' THEN subtotal-fee ELSE 0 END),0) AS trackedNet
        FROM rmt_ad_campaigns WHERE mode='live' AND gross>0`).first(),
    ]);
    admin={queue:queue.results.map(staffView),ledger};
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
    const prior=decision==='reject'?['requested','requested']:['approved','active'];
    const change=await db.prepare("UPDATE rmt_ad_campaigns SET state=?,updated=?,reviewer=?,reason=? WHERE id=? AND state IN (?,?)")
      .bind(state,now,actor,memo,key,...prior).run();
    if(change.meta.changes!==1)throw reject('Campaign state changed. In-progress checkout must expire or be reconciled in Stripe.');
  }
  return {saved:true};
}
export async function cancelRequest(db:D1Database,user:string,id:unknown){
  const change=await db.prepare("UPDATE rmt_ad_campaigns SET state='canceled',updated=? WHERE id=? AND user_id=? AND state IN ('requested','approved')")
    .bind(Date.now(),ids(id),user).run();
  if(change.meta.changes!==1)throw reject('Only your unpaid requests or approved offers can be canceled.');
}
function hostedCheckout(raw:unknown){
  if(typeof raw!=='string')throw unavailable();
  const url=new URL(raw);
  if(url.origin!=='https://checkout.stripe.com'||!url.pathname.startsWith('/c/pay/'))throw unavailable();
  return url.href;
}
export async function beginCampaignCheckout(db:D1Database,config:AdStripeConfig,user:string,id:unknown,origin:string){
  const key=ids(id),mode=checkoutMode(config),now=Date.now();
  if(!mode)throw reject('Checkout is not active yet.',503);
  if(!storageOrigins.has(origin))throw reject('Open RMT on its production hostname to pay.',403);
  await expireUnissued(db,now);
  await db.prepare(`UPDATE rmt_ad_campaigns AS c SET state='checkout',checkout_started=?,checkout_origin=?,updated=?
    WHERE c.id=? AND c.user_id=? AND c.state='approved' AND c.mode=? AND ${ownerSql('c')}`).bind(now,origin,now,key,user,mode).run();
  const r=await db.prepare(`SELECT * FROM rmt_ad_campaigns c WHERE c.id=? AND c.user_id=? AND c.state='checkout' AND c.mode=? AND ${ownerSql('c')}`)
    .bind(key,user,mode).first<Row>();
  if(!r||!r.checkout_started||!r.checkout_origin)throw reject('The campaign is not approved for the current checkout mode.');
  if(r.checkout_origin!==origin)throw reject('Resume this checkout on the original RMT hostname.');
  let session;
  if(r.stripe_session){
    session=await stripe(config,sessionPath(r.stripe_session));
  }else{
    if(now>r.checkout_started+12*60_000)throw reject('The prior checkout could not be resumed. Wait for its reservation to expire or contact RMT.');
    const form=new URLSearchParams({mode:'payment','payment_method_types[0]':'card',client_reference_id:key,
      'metadata[rmt_campaign]':key,'payment_intent_data[metadata][rmt_campaign]':key,
      'line_items[0][price_data][currency]':'usd','line_items[0][price_data][unit_amount]':String(r.subtotal),
      'line_items[0][price_data][product_data][name]':'RMT '+ADS[r.tier].name+' • 30 days',
      'line_items[0][quantity]':'1','automatic_tax[enabled]':'true','billing_address_collection':'auto',
      expires_at:String(Math.floor((r.checkout_started+CHECKOUT_MS)/1000)),
      success_url:origin+'/advertise?checkout=returned',cancel_url:origin+'/advertise?checkout=cancelled'});
    session=await stripe(config,'/checkout/sessions',form,'rmt-ad-checkout-v1:'+key);
    if(typeof session.id!=='string'||!STRIPE_SESSION.test(session.id)||session.livemode!==(mode==='live'))throw unavailable();
    const result=await db.prepare(`UPDATE rmt_ad_campaigns AS c SET stripe_session=?,updated=? WHERE c.id=? AND c.user_id=? AND c.state='checkout'
      AND (c.stripe_session IS NULL OR c.stripe_session=?) AND ${ownerSql('c')}`)
      .bind(session.id,now,key,user,session.id).run();
    if(result.meta.changes!==1)throw reject('Campaign authority changed. Checkout has not been shared.');
  }
  if(session.status!=='open'||session.id!==(r.stripe_session??session.id)||session.client_reference_id!==r.id||
    object(session.metadata).rmt_campaign!==r.id||session.livemode!==(mode==='live'))throw reject('This checkout is not open. Refresh campaign status.');
  return {url:hostedCheckout(session.url)};
}
export async function reconcileCampaign(db:D1Database,config:AdStripeConfig,id:unknown,disputedCharge?:string){
  const row=await rowFor(db,ids(id));
  if(!row||!row.stripe_session||!row.mode)return {ignored:true};
  const session=await stripe(config,sessionPath(row.stripe_session,true));
  const expectedLive=row.mode==='live';
  if(session.id!==row.stripe_session||session.client_reference_id!==row.id||object(session.metadata).rmt_campaign!==row.id||
    session.livemode!==expectedLive||session.mode!=='payment'||session.currency!=='usd')throw reject('Checkout did not match the campaign.');
  const now=Date.now();
  if(session.status==='expired'&&session.payment_status==='unpaid'){
    await db.prepare("UPDATE rmt_ad_campaigns SET state='expired',updated=? WHERE id=? AND state='checkout' AND gross=0 AND stripe_session=?")
      .bind(now,row.id,row.stripe_session).run();
    return {expired:true};
  }
  if(session.status!=='complete'||session.payment_status!=='paid')return {pending:true};
  const intent=object(session.payment_intent),charge=object(intent.latest_charge),balance=object(charge.balance_transaction);
  const tax=object(session.total_details).amount_tax,total=session.amount_total,refund=charge.amount_refunded;
  if(!isMoney(tax)||!isMoney(total)||!isMoney(refund)||refund>total||session.amount_subtotal!==row.subtotal||total!==row.subtotal+tax||
    typeof intent.id!=='string'||!STRIPE_INTENT.test(intent.id)||intent.status!=='succeeded'||intent.currency!=='usd'||intent.livemode!==expectedLive||
    intent.amount_received!==total||object(intent.metadata).rmt_campaign!==row.id||
    typeof charge.id!=='string'||!STRIPE_CHARGE.test(charge.id)||charge.payment_intent!==intent.id||charge.currency!=='usd'||
    charge.livemode!==expectedLive||charge.amount_captured!==total||charge.paid!==true||charge.captured!==true||
    (row.stripe_intent&&row.stripe_intent!==intent.id)||(row.stripe_charge&&row.stripe_charge!==charge.id))throw reject('Settlement did not match the campaign.');
  const fee=balance.currency==='usd'&&balance.amount===total&&isMoney(balance.fee)?balance.fee:null;
  const disputed=disputedCharge===charge.id||charge.disputed===true;
  const reviewed=await db.prepare(`UPDATE rmt_ad_campaigns AS c SET
    state=CASE WHEN c.state='reversed' OR ?>0 OR ?=1 THEN 'reversed'
      WHEN c.state IN ('checkout','active') AND ${ownerSql('c')} THEN 'active' ELSE 'canceled' END,
    starts=CASE WHEN c.state='checkout' AND ?=0 AND ?=0 AND ${ownerSql('c')} THEN COALESCE(c.starts,?) ELSE c.starts END,
    ends=CASE WHEN c.state='checkout' AND ?=0 AND ?=0 AND ${ownerSql('c')} THEN COALESCE(c.ends,?) ELSE c.ends END,
    stripe_intent=?,stripe_charge=?,tax=?,gross=?,fee=COALESCE(?,c.fee),refunded=MAX(c.refunded,?),updated=?
    WHERE c.id=? AND c.mode=? AND c.stripe_session=? AND (c.stripe_intent IS NULL OR c.stripe_intent=?) AND (c.stripe_charge IS NULL OR c.stripe_charge=?)`)
    .bind(refund,Number(disputed),refund,Number(disputed),now,refund,Number(disputed),now+CAMPAIGN_MS,
      intent.id,charge.id,tax,total,fee,refund,now,row.id,row.mode,row.stripe_session,intent.id,charge.id).run();
  if(reviewed.meta.changes!==1)throw reject('Campaign settlement changed. Retry reconciliation.');
  return {settled:true};
}
export async function reconcileOwnCampaign(db:D1Database,config:AdStripeConfig,user:string,id:unknown){
  const row=await rowFor(db,ids(id));
  if(!row||row.user_id!==user)throw reject('Campaign not found.',404);
  return reconcileCampaign(db,config,row.id);
}
export async function applyStripeEvent(db:D1Database,config:AdStripeConfig,event:Record<string,unknown>){
  const type=event.type,data=object(object(event.data).object);
  if(typeof event.livemode!=='boolean'||typeof type!=='string')return;
  let row:Row|null=null,dispute:string|undefined;
  if(['checkout.session.completed','checkout.session.expired','checkout.session.async_payment_succeeded'].includes(type)){
    if(typeof data.id!=='string'||!STRIPE_SESSION.test(data.id))return;
    row=await db.prepare('SELECT * FROM rmt_ad_campaigns WHERE stripe_session=?').bind(data.id).first<Row>();
  }else if(type==='charge.refunded'||type==='charge.dispute.created'){
    const charge=type==='charge.refunded'?data.id:data.charge;
    if(typeof charge!=='string'||!STRIPE_CHARGE.test(charge))return;
    row=await db.prepare('SELECT * FROM rmt_ad_campaigns WHERE stripe_charge=?').bind(charge).first<Row>();
    if(!row){
      const candidate=type==='charge.refunded'?data:await stripe(config,'/charges/'+charge);
      const id=object(candidate.metadata).rmt_campaign;
      if(candidate.id===charge&&isCampaign(id)){
        const match=await rowFor(db,id);
        if(match?.stripe_session&&match.state==='checkout')row=match;
      }
    }
    if(type==='charge.dispute.created')dispute=charge;
  }
  if(row&&Boolean(row.mode==='live')===event.livemode)await reconcileCampaign(db,config,row.id,dispute);
}
export async function sponsoredPlacements(db:D1Database,now=Date.now()){
  const rows=await db.prepare(`SELECT c.id,c.project_id,c.tier FROM rmt_ad_campaigns c WHERE c.mode='live' AND c.state='active' AND c.starts<=? AND c.ends>? AND ${ownerSql('c')}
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
    SELECT c.id,?,?,1,? FROM rmt_ad_campaigns c WHERE c.id=? AND c.mode='live' AND c.state='active' AND c.starts<=? AND c.ends>? AND ${ownerSql('c')}
    ON CONFLICT(campaign_id,day,kind) DO UPDATE SET count=count+1,seen=
      substr(seen,1,?-1)||substr('0123456789abcdef',((instr('0123456789abcdef',substr(seen,?,1))-1) | ?)+1,1)||substr(seen,?+1)
    WHERE ((instr('0123456789abcdef',substr(seen,?,1))-1) & ?)=0`)
    .bind(day,kind,initial,id,now,now,index,index,bit,index,index,bit).run();
}
