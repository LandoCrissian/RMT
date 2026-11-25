'use client';
import {useEffect,useState} from 'react';
import {ArrowLeft,ArrowUpRight,Check,Radio,ShieldCheck} from 'lucide-react';
import {ADS,money,type AdTier} from '@/lib/rmt-commercial';
import {formatUnits,ROBINHOOD_CHAIN_ID,ROBINHOOD_EXPLORER,ROBINHOOD_RPC} from '@/lib/lammb-vault';
import './lammb-vault.css';
import './rmt-commercial.css';
type Invoice={recipient:string;wei:string;rate:string;issued:number;expires:number};
type Campaign={id:string;projectId:string;tier:AdTier;state:string;verified?:boolean;mode:'test'|'live'|null;subtotal:number;starts:number|null;ends:number|null;reason:string|null;impressions:number;clicks:number;invoice:Invoice|null;paidHash:string|null;needsReview:boolean};
type Ledger={payments:number;wei:string;review:number;deliveredReference:number};
type Desk={projects:{id:string;name:string}[];campaigns:Campaign[];checkout:'live'|null;staff?:{queue:Campaign[];ledger:Ledger;canInspect:boolean}};
type Provider={request:(args:{method:string;params?:unknown[]})=>Promise<unknown>};
const hexChain='0x'+ROBINHOOD_CHAIN_ID.toString(16);
const txHash=/^0x[0-9a-f]{64}$/i;
const date=(v:number)=>new Date(v).toISOString().slice(0,10)+' UTC';
export default function AdvertisingDesk(){
  const [desk,setDesk]=useState<Desk|null>(null),[checking,setChecking]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [tier,setTier]=useState<AdTier>('spotlight'),[project,setProject]=useState(''),[busy,setBusy]=useState(false),[auth,setAuth]=useState(false);
  const [hashes,setHashes]=useState<Record<string,string>>({}),[sent,setSent]=useState<Record<string,boolean>>({}),[now,setNow]=useState(0);
  useEffect(()=>{const tick=()=>setNow(Date.now());tick();const i=window.setInterval(tick,1000);return ()=>window.clearInterval(i);},[]);
  async function reload(signal?:AbortSignal){
    try{
      const r=await fetch('/api/advertising',{cache:'no-store',credentials:'same-origin',signal});
      const x=await r.json() as Desk&{error?:string};
      if(r.status===401){setDesk(null);setAuth(true);return;}
      if(!r.ok)throw Error(x.error||'Campaigns are unavailable.');
      setDesk(x);setAuth(false);
      for(const campaign of x.campaigns)try{
        const prior=window.sessionStorage.getItem('rmt-eth-payment:'+campaign.id);
        if(prior&&txHash.test(prior)&&!campaign.paidHash){
          setSent(old=>({...old,[campaign.id]:true}));
          setHashes(old=>old[campaign.id]?old:({...old,[campaign.id]:prior}));
        }
      }catch{}
      setProject(old=>x.projects.some((p:{id:string})=>p.id===old)?old:x.projects[0]?.id??'');
      setError('');
    }catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:'Campaigns are unavailable.');}finally{if(!signal?.aborted)setChecking(false);}
  }
  useEffect(()=>{const a=new AbortController();void reload(a.signal);return ()=>a.abort();},[]);
  async function act(payload:Record<string,unknown>,message:string){
    if(busy)return;setBusy(true);setNotice('');setError('');
    try{
      const r=await fetch('/api/advertising',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
      const x=await r.json() as {error?:string;pending?:boolean;review?:boolean};
      if(!r.ok)throw Error(x.error||'Could not update the campaign.');
      await reload();setNotice(x.pending?'Payment not finalized yet. Wait for Robinhood Chain finality, then check the same hash again.':
        x.review?'Payment recorded. RMT must review it before any sponsorship can run.':message);
    }catch(e){setError(e instanceof Error?e.message:'Could not update the campaign.');}finally{setBusy(false);}
  }
  async function pay(c:Campaign){
    if(busy||sent[c.id]||!c.invoice||c.invoice.expires<=Date.now()||desk?.checkout!=='live')return;
    const provider=(window as unknown as {ethereum?:Provider}).ethereum;
    if(!provider){setError('No browser wallet found. Use the exact amount and address below from a Robinhood Chain wallet, then paste its transaction hash.');return;}
    setBusy(true);setNotice('');setError('');
    try{
      const accounts=await provider.request({method:'eth_requestAccounts'});
      const from=Array.isArray(accounts)?accounts[0]:null;
      if(typeof from!=='string'||!/^0x[0-9a-f]{40}$/i.test(from))throw Error('Select a wallet account first.');
      if(await provider.request({method:'eth_chainId'})!==hexChain){
        try{await provider.request({method:'wallet_switchEthereumChain',params:[{chainId:hexChain}]});}
        catch(e){
          if((e as {code?:number})?.code!==4902)throw e;
          await provider.request({method:'wallet_addEthereumChain',params:[{chainId:hexChain,chainName:'Robinhood Chain',
            nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18},rpcUrls:[ROBINHOOD_RPC],blockExplorerUrls:[ROBINHOOD_EXPLORER]}]});
          await provider.request({method:'wallet_switchEthereumChain',params:[{chainId:hexChain}]});
        }
      }
      if(await provider.request({method:'eth_chainId'})!==hexChain)throw Error('Switch to Robinhood Chain before paying.');
      // Re-check the quote and ownership immediately before opening a signing prompt.
      const result=await fetch('/api/advertising',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},
        body:JSON.stringify({action:'checkout',id:c.id})});
      const x=await result.json() as {invoice?:Invoice;error?:string};
      if(!result.ok||!x.invoice||x.invoice.recipient!==c.invoice.recipient||x.invoice.wei!==c.invoice.wei||x.invoice.expires<=Date.now())
        throw Error(x.error||'The quote changed. No payment was requested.');
      if(await provider.request({method:'eth_chainId'})!==hexChain)throw Error('Wallet network changed. No payment was requested.');
      const hash=await provider.request({method:'eth_sendTransaction',params:[{from,to:x.invoice.recipient,value:'0x'+BigInt(x.invoice.wei).toString(16),data:'0x'}]});
      if(typeof hash!=='string'||!txHash.test(hash))throw Error('Check your wallet for its transaction hash before trying again.');
      setHashes(old=>({...old,[c.id]:hash}));
      setSent(old=>({...old,[c.id]:true}));
      try{window.sessionStorage.setItem('rmt-eth-payment:'+c.id,hash);}catch{}
      setNotice('Wallet submitted the payment. Do not send it again. Check its status below after it finalizes.');
    }catch(e){setError(e instanceof Error?e.message:'Wallet did not return a payment hash. Check its activity before trying again.');}
    finally{setBusy(false);}
  }
  const review=(id:string,decision:string)=>void act({action:'review',id,decision},'Review saved.');
  const campaign=(c:Campaign,staff=false)=> <article className="lv-card rc-campaign" key={c.id}>
    <header><div><span className="rc-badge">{c.state}{c.mode==='test'?' · test':''}</span><h3>{desk?.projects.find(p=>p.id===c.projectId)?.name??c.projectId}</h3></div><strong>{money(c.subtotal)}</strong></header>
    <p>{ADS[c.tier].name} {c.ends&&c.starts?<>· {date(c.starts)} to {date(c.ends)}</>:<>· 30 days once payment clears</>}</p>
    <p>{c.impressions.toLocaleString()} deduplicated views · {c.clicks.toLocaleString()} deduplicated clicks</p>
    {c.verified===false&&<p>Ownership or listing visibility changed. This campaign cannot be shown.</p>}
    {c.reason&&<p>{c.reason}</p>}
    <div className="lv-inline">
      {!staff&&c.verified!==false&&c.mode===desk?.checkout&&desk?.checkout&&c.state==='approved'&&
        <button className="lv-btn primary" disabled={busy} onClick={()=>void act({action:'checkout',id:c.id},'Quote locked. Review the exact amount before paying.')}>Get ETH quote</button>}
      {!staff&&['requested','approved'].includes(c.state)&&<button className="lv-btn" disabled={busy} onClick={()=>void act({action:'cancel',id:c.id},'Unpaid request canceled.')}>Cancel request</button>}
      {staff&&c.state==='requested'&&<><button className="lv-btn primary" disabled={busy||c.verified===false||!desk?.checkout} onClick={()=>review(c.id,'approve')}>Approve for ETH checkout</button><button className="lv-btn" disabled={busy} onClick={()=>review(c.id,'reject')}>Reject</button></>}
      {staff&&['approved','checkout','active'].includes(c.state)&&<button className="lv-btn" disabled={busy} onClick={()=>review(c.id,'stop')}>Stop delivery · no refund</button>}
    </div>
    {c.invoice&&c.paidHash&&<p><strong>{formatUnits(c.invoice.wei,'ETH')} ETH received</strong> · <a href={ROBINHOOD_EXPLORER+'/tx/'+c.paidHash} target="_blank" rel="noreferrer">View on Robinhood Chain</a>{c.needsReview?' · Staff review required':''}</p>}
    {c.invoice&&!c.paidHash&&<div className="rc-eth-payment">
      {!staff&&c.state==='checkout'&&c.verified!==false&&desk?.checkout==='live'&&now>0&&now<c.invoice.expires&&<>
        <p><strong>{formatUnits(c.invoice.wei,'ETH')} ETH</strong> · Robinhood Chain only · due {new Date(c.invoice.expires).toLocaleTimeString()} local time</p>
        <p>Recipient <code>{c.invoice.recipient}</code></p>
        <p>Use a direct native ETH transfer. Do not send WETH, use an exchange withdrawal that rounds the amount, or pay on Ethereum mainnet. Wallet gas is separate.</p>
        <button className="lv-btn primary" disabled={busy||Boolean(sent[c.id])} onClick={()=>void pay(c)}>Pay with browser wallet</button>
      </>}
      {!staff&&(c.state!=='checkout'||now>=c.invoice.expires||desk?.checkout!=='live'||c.verified===false)&&<p>Do not send a new payment. If you already paid, submit the hash for review.</p>}
      <label className="lv-field">Robinhood Chain transaction hash<input spellCheck={false} autoComplete="off" maxLength={66} placeholder="0x…" value={hashes[c.id]??''}
        onChange={e=>setHashes(old=>({...old,[c.id]:e.target.value.trim()}))}/></label>
      <button className="lv-btn" disabled={busy||!txHash.test(hashes[c.id]??'')} onClick={()=>void act({action:staff?'reconcile':'sync-own',id:c.id,hash:hashes[c.id]},'Finalized ETH payment verified.')}>Verify payment</button>
    </div>}
  </article>;
  const l=desk?.staff?.ledger;
  return <main className="lv-shell rc-shell"><nav className="lv-top"><a className="lv-brand" href="/">RMT<span>.</span></a><a href="/"><ArrowLeft size={16}/> Back to discovery</a></nav>
    <header className="rc-hero"><div className="lv-eyebrow"><Radio size={15}/> RMT / CAMPAIGNS</div><h1>Earn the <em>spotlight.</em></h1><p>Thirty days of clearly labeled visibility for verified project owners. Free listings and organic rankings stay independent.</p>
      <a className="lv-btn primary" href="#campaign-desk">Open campaign desk <ArrowUpRight size={15}/></a></header>
    <section className="rc-tier-grid" aria-label="Sponsorship tiers">
      {(Object.entries(ADS) as [AdTier,(typeof ADS)[AdTier]][]).map(([id,o])=><article key={id} className={'lv-card '+(tier===id?'rc-selected':'')}>
        <span className="rc-badge">{o.placement}</span><h2>{o.name}</h2><strong>{money(o.cents)}</strong><p>USD reference · pay in Robinhood ETH</p>
        <button className="lv-btn" aria-pressed={tier===id} onClick={()=>setTier(id)}>{tier===id?<><Check size={15}/> Selected</>:'Select '+o.name}</button>
      </article>)}
    </section>
    <section id="campaign-desk" className="rc-module"><div className="lv-eyebrow"><ShieldCheck size={16}/> VERIFIED OWNERS</div><h2>Campaign desk</h2>
      <p>Request a slot → RMT reviews the listing → secure checkout if approved → delivery begins once the payment is verified. No auto-renewal.</p>
      {checking&&<p role="status">Checking your account…</p>}{error&&<p role="alert" className="lv-error">{error}</p>}{notice&&<p role="status" className="lv-notice">{notice}</p>}
      {auth&&<><p>Sign in to request a placement for a project you own.</p><a className="lv-btn primary" href="/#account">Go to RMT account <ArrowUpRight size={15}/></a></>}
      {desk&&<>
        {desk.checkout!=='live'&&<p className="lv-notice">Robinhood Chain ETH checkout is not open. You can request a slot without paying.</p>}
        {desk.projects.length?<form className="lv-card rc-request" onSubmit={e=>{e.preventDefault();void act({action:'request',projectId:project,tier},'Request sent for review. Nothing was charged.');}}>
          <label className="lv-field">Verified project<select value={project} onChange={e=>setProject(e.target.value)}>{desk.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <button className="lv-btn primary" type="submit" disabled={!project||busy}>Request {ADS[tier].name}</button>
        </form>:<p>You don’t have an active verified project listing yet. Claim a project from its directory page first.</p>}
        <h3>My campaigns</h3>{desk.campaigns.length?<div className="rc-tier-grid">{desk.campaigns.map(c=>campaign(c))}</div>:<p>No requests yet.</p>}
      </>}
    </section>
    {desk?.staff&&<section className="rc-module"><h2>Administration</h2>
      {desk.staff.canInspect&&<button className="lv-btn" disabled={busy} onClick={()=>void act({action:'inspect-treasury'},'Receiving wallet and ETH price verified. No transaction was sent.')}>Check Robinhood ETH readiness</button>}
      <p>Verified native ETH sponsorship receipts are separate from NFT royalties and mining. Stopping a placement does not refund or move ETH.</p>
      {l&&<div className="rc-tier-grid"><article className="lv-card"><h3>Verified Robinhood ETH received</h3><strong>{formatUnits(l.wei,'ETH')} ETH</strong><p>{l.payments} verified transfers · cumulative receipts, not wallet balance</p></article>
        <article className="lv-card"><h3>Payments needing review</h3><strong>{l.review}</strong><p>Finalized transfers not eligible for automatic delivery.</p></article>
        <article className="lv-card"><h3>Accepted tier reference</h3><strong>{money(l.deliveredReference)}</strong><p>USD reference at quote time. Not an ETH valuation or cash balance.</p></article></div>}
      <h3>Review queue</h3>{desk.staff.queue.length?<div className="rc-tier-grid">{desk.staff.queue.map(c=>campaign(c,true))}</div>:<p>No campaign requests.</p>}
    </section>}
  </main>;
}
