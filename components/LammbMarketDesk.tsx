'use client';
import {useEffect,useState} from 'react';
import {ArrowLeft,BarChart3,Download,RefreshCw} from 'lucide-react';
import {PAPER_START,PAPER_HOURS,type MarketSample,type replayPaper,type evaluatePaper} from '@/lib/lammb-paper';
import './lammb-vault.css';
import './rmt-commercial.css';
type Replay=ReturnType<typeof replayPaper>;
type Desk={observation:string;sample:MarketSample|null;stale:boolean;verdict:ReturnType<typeof evaluatePaper>|null;paper:Omit<Replay,'decisions'>;decisions?:Replay['decisions']};
const sats=(v:number)=>v.toLocaleString('en-US')+' sats';
const clock=(n:number)=>new Date(n).toISOString().slice(0,16).replace('T',' ')+' UTC';
export default function LammbMarketDesk(){
  const [desk,setDesk]=useState<Desk|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
  async function load(signal?:AbortSignal){
    setLoading(true);setError('');
    try{
      let r=await fetch('/api/lammb-vault?view=market',{cache:'no-store',signal});
      if(r.status===401||r.status===403){const owner=await fetch('/api/lammb-market',{cache:'no-store',signal});if(owner.ok)r=owner;}
      const x=await r.json() as Desk&{error?:string};
      if(!r.ok)throw Error(r.status===401||r.status===403?'Connect a wallet holding at least 10 LAMMBs, or sign in as the RMT owner.':x.error||'Market data is unavailable.');
      setDesk(x);
    }catch(e){if(!signal?.aborted){setDesk(null);setError(e instanceof Error?e.message:'Market data is unavailable.');}}finally{if(!signal?.aborted)setLoading(false);}
  }
  useEffect(()=>{const a=new AbortController();void load(a.signal);return ()=>a.abort();},[]);
  const s=desk?.sample,v=desk?.verdict,p=desk?.paper;
  function exportLog(){
    if(!desk?.decisions)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify({kind:'paper simulation only',observations:desk.paper.samples,decisions:desk.decisions},null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='lammb-paper-decisions.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),200);
  }
  return <main className="lv-shell rc-shell"><nav className="lv-top"><a className="lv-brand" href="/">RMT<span>.</span></a><a href="/lammb-vault"><ArrowLeft size={16}/> Back to Vault</a></nav>
    <header className="rc-hero"><div className="lv-eyebrow"><BarChart3 size={15}/> LAMMB / OPERATOR</div><h1>Market <em>desk.</em></h1>
    <p>Compare Braiins rental depth with expected Bitcoin rewards. A rolling paper replay observes the market without sending bids, moving funds or promising yield.</p></header>
    {loading&&<p role="status">Reading authorized observations…</p>}{error&&<p role="alert" className="lv-error">{error}</p>}
    <button className="lv-btn" type="button" onClick={()=>void load()} disabled={loading}><RefreshCw size={15}/> Refresh</button>
    {desk&&<section className="rc-module"><h2>Spot economics</h2>
      {!s||!v?<p>No verified provider observation yet. No trade is simulated.</p>:<><p>{desk.stale?'Stale observation. No new signal.':'Latest verified observation'} · {clock(s.observed)}</p>
      <div className="rc-tier-grid">
        <article className="lv-card"><h3>Conservative entry cost</h3><strong>{sats(s.ask)}</strong><p>Per PH/s-day · {(s.depth/1000).toLocaleString()} PH/s unmatched at the quoted depth.</p></article>
        <article className="lv-card"><h3>Bitcoin gross benchmark</h3><strong>{sats(s.hashvalue)}</strong><p>Per PH/s-day · network difficulty and 144-block fees. Not pool proceeds.</p></article>
        <article className="lv-card"><h3>{PAPER_HOURS}h paper verdict</h3><strong>{desk.stale?'Stale':v.reason==='pass'?'Eligible in model':'Skip'}</strong><p>{v.reason} · {(v.margin/100).toFixed(2)}% modeled margin · {s.pool_bps/100}% assumed pool fee and {s.market_bps/100}% assumed market fee.</p></article>
      </div></>}
      {p&&<><h2>Seven-day rolling simulation</h2><p>Starts with {sats(PAPER_START)} of fictional funds. A trade requires six consecutive observations after an assumed fill. Units are satoshis, not USD or NFT dividends.</p>
        <div className="rc-tier-grid"><article className="lv-card"><h3>Simulated spendable balance</h3><strong>{sats(p.cash)}</strong></article>
          <article className="lv-card"><h3>Settled simulated P&amp;L</h3><strong>{sats(p.pnl)}</strong><p>{p.settled} settled · {p.losses} losses</p></article>
          <article className="lv-card"><h3>Evidence coverage</h3><strong>{p.samples} hours sampled</strong><p>{p.blocked?'Missing observations froze the paper position.':p.open?'An assumed position is awaiting settlement.':'No open position.'}</p></article></div>
      </>}
      {desk.decisions&&<section className="lv-card"><h3>Founders Circle evidence</h3><button className="lv-btn" type="button" onClick={exportLog}><Download size={15}/> Export decision log</button>
      <div className="rc-table">{desk.decisions.slice(-16).reverse().map((item,i)=><div className="rc-row" key={item.hour+'-'+i}><span>{clock(item.hour)}</span><span>{item.decision}</span><span>{item.profit===undefined?'—':sats(item.profit)}</span></div>)}</div>
      {desk.decisions.length===0&&<p>The log is waiting for observations.</p>}</section>}
    </section>}
  </main>;
}
