'use client';
import {useEffect,useState} from 'react';
import {ArrowLeft,ArrowUpRight,Check,Radio,ShieldCheck} from 'lucide-react';
import {ADS,money,type AdTier} from '@/lib/rmt-commercial';
import './lammb-vault.css';
import './rmt-commercial.css';
type Campaign={id:string;projectId:string;tier:AdTier;state:string;verified?:boolean;mode:'test'|'live'|null;subtotal:number;starts:number|null;ends:number|null;reason:string|null;impressions:number;clicks:number;gross?:number;fee?:number|null;refunded?:number;stripeSession?:string|null};
type Ledger={payments:number;gross:number;subtotal:number;tax:number;refunded:number;knownFees:number;pendingFees:number;trackedNet:number};
type Desk={projects:{id:string;name:string}[];campaigns:Campaign[];checkout:'test'|'live'|null;staff?:{queue:Campaign[];ledger:Ledger}};
const date=(v:number)=>new Date(v).toISOString().slice(0,10)+' UTC';
export default function AdvertisingDesk(){
  const [desk,setDesk]=useState<Desk|null>(null),[checking,setChecking]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [tier,setTier]=useState<AdTier>('spotlight'),[project,setProject]=useState(''),[busy,setBusy]=useState(false),[auth,setAuth]=useState(false);
  async function reload(signal?:AbortSignal){
    try{
      const r=await fetch('/api/advertising',{cache:'no-store',credentials:'same-origin',signal});
      const x=await r.json() as Desk&{error?:string};
      if(r.status===401){setDesk(null);setAuth(true);return;}
      if(!r.ok)throw Error(x.error||'Campaigns are unavailable.');
      setDesk(x);setAuth(false);
      setProject(old=>x.projects.some((p:{id:string})=>p.id===old)?old:x.projects[0]?.id??'');
      setError('');
    }catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:'Campaigns are unavailable.');}finally{if(!signal?.aborted)setChecking(false);}
  }
  useEffect(()=>{const a=new AbortController();void reload(a.signal);return ()=>a.abort();},[]);
  async function act(payload:Record<string,unknown>,message:string){
    if(busy)return;setBusy(true);setNotice('');setError('');
    try{
      const r=await fetch('/api/advertising',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
      const x=await r.json() as {url:string;error?:string};
      if(!r.ok)throw Error(x.error||'Could not update the campaign.');
      if(payload.action==='checkout'){
        const url=new URL(x.url);
        if(url.origin!=='https://checkout.stripe.com'||!url.pathname.startsWith('/c/pay/'))throw Error('Unexpected checkout address.');
        window.location.assign(url.href);return;
      }
      await reload();setNotice(message);
    }catch(e){setError(e instanceof Error?e.message:'Could not update the campaign.');}finally{setBusy(false);}
  }
  const review=(id:string,decision:string)=>void act({action:'review',id,decision},'Review saved.');
  const campaign=(c:Campaign,staff=false)=> <article className="lv-card rc-campaign" key={c.id}>
    <header><div><span className="rc-badge">{c.state}{c.mode==='test'?' · test':''}</span><h3>{desk?.projects.find(p=>p.id===c.projectId)?.name??c.projectId}</h3></div><strong>{money(c.subtotal)}</strong></header>
    <p>{ADS[c.tier].name} {c.ends&&c.starts?<>· {date(c.starts)} to {date(c.ends)}</>:<>· 30 days once payment clears</>}</p>
    <p>{c.impressions.toLocaleString()} deduplicated views · {c.clicks.toLocaleString()} deduplicated clicks</p>
    {c.verified===false&&<p>Ownership or listing visibility changed. This campaign cannot be shown.</p>}
    {c.reason&&<p>{c.reason}</p>}
    <div className="lv-inline">
      {!staff&&c.verified!==false&&c.mode===desk?.checkout&&desk?.checkout&&['approved','checkout'].includes(c.state)&&
        <button className="lv-btn primary" disabled={busy} onClick={()=>void act({action:'checkout',id:c.id},'')}>{c.mode==='test'?'Test checkout':c.state==='checkout'?'Resume checkout':'Continue to Stripe'}</button>}
      {!staff&&c.state==='checkout'&&<button className="lv-btn" disabled={busy} onClick={()=>void act({action:'sync-own',id:c.id},'Payment status checked.')}>Check payment status</button>}
      {!staff&&['requested','approved'].includes(c.state)&&<button className="lv-btn" disabled={busy} onClick={()=>void act({action:'cancel',id:c.id},'Unpaid request canceled.')}>Cancel request</button>}
      {staff&&c.state==='requested'&&<><button className="lv-btn primary" disabled={busy||c.verified===false||!desk?.checkout} onClick={()=>review(c.id,'approve')}>Approve for {desk?.checkout??'checkout'}</button><button className="lv-btn" disabled={busy} onClick={()=>review(c.id,'reject')}>Reject</button></>}
      {staff&&['approved','active'].includes(c.state)&&<button className="lv-btn" disabled={busy} onClick={()=>review(c.id,'stop')}>Stop delivery · no refund</button>}
      {staff&&c.stripeSession&&<button className="lv-btn" disabled={busy} onClick={()=>void act({action:'reconcile',id:c.id},'Stripe status rechecked.')}>Reconcile Stripe</button>}
    </div>
    {staff&&Boolean(c.gross)&&<p>Charged {money(c.gross!)} · fees {c.fee==null?'pending':money(c.fee)} · refunded {money(c.refunded??0)}</p>}
  </article>;
  const l=desk?.staff?.ledger;
  return <main className="lv-shell rc-shell"><nav className="lv-top"><a className="lv-brand" href="/">RMT<span>.</span></a><a href="/"><ArrowLeft size={16}/> Back to discovery</a></nav>
    <header className="rc-hero"><div className="lv-eyebrow"><Radio size={15}/> RMT / CAMPAIGNS</div><h1>Earn the <em>spotlight.</em></h1><p>Thirty days of clearly labeled visibility for verified project owners. Free listings and organic rankings stay independent.</p>
      <a className="lv-btn primary" href="#campaign-desk">Open campaign desk <ArrowUpRight size={15}/></a></header>
    <section className="rc-tier-grid" aria-label="Sponsorship tiers">
      {(Object.entries(ADS) as [AdTier,(typeof ADS)[AdTier]][]).map(([id,o])=><article key={id} className={'lv-card '+(tier===id?'rc-selected':'')}>
        <span className="rc-badge">{o.placement}</span><h2>{o.name}</h2><strong>{money(o.cents)}</strong><p>USD for 30 days · applicable tax at checkout</p>
        <button className="lv-btn" aria-pressed={tier===id} onClick={()=>setTier(id)}>{tier===id?<><Check size={15}/> Selected</>:'Select '+o.name}</button>
      </article>)}
    </section>
    <section id="campaign-desk" className="rc-module"><div className="lv-eyebrow"><ShieldCheck size={16}/> VERIFIED OWNERS</div><h2>Campaign desk</h2>
      <p>Request a slot → RMT reviews the listing → secure checkout if approved → delivery begins once the payment is verified. No auto-renewal.</p>
      {checking&&<p role="status">Checking your account…</p>}{error&&<p role="alert" className="lv-error">{error}</p>}{notice&&<p role="status" className="lv-notice">{notice}</p>}
      {auth&&<><p>Sign in to request a placement for a project you own.</p><a className="lv-btn primary" href="/#account">Go to RMT account <ArrowUpRight size={15}/></a></>}
      {desk&&<>
        {desk.checkout!=='live'&&<p className="lv-notice">{desk.checkout==='test'?'Checkout is in test mode. Test payments never publish a sponsorship.':'Payment checkout is not open. You can request a slot without paying.'}</p>}
        {desk.projects.length?<form className="lv-card rc-request" onSubmit={e=>{e.preventDefault();void act({action:'request',projectId:project,tier},'Request sent for review. Nothing was charged.');}}>
          <label className="lv-field">Verified project<select value={project} onChange={e=>setProject(e.target.value)}>{desk.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <button className="lv-btn primary" type="submit" disabled={!project||busy}>Request {ADS[tier].name}</button>
        </form>:<p>You don’t have an active verified project listing yet. Claim a project from its directory page first.</p>}
        <h3>My campaigns</h3>{desk.campaigns.length?<div className="rc-tier-grid">{desk.campaigns.map(c=>campaign(c))}</div>:<p>No requests yet.</p>}
      </>}
    </section>
    {desk?.staff&&<section className="rc-module"><h2>Administration</h2>
      <p>Stripe USD sponsorship accounting only. This is separate from NFT royalties and mining. Stopping a placement never issues a refund.</p>
      {l&&<div className="rc-tier-grid"><article className="lv-card"><h3>Verified live charges</h3><strong>{money(l.gross)}</strong><p>{l.payments} paid · tax {money(l.tax)}</p></article>
        <article className="lv-card"><h3>Fees and reversals</h3><strong>{money(l.knownFees)}</strong><p>{l.pendingFees} fees pending · {money(l.refunded)} refunded</p></article>
        <article className="lv-card"><h3>Tracked net</h3><strong>{money(l.trackedNet)}</strong><p>Paid subtotal less known fees. Pending fees and reversed campaigns are excluded. Not a bank balance.</p></article></div>}
      <h3>Review queue</h3>{desk.staff.queue.length?<div className="rc-tier-grid">{desk.staff.queue.map(c=>campaign(c,true))}</div>:<p>No campaign requests.</p>}
    </section>}
  </main>;
}
