'use client';
import {useEffect,useId,useState} from 'react';
import {Activity,ArrowDown,ArrowLeft,ArrowRight,ArrowUpRight,Bitcoin,Download,Landmark,LockKeyhole,RefreshCw,ShieldCheck,Wallet} from 'lucide-react';
import {PAPER_START,PAPER_HOURS,PAPER_HOUR,PAPER_CYCLES,type MarketSample,type replayPaper} from '@/lib/lammb-paper';
import {signInHref} from '@/lib/account-navigation';
import type {marketPublicOverview} from '@/lib/server/lammb-market';
import {Amounts} from './LammbVault';
import {PhaseThreeEvidence,PhaseThreeOwner} from './LammbPhaseThree';
import {LammbWalletPanel,useLammbWallet} from './LammbWalletAccess';
import './lammb-vault.css';
import './lammb-market.css';

type Replay=ReturnType<typeof replayPaper>;
type Desk={paper:Omit<Replay,'decisions'>;decisions?:Replay['decisions']};
type Point=Pick<MarketSample,'hour'|'ask'|'hashvalue'>;
type Overview=Awaited<ReturnType<typeof marketPublicOverview>>;
const sats=(n:number)=>n.toLocaleString('en-US')+' sats';
const number=(n:number)=>n.toLocaleString('en-US');
const clock=(n:number)=>new Date(n).toISOString().slice(0,16).replace('T',' ')+' UTC';
const day=(n:number)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(n);
const ownerHref=signInHref('/lammb-vault/market#operator');
function MarketChart({points}:{points:Point[]}){
  const id=useId(),w=720,h=228,l=16,r=16,top=24,bottom=20;
  if(!points.length)return <div className="lm-chart-empty"><Activity size={24}/><strong>Waiting for a verified snapshot</strong><span>The chart only plots observations received from the monitoring feed.</span></div>;
  const values=points.flatMap(p=>[p.ask,p.hashvalue]),rawMin=Math.min(...values),rawMax=Math.max(...values);
  const step=Math.max(1000,Math.ceil((rawMax-rawMin)/3000)*1000);
  const lo=Math.max(0,Math.floor(rawMin/step)*step-step),hi=Math.ceil(rawMax/step)*step+step;
  const first=points[0],last=points.at(-1)!,span=last.hour-first.hour;
  const x=(v:number)=>span?l+(v-first.hour)/span*(w-l-r):w/2;
  const y=(v:number)=>h-bottom-(v-lo)/(hi-lo)*(h-top-bottom);
  const ticks=Array.from({length:4},(_,i)=>lo+i*(hi-lo)/3);
  const color={ask:'#eec27c',hashvalue:'#dafa82'};
  return <figure className="lm-chart" aria-labelledby={id+'-cap'}>
    <figcaption id={id+'-cap'}><span><i className="lm-dot amber"/> Braiins rental quote</span><span><i className="lm-dot lime"/> Bitcoin gross benchmark</span></figcaption>
    <div className="lm-chart-grid"><div className="lm-axis" aria-hidden="true">{ticks.map(n=><span key={n} style={{top:(y(n)/h*100)+'%'}}>{Math.round(n/1000)}k</span>)}</div>
      <svg viewBox={'0 0 '+w+' '+h} preserveAspectRatio="none" role="img" aria-label={'Hourly quotes in sats per PH per day. Latest rental '+sats(last.ask)+'; gross benchmark '+sats(last.hashvalue)+'. Gaps indicate missing observations.'}>
        {ticks.map(n=><line key={n} x1={0} y1={y(n)} x2={w} y2={y(n)} stroke="#303a36" strokeDasharray="4 6" vectorEffect="non-scaling-stroke"/>)}
        {(['ask','hashvalue'] as const).map(key=><g key={key}>
          <path d={points.map((p,i)=>(i&&p.hour-points[i-1].hour===PAPER_HOUR?'L':'M')+x(p.hour)+' '+y(p[key])).join(' ')} stroke={color[key]} strokeWidth="2.5" fill="none" vectorEffect="non-scaling-stroke"/>
          {points.map((p,i)=>points.length<=24||i===points.length-1?<circle key={p.hour} cx={x(p.hour)} cy={y(p[key])} r={i===points.length-1?5:3} fill={color[key]}/>:null)}
        </g>)}
      </svg>
    </div>
    <div className="lm-dates"><span>{day(first.hour)} UTC</span><span>{clock(last.hour)}</span></div>
    <p className="lm-chart-note">{points.length} recorded {points.length===1?'hour':'hours'} · sats per PH/s-day · missing hours are not interpolated</p>
  </figure>;
}
function MiningMark(){
  return <div className="lm-brand-mark" aria-hidden="true"><svg viewBox="0 0 310 220" fill="none">
    <defs><pattern id="lm-grid" width="19" height="19" patternUnits="userSpaceOnUse"><path d="M19 0H0v19" stroke="#92a87d" strokeOpacity=".16"/></pattern><radialGradient id="lm-glow"><stop stopColor="#b5e664" stopOpacity=".23"/><stop offset="1" stopColor="#b5e664" stopOpacity="0"/></radialGradient><linearGradient id="lm-case" x1="78" y1="50" x2="233" y2="182" gradientUnits="userSpaceOnUse"><stop stopColor="#354533"/><stop offset="1" stopColor="#121b17"/></linearGradient></defs>
    <path fill="url(#lm-grid)" d="M0 0h310v220H0z"/><ellipse cx="155" cy="110" rx="153" ry="110" fill="url(#lm-glow)"/>
    <path d="m25 137 53 30 78-42 81 40 49-26M26 156l50 29 83-46 77 45 50-29" stroke="#98af80" strokeOpacity=".45" strokeDasharray="4 6"/>
    <path d="m72 89 82-44 83 43v75l-83 44-82-44z" fill="url(#lm-case)" stroke="#adc68f"/><path d="m72 89 82 45 83-46m-83 46v73" stroke="#adc68f"/>
    <path d="m101 94 53-31 53 28-53 30z" fill="#dafa82" fillOpacity=".13" stroke="#dafa82"/>
    <path d="m98 125 27 15m-27-3 27 15m-27-3 27 15m61-31 24-13m-24 25 24-13m-24 25 24-13" stroke="#829c74" strokeWidth="2"/>
    <circle cx="154" cy="93" r="18" fill="#202e20" stroke="#dafa82"/><path d="M152 83v18m5-18v18m-9-15h9a3 3 0 0 1 0 6h-9m0 0h10a3 3 0 0 1 0 6h-10" stroke="#dafa82" strokeWidth="1.3" strokeLinecap="round"/>
    <path d="M43 77h19m-10-9v18m196 29h20m-10-10v20" stroke="#dafa82" strokeOpacity=".7"/>
  </svg><span>FIG. 01 / HASHPOWER LAB</span></div>;
}

export default function LammbMarketDesk({initial}:{initial:Overview|null}){
  const wallet=useLammbWallet();
  const [overview,setOverview]=useState<Overview|null>(initial),[publicError,setPublicError]=useState(false),[refreshing,setRefreshing]=useState(false);
  const [desk,setDesk]=useState<Desk|null>(null),[role,setRole]=useState<'holder'|'owner'|null>(null),[privateError,setPrivateError]=useState(false);
  const holder=wallet.member?.eligible===true&&wallet.member.balance>=10;
  const walletAddress=wallet.member?.address;
  async function loadOverview(signal?:AbortSignal){
    setRefreshing(true);setPublicError(false);
    try{
      const response=await fetch('/api/lammb-market/overview',{cache:'no-store',signal});
      if(!response.ok)throw Error('unavailable');
      const value=await response.json() as Overview;if(!signal?.aborted)setOverview(value);
    }catch{if(!signal?.aborted)setPublicError(true);}
    finally{if(!signal?.aborted)setRefreshing(false);}
  }
  useEffect(()=>{
    const c=new AbortController();
    const read=()=>{if(!document.hidden)void loadOverview(c.signal);};
    read();
    const timer=setInterval(read,120_000);
    document.addEventListener('visibilitychange',read);
    return()=>{c.abort();clearInterval(timer);document.removeEventListener('visibilitychange',read);};
  },[]);
  useEffect(()=>{
    setDesk(null);setRole(null);setPrivateError(false);
    const c=new AbortController();let busy=false;
    const check=async()=>{
      if(busy||document.hidden)return;busy=true;
      try{
        let current:'owner'|'holder'='owner';
        const get=(route:string)=>fetch(route,{cache:'no-store',signal:c.signal,credentials:'same-origin'});
        let response=await get('/api/lammb-market');
        if(!response.ok&&holder){current='holder';response=await get('/api/lammb-vault?view=market');}
        if(!response.ok){if(!c.signal.aborted){setDesk(null);setRole(null);setPrivateError(response.status!==401&&response.status!==403&&response.status!==404);}return;}
        const value=await response.json() as Desk;
        if(!c.signal.aborted){setDesk(value);setRole(current);setPrivateError(false);}
      }catch{if(!c.signal.aborted){setDesk(null);setRole(null);setPrivateError(true);}}
      finally{busy=false;}
    };
    void check();
    const timer=setInterval(()=>void check(),45_000);
    document.addEventListener('visibilitychange',check);
    return()=>{c.abort();clearInterval(timer);document.removeEventListener('visibilitychange',check);};
  },[holder,walletAddress,wallet.member?.balance]);
  const sample=overview?.sample,v=overview?.verdict,p=desk?.paper;
  const stale=Boolean(publicError||overview?.stale||!overview?.marketAvailable);
  const signal=sample&&v?!stale?v.reason==='pass'?'Passes paper screen':'Skip rental':'Snapshot stale':'Awaiting data';
  const displayDate=sample?clock(sample.observed):null;
  function exportLog(){
    if(!desk?.decisions)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify({kind:'paper simulation only',observations:desk.paper.samples,decisions:desk.decisions},null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='lammb-paper-decisions.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),200);
  }
  return <main className="lm-shell">
    <nav className="lm-nav" aria-label="Mining desk navigation"><a className="lm-rmt" href="/" aria-label="RMT home">RMT<span>.</span></a><span className="lm-nav-sep" aria-hidden="true"/><span className="lm-nav-id">LAMMB VAULT</span><a className="lm-back" href="/lammb-vault"><ArrowLeft size={16}/> Back to Vault</a></nav>
    <header className="lm-hero">
      <div className="lm-herocopy"><div className="lm-kicker"><span className="lm-dot lime"/> LAMMB GENESIS / RESEARCH</div>
        <h1>Bitcoin<br className="lm-mobile-break"/> mining <em>desk.</em></h1>
        <p>What does it cost to mine a sat? Follow real Braiins quotes, compare them with Bitcoin’s network economics, and see what we’d skip.</p>
        <div className="lm-actions"><a className="lm-button lm-primary" href="#markets">Explore the numbers <ArrowDown size={16}/></a><a className="lm-button" href="#operator"><Wallet size={16}/> Holder &amp; owner access</a></div>
      </div><MiningMark/>
    </header>
    <div className="lm-strip"><span><Bitcoin size={17}/> <strong>Paper mining</strong></span><span>No funds deployed by the desk</span><span><i className={'lm-dot '+(!sample||stale?'amber':'lime')}/> {sample&&!stale?'Market snapshot verified':sample?'Last snapshot is stale':'Monitoring feed'}</span></div>

    <section className="lm-section" id="markets" aria-labelledby="lm-market-title">
      <div className="lm-section-head"><div><div className="lm-kicker">01 / MARKET WATCH</div><h2 id="lm-market-title">Cost vs. reward</h2></div>
        <button className="lm-button lm-refresh" disabled={refreshing} onClick={()=>void loadOverview()} type="button"><RefreshCw size={16}/> {refreshing?'Checking…':'Refresh data'}</button></div>
      <div className="lm-market-grid"><article className="lm-card lm-chart-card"><div className="lm-card-head"><strong>Hashpower economics</strong><span>7-DAY WINDOW</span></div>
        <MarketChart points={overview?.history??[]}/>
        <p className="lm-source">Hourly Braiins quotes and Bitcoin network difficulty + fees. The gross benchmark is not a pool payout.</p></article>
        <article className="lm-card lm-signal"><div className="lm-card-head"><strong>6-hour paper signal</strong><span className={sample&&!stale&&v?.reason==='pass'?'lm-good':'lm-amber'}>{signal}</span></div>
          {sample&&v?<><div className="lm-number">{(v.margin/100).toFixed(2)}<small>%</small></div><p>{stale?'Last modeled margin · not a current signal':v.reason==='pass'?'Modeled margin after assumed fees':'Modeled margin after assumed fees · '+v.reason}</p>
            <dl><div><dt>Rental quote</dt><dd>{number(sample.ask)} sats</dd></div><div><dt>Gross network benchmark</dt><dd>{number(sample.hashvalue)} sats</dd></div><div><dt>Break-even quote</dt><dd>{v.breakEvenAsk===null?'Below minimum':sats(v.breakEvenAsk)}</dd></div></dl>
            <p className="lm-source">Quotes in sats per PH/s-day · {displayDate}</p></>:<p>We won’t show a signal before an observation has been verified.</p>}
        </article>
      </div>
      {publicError&&<p className="lm-note" role="status">The feed couldn’t be refreshed. {sample?'Showing the last response, with no current signal.':'Try Refresh data in a moment.'}</p>}
      {overview&&!overview.marketAvailable&&!publicError&&<p className="lm-note" role="status">Market observations are temporarily unavailable. Treasury data loads independently.</p>}
    </section>

    <section className="lm-section" aria-labelledby="lm-evidence-title"><div className="lm-kicker">02 / PROOF OF WORK</div><h2 id="lm-evidence-title">Paper vs. actual</h2><div className="lm-evidence">
      <article className="lm-card"><Activity size={21}/><div className="lm-kicker">SIMULATED ONLY</div><h3>Mine or keep the sats?</h3>
        {v?<><dl><div><dt>Same budget kept in BTC</dt><dd>{sats(v.btcBenchmark)}</dd></div><div><dt>Modeled mining payout</dt><dd>{sats(v.returned)}</dd></div></dl><p>{stale?'Last observation only. ':''}{v.advantage===0?'Matches the benchmark.':sats(Math.abs(v.advantage))+(v.advantage<0?' less than':' more than')+' the direct BTC benchmark.'}</p></>:<p>Waiting for enough data to compare the same budget.</p>}
        <p className="lm-source">Model includes estimated fees and an exit reserve. No trade or BTC purchase.</p></article>
      <article className="lm-card"><Landmark size={21}/><div className="lm-kicker">VERIFIED ON-CHAIN RECEIPTS</div><h3>LAMMB royalties</h3>
        {overview?.treasury?<><Amounts totals={overview.treasury.totals} empty="No verified royalty receipts logged."/><p>{overview.treasury.count} verified {overview.treasury.count===1?'receipt':'receipts'}. These are royalties, not mined BTC or a wallet balance.</p></>:<p>{refreshing?'Checking the royalty ledger…':'Verified royalty totals are unavailable right now.'}</p>}
        <a href="/lammb-vault#treasury">Treasury details <ArrowUpRight size={15}/></a></article>
      <article className="lm-card"><Bitcoin size={21}/><div className="lm-kicker">ACTUAL MINING</div><h3>BTC paid out</h3><p>No verified BTC mining payout is published in this desk. Simulated sats and royalty receipts are never counted as mining income.</p><a href="/lammb-vault#wallet-access">5+ holder mining activity <ArrowUpRight size={15}/></a></article>
    </div></section>

    {overview&&<PhaseThreeEvidence week={overview.sevenDay} archive={overview.closedWeeks} sample={sample??null} stale={stale}/>}
    <section id="operator" className="lm-section" aria-labelledby="lm-operator-title"><div className="lm-kicker">03 / PRIVATE WORKSPACE</div><h2 id="lm-operator-title">Operator access</h2><p className="lm-leadin">The dashboard is public. Wallet verification unlocks private tools and asks for a message signature only. No transaction or token approval.</p>
      <div className="lm-access-grid">
        <div className="lm-card lm-access"><h3><Wallet size={19}/> Verify a Genesis wallet</h3><LammbWalletPanel access={wallet} id="market-provider" market/></div>
        <div className="lm-card lm-access"><h3><ShieldCheck size={19}/> RMT owner</h3><p>{role==='owner'?'Owner session verified. Your private tools are available below.':'Sign in with your RMT owner account, then return directly to the Mining Desk.'}</p>
          {role==='owner'?<a className="lm-button" href="/lammb-vault/manage">Open owner console <ArrowRight size={16}/></a>:<a className="lm-button" href={ownerHref} target="_top">Owner sign-in <ArrowRight size={16}/></a>}
        </div>
      </div>
      <ul className="lm-tiers" aria-label="Vault access levels"><li><strong>5+</strong><span>Vault ledger &amp; pool activity</span></li><li><strong>10+</strong><span>Private paper replay &amp; evidence coverage</span></li><li><strong>25+</strong><span>Time-stamped decision log &amp; export</span></li></ul>
      {privateError&&<p className="lm-note" role="status">Private data couldn’t be rechecked. The public dashboard is still available.</p>}
      {p&&<div className="lm-card lm-private"><div className="lm-card-head"><h3><LockKeyhole size={18}/> Private paper replay</h3><span>{role==='owner'?'OWNER':'VERIFIED HOLDER'}</span></div>
        <p>{sats(PAPER_START)} fictional starting balance. An assumed fill settles only after {PAPER_HOURS} consecutive observations.</p>
        <dl><div><dt>Simulated cash</dt><dd>{sats(p.cash)}</dd></div><div><dt>Settled simulated P&amp;L</dt><dd>{sats(p.pnl)}</dd></div><div><dt>Evidence coverage</dt><dd>{p.samples} / {PAPER_CYCLES} hours</dd></div></dl>
        <p>{p.blocked?'A missing hour froze an open paper position.':p.open?'A paper position is awaiting evidence.':'No open paper position.'} {p.settled} settled · {p.losses} losses.</p>
        {desk?.decisions&&<details className="lm-log"><summary>Founders Circle decision log</summary><button className="lm-button" type="button" onClick={exportLog}><Download size={16}/> Export JSON</button>
          <ul>{desk.decisions.slice(-16).reverse().map((item,i)=><li key={item.hour+'-'+i}><time dateTime={new Date(item.hour).toISOString()}>{clock(item.hour)}</time><span>{item.decision}</span><strong>{item.profit===undefined?'—':sats(item.profit)}</strong></li>)}</ul>
          {desk.decisions.length===0&&<p>Waiting for observations.</p>}</details>}
      </div>}
      {role==='owner'&&<PhaseThreeOwner week={overview?.sevenDay} sample={sample} stale={stale}/>}
    </section>
    <section className="lm-section" aria-labelledby="lm-infrastructure"><div className="lm-kicker">04 / INFRASTRUCTURE</div><h2 id="lm-infrastructure">Rental, equipment, and contracted capacity</h2>
      <div className="lm-evidence"><article className="lm-card"><h3>Rent hashpower</h3><p>Short-term test of delivery and fees. No hardware or resale value.</p><a href="https://hashpower.braiins.com/" target="_blank" rel="noreferrer">Braiins market reference <ArrowUpRight size={15}/></a></article>
      <article className="lm-card"><h3>Own a hosted ASIC</h3><p>Hardware ownership depends on the contract. Compare purchase cost, power, repairs, uptime and removal rights.</p><a href="https://www.simplemining.io/documents/Hosting_Agreement.pdf" target="_blank" rel="noreferrer">Example hosting agreement <ArrowUpRight size={15}/></a></article>
      <article className="lm-card"><h3>Third-party vault units</h3><p>Operator-managed exposure, not titled hardware. Check custody, fees, vesting and exit liquidity.</p><a href="https://www.bankerlabs.io/vault-paper/latest.pdf" target="_blank" rel="noreferrer">Example vault structure <ArrowUpRight size={15}/></a></article></div>
      <details className="lm-card lm-phase-details"><summary>Incremental capacity research</summary>
        <ul><li><strong>GoMining</strong> markets digital units tied to computing capacity. Verify service terms, fees and resale liquidity. No title to a specific ASIC was established. <a href="https://docs.gomining.com/assets/product/miners/about" target="_blank" rel="noreferrer">Product documentation</a></li>
        <li><strong>Futura</strong> offers economic fractions but its terms deny individual possession or inspection to partial holders. No low-budget quote was verified. <a href="https://futura-mining.com/terms-conditions" target="_blank" rel="noreferrer">Fractional terms</a></li>
        <li><strong>Braiins and Luxor</strong> offer deliverable contracts. These can extend access to hashrate but have terms, counterparty exposure and no machine title. <a href="https://docs.luxor.tech/platform/derivatives/luxor-contract-and-market-details/luxors-deliverable-bitcoin-hashrate-forward" target="_blank" rel="noreferrer">Luxor contract documentation</a></li></ul>
        <p>No verified $20 path to owning an interest in a specifically titled, removable hosted ASIC. Renting capacity and buying operator units remain distinct from equipment ownership.</p>
      </details>
    </section>
    <footer className="lm-footer"><strong>RMT<span>.</span> / LAMMB VAULT</strong><a href="/lammb-vault">Back to the Vault <ArrowUpRight size={15}/></a></footer>
  </main>;
}
