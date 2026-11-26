'use client';
import {useEffect,useId,useState} from 'react';
import {Activity,ArrowRight,ArrowUpRight,Bitcoin,Download,Landmark,LockKeyhole,RefreshCw,ShieldCheck,Wallet} from 'lucide-react';
import {PAPER_START,PAPER_HOURS,PAPER_HOUR,PAPER_CYCLES,type MarketSample,type replayPaper} from '@/lib/lammb-paper';
import {miningOwnerPath} from '@/lib/account-navigation';
import {LammbSpotReplay,LammbSpotSignal} from './LammbSpotPaper';
import {LammbScalePortfolios} from './LammbScalePortfolios';
import type {marketPublicOverview,marketReport} from '@/lib/server/lammb-market';
import {Amounts} from './LammbVault';
import {PhaseThreeEvidence} from './LammbPhaseThree';
import {LammbMiningNav} from './LammbMiningNav';
import {LammbWalletPanel,useLammbWallet} from './LammbWalletAccess';
import './lammb-vault.css';
import './lammb-market.css';

type Replay=ReturnType<typeof replayPaper>;
type Desk={paper:Omit<Replay,'decisions'>;decisions?:Replay['decisions'];phase4?:Awaited<ReturnType<typeof marketReport>>['phase4'];portfolios?:Awaited<ReturnType<typeof marketReport>>['portfolios']};
type Point=Pick<MarketSample,'hour'|'ask'|'hashvalue'>;
type Overview=Awaited<ReturnType<typeof marketPublicOverview>>;
const sats=(n:number)=>n.toLocaleString('en-US')+' sats';
const number=(n:number)=>n.toLocaleString('en-US');
const clock=(n:number)=>new Date(n).toISOString().slice(0,16).replace('T',' ')+' UTC';
const day=(n:number)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(n);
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
export default function LammbMarketDesk({initial}:{initial:Overview|null}){
  const wallet=useLammbWallet();
  useEffect(()=>{
    const reveal=()=>{
      const id=window.location.hash.slice(1);
      if(id!=='holder-access'&&id!=='weekly-evidence'&&id!=='lm-evidence-title'&&id!=='lm-infrastructure')return;
      const section=document.getElementById(id),group=section?.closest('details');
      if(group&&!group.open){group.open=true;section?.scrollIntoView();}
    };
    reveal();window.addEventListener('hashchange',reveal);
    return()=>window.removeEventListener('hashchange',reveal);
  },[]);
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
  return <main className="lm-shell ops-workspace">
    <LammbMiningNav/>
    <header className="lm-hero ops-page-title" id="operator">
      <div className="lm-herocopy"><div className="lm-kicker"><Bitcoin size={16}/> LAMMB GENESIS</div>
        <h1>Bitcoin Mining Desk</h1>
        <p>Track what it costs to mine Bitcoin against simply holding it.</p>
        <div className="lm-actions"><a className="lm-button" href="#markets">Mining overview <ArrowRight size={15}/></a></div>
      </div>
    </header>
    <div className="lm-strip"><span><span className="lm-dot lime"/> <strong>Paper mining only</strong></span><span><i className={'lm-dot '+(!sample||stale?'amber':'lime')}/> {sample&&!stale?'Market snapshot verified':sample?'Last snapshot is stale':'Waiting for market data'}</span></div>

    <section className="lm-section" id="markets" aria-labelledby="lm-market-title">
      <div className="lm-section-head"><div><h2 id="lm-market-title">Mining overview</h2></div>
        <button className="lm-button lm-refresh" disabled={refreshing} onClick={()=>void loadOverview()} type="button"><RefreshCw size={16}/> {refreshing?'Checking…':'Refresh data'}</button></div>
      <div className="lm-market-grid"><article className="lm-card lm-signal"><div className="lm-card-head"><strong>6-hour paper signal</strong><span className={sample&&!stale&&v?.reason==='pass'?'lm-good':'lm-amber'}>{signal}</span></div>
          {sample&&v?<><div className="lm-number">{(v.margin/100).toFixed(2)}<small>%</small></div><p>{stale?'Last modeled margin · not a current signal':v.reason==='pass'?'Modeled margin after assumed fees':'Modeled margin after assumed fees · '+v.reason}</p>
            <dl><div><dt>Rental quote</dt><dd>{number(sample.ask)} sats</dd></div><div><dt>Gross network benchmark</dt><dd>{number(sample.hashvalue)} sats</dd></div><div><dt>Break-even quote</dt><dd>{v.breakEvenAsk===null?'Below minimum':sats(v.breakEvenAsk)}</dd></div></dl>
            <p className="lm-source">Quotes in sats per PH/s-day · {displayDate}</p></>:<p>We won’t show a signal before an observation has been verified.</p>}
        </article>
        <details className="lm-disclosure lm-market-history"><summary>7-day market chart</summary><article className="lm-card lm-chart-card"><div className="lm-card-head"><strong>Hashpower economics</strong><span>7-DAY WINDOW</span></div>
        <MarketChart points={overview?.history??[]}/>
        <p className="lm-source">Hourly Braiins quotes and Bitcoin network difficulty + fees. The gross benchmark is not a pool payout.</p></article></details>
      </div>
      {publicError&&<p className="lm-note" role="status">The feed couldn’t be refreshed. {sample?'Showing the last response, with no current signal.':'Try Refresh data in a moment.'}</p>}
      {overview&&!overview.marketAvailable&&!publicError&&<p className="lm-note" role="status">Market observations are temporarily unavailable. Treasury data loads independently.</p>}
    </section>

    <LammbSpotSignal signal={publicError?null:overview?.phase4??null}/>
    <details className="lm-disclosure"><summary>Paper results &amp; royalties</summary>
    <section className="lm-section" aria-labelledby="lm-evidence-title"><div className="lm-kicker">02 / PROOF OF WORK</div><h2 id="lm-evidence-title">Paper vs. actual</h2><div className="lm-evidence">
      <article className="lm-card"><Activity size={21}/><div className="lm-kicker">SIMULATED ONLY</div><h3>Mine or keep the sats?</h3>
        {v?<><dl><div><dt>Same budget kept in BTC</dt><dd>{sats(v.btcBenchmark)}</dd></div><div><dt>Modeled mining payout</dt><dd>{sats(v.returned)}</dd></div></dl><p>{stale?'Last observation only. ':''}{v.advantage===0?'Matches the benchmark.':sats(Math.abs(v.advantage))+(v.advantage<0?' less than':' more than')+' the direct BTC benchmark.'}</p></>:<p>Waiting for enough data to compare the same budget.</p>}
        <p className="lm-source">Model includes estimated fees and an exit reserve. No trade or BTC purchase.</p></article>
      <article className="lm-card"><Landmark size={21}/><div className="lm-kicker">VERIFIED ON-CHAIN RECEIPTS</div><h3>LAMMB royalties</h3>
        {overview?.treasury?<><Amounts totals={overview.treasury.totals} empty="No verified royalty receipts logged."/><p>{overview.treasury.count} verified {overview.treasury.count===1?'receipt':'receipts'}. These are royalties, not mined BTC or a wallet balance.</p></>:<p>{refreshing?'Checking the royalty ledger…':'Verified royalty totals are unavailable right now.'}</p>}
        <a href="/treasury">Treasury details <ArrowUpRight size={15}/></a></article>
      <article className="lm-card"><Bitcoin size={21}/><div className="lm-kicker">ACTUAL MINING</div><h3>BTC paid out</h3><p>No verified BTC mining payout is published in this desk. Simulated sats and royalty receipts are never counted as mining income.</p><a href="/lammb-vault#wallet-access">5+ holder mining activity <ArrowUpRight size={15}/></a></article>
    </div></section>

    </details>
    {overview&&<details className="lm-disclosure"><summary>Profitability report &amp; calculator</summary><PhaseThreeEvidence week={overview.sevenDay} archive={overview.closedWeeks} sample={sample??null} stale={stale}/></details>}
    <details className="lm-disclosure"><summary>Mining infrastructure research</summary>
    <p><strong>Lightning.</strong> Braiins Pool supports Lightning Address and one-time Lightning invoices. An address with no Lightning receiving route cannot receive these payouts. Liquidity, custody and moving funds to the on-chain treasury still need review. <a href="https://academy.braiins.com/braiins-pool/rewards-and-payouts" target="_blank" rel="noreferrer">Braiins payout documentation</a></p>
    <p><strong>Used vs. efficient hardware.</strong> The 104 TH/s S19j Pro is rated at 3,068 W. The 200 TH/s S21 is rated at 3,500 W. At a hypothetical $0.07/kWh they use about $5.15 and $5.88 of power per day, respectively, before hosting, repairs or machine cost. Compare all-in costs and removal rights before shortlisting a machine.</p>
    <section className="lm-section" aria-labelledby="lm-infrastructure"><div className="lm-kicker">04 / INFRASTRUCTURE</div><h2 id="lm-infrastructure">Rental, equipment, and contracted capacity</h2>
      <div className="lm-evidence"><article className="lm-card"><h3>Rent hashpower</h3><p>Short-term test of delivery and fees. No hardware or resale value.</p><a href="https://hashpower.braiins.com/" target="_blank" rel="noreferrer">Braiins market reference <ArrowUpRight size={15}/></a></article>
      <article className="lm-card"><h3>Own a hosted ASIC</h3><p>Hardware ownership depends on the contract. Compare purchase cost, power, repairs, uptime and removal rights.</p><a href="https://www.simplemining.io/documents/Hosting_Agreement.pdf" target="_blank" rel="noreferrer">Example hosting agreement <ArrowUpRight size={15}/></a></article>
      <article className="lm-card"><h3>Third-party vault units</h3><p>Operator-managed exposure, not titled hardware. Check custody, fees, vesting and exit liquidity.</p><a href="https://www.bankerlabs.io/vault-paper/latest.pdf" target="_blank" rel="noreferrer">Example vault structure <ArrowUpRight size={15}/></a></article>

      </div>
      <details className="lm-card lm-phase-details"><summary>Incremental capacity research</summary>
        <ul><li><strong>GoMining</strong> markets digital units tied to computing capacity. Verify service terms, fees and resale liquidity. No title to a specific ASIC was established. <a href="https://docs.gomining.com/assets/product/miners/about" target="_blank" rel="noreferrer">Product documentation</a></li>
        <li><strong>Futura</strong> offers economic fractions but its terms deny individual possession or inspection to partial holders. No low-budget quote was verified. <a href="https://futura-mining.com/terms-conditions" target="_blank" rel="noreferrer">Fractional terms</a></li>
        <li><strong>Braiins and Luxor</strong> offer deliverable contracts. These can extend access to hashrate but have terms, counterparty exposure and no machine title. <a href="https://docs.luxor.tech/platform/derivatives/luxor-contract-and-market-details/luxors-deliverable-bitcoin-hashrate-forward" target="_blank" rel="noreferrer">Luxor contract documentation</a></li></ul>
        <p>No verified $20 path to owning an interest in a specifically titled, removable hosted ASIC. Renting capacity and buying operator units remain distinct from equipment ownership.</p>
      </details>
    </section>
    </details>
    <details id="holder-access" className="lm-disclosure"><summary>Holder tools &amp; access levels</summary>
      <a className="lm-button" href={miningOwnerPath} target="_top"><ShieldCheck size={16}/> Owner access <ArrowRight size={15}/></a>
      <p className="lm-leadin">Verify a Genesis wallet with a message signature. No transaction or token approval is requested.</p>
      <div className="lm-card lm-access"><h3><Wallet size={19}/> Verify a Genesis wallet</h3><LammbWalletPanel access={wallet} id="market-provider" market/></div>
      <ul className="lm-tiers" aria-label="Vault access levels"><li><strong>5+</strong><span>Vault ledger &amp; pool activity</span></li><li><strong>10+</strong><span>Private paper replay &amp; evidence coverage</span></li><li><strong>25+</strong><span>Time-stamped decision log &amp; export</span></li></ul>
      {privateError&&<p className="lm-note" role="status">Private data couldn’t be rechecked. The public dashboard is still available.</p>}
      <LammbSpotReplay replay={desk?.phase4??null}/>
      {desk&&<LammbScalePortfolios reports={desk.portfolios??null}/>}
      {p&&<div className="lm-card lm-private"><div className="lm-card-head"><h3><LockKeyhole size={18}/> Legacy paper replay</h3><span>{role==='owner'?'OWNER':'VERIFIED HOLDER'}</span></div>
        <p>{sats(PAPER_START)} fictional starting balance. An assumed fill settles only after {PAPER_HOURS} consecutive observations.</p>
        <dl><div><dt>Simulated cash</dt><dd>{sats(p.cash)}</dd></div><div><dt>Settled simulated P&amp;L</dt><dd>{sats(p.pnl)}</dd></div><div><dt>Evidence coverage</dt><dd>{p.samples} / {PAPER_CYCLES} hours</dd></div></dl>
        <p>{p.blocked?'A missing hour froze an open paper position.':p.open?'A paper position is awaiting evidence.':'No open paper position.'} {p.settled} settled · {p.losses} losses.</p>
        {desk?.decisions&&<details className="lm-log"><summary>Founders Circle decision log</summary><button className="lm-button" type="button" onClick={exportLog}><Download size={16}/> Export JSON</button>
          <ul>{desk.decisions.slice(-16).reverse().map((item,i)=><li key={item.hour+'-'+i}><time dateTime={new Date(item.hour).toISOString()}>{clock(item.hour)}</time><span>{item.decision}</span><strong>{item.profit===undefined?'—':sats(item.profit)}</strong></li>)}</ul>
          {desk.decisions.length===0&&<p>Waiting for observations.</p>}</details>}
      </div>}
    </details>
    <footer className="lm-footer"><strong>RMT<span>.</span> / OPERATIONS</strong><a href="/operations">Back to RMT Operations <ArrowUpRight size={15}/></a></footer>
  </main>;
}
