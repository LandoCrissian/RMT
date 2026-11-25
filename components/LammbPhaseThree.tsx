'use client';
import {useEffect,useState} from 'react';
import {Activity,ArrowUpRight,BookOpen,ShieldCheck} from 'lucide-react';
import {comparePhase3,type CostInputs,type summarizeWeek} from '@/lib/lammb-phase3';
import type {MarketSample} from '@/lib/lammb-paper';
import type {MiningStatus} from '@/lib/lammb-vault';
import {MiningActivity} from './LammbVault';
type Week=ReturnType<typeof summarizeWeek>;
const span=(n:number)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(n);
const sats=(n:number|null)=>n===null?'—':n.toLocaleString('en-US',{maximumFractionDigits:1})+' sats';
const dollars=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const label:Record<Week['screen'],string>={incomplete:'Insufficient coverage','insufficient-edge':'No repeatable edge','review-eligible':'Eligible for review only'};
export function PhaseThreeEvidence({week,archive,sample,stale}:{
 week:Week;archive:{saved:number;window:Week}[];sample:MarketSample|null;stale:boolean;
}){
 const [input,setInput]=useState({
  btcUsd:'',buyFeePct:'1',withdrawalSats:'0',asicTh:'200',asicWatts:'3500',asicCostUsd:'2500',kwhUsd:'0.065',uptimePct:'95',amortizeDays:'730',dailyReserveUsd:'0',
 });
 const valid=Object.values(input).every(v=>/^\d+(?:\.\d+)?$/.test(v));
 const comp=sample&&!stale&&valid?comparePhase3(sample,Object.fromEntries(Object.entries(input).map(([k,v])=>[k,Number(v)])) as CostInputs):null;
 const fields=[
  ['btcUsd','BTC / USD price'],['buyFeePct','Buy fee %'],['withdrawalSats','Withdrawal sats'],['asicCostUsd','ASIC cost, USD'],
  ['asicTh','Hashrate, TH/s'],['asicWatts','Nameplate watts'],['kwhUsd','Power, $/kWh'],['uptimePct','Uptime %'],
  ['amortizeDays','Amortization days'],['dailyReserveUsd','Daily repair / hosting reserve, USD'],
 ] as const;
 return <section id="weekly-evidence" className="lm-section" aria-labelledby="lm-week-title">
  <div className="lm-kicker">02B / PHASE 3 EVIDENCE</div><h2 id="lm-week-title">Seven-day profitability report</h2>
  <p>Rolling window from {span(week.start)} to {span(week.end)} UTC. Missing hours are not backfilled. The collector saves a separate closed-window report at each UTC day boundary once observations are available.</p>
  <div className="lm-evidence">
   <article className="lm-card"><Activity size={19}/><h3>Coverage</h3><strong>{week.hours} / {week.expected} hours</strong><p>{week.missing} missing · {week.eligible} pass the paper screen · {week.disjointQuotes} separate windows</p></article>
   <article className="lm-card"><BookOpen size={19}/><h3>Median paper result</h3><strong>{week.medianMarginBps===null?'No observations':(week.medianMarginBps/100).toFixed(2)+'%'}</strong><p>{sats(week.medianDeltaSats)} median difference versus retaining the same sats · {week.positive} positive observations</p></article>
   <article className="lm-card"><ShieldCheck size={19}/><h3>Pilot screen</h3><strong>{label[week.screen]}</strong><p>Review screen requires at least 144 sampled hours and three separate eligible six-hour windows. It never authorizes spending.</p></article>
  </div>
  <details className="lm-card lm-phase-details"><summary>Archived daily snapshots</summary>{archive.length?<ul className="lm-phase-archive">{archive.map(({window:x})=><li key={x.end}><span>Closed {span(x.end)} UTC</span><strong>{x.hours} / {x.expected} hours</strong><span>{x.medianMarginBps===null?'—':(x.medianMarginBps/100).toFixed(2)+'% median'}</span></li>)}</ul>:<p>No closed snapshot yet. Current observations remain in the market history.</p>}</details>
  <details className="lm-card lm-phase-details"><summary>Compare direct BTC, a rental, and an owned ASIC</summary>
   <p>Enter a BTC/USD price. Other inputs are editable scenarios, not vendor quotes. Owned ASIC economics are per day, not feasible within the pilot cap. The rental uses the current Braiins six-hour quote and does not place an order. Model payouts are not necessarily withdrawable.</p>
   <div className="lm-phase-fields">{fields.map(([key,title])=><label key={key} className="lv-field">{title}
    <input type="text" inputMode="decimal" maxLength={16} value={input[key]} placeholder={key==='btcUsd'?'Enter price':'0'} onChange={e=>setInput(v=>({...v,[key]:e.target.value}))}/></label>)}</div>
   {comp?<div className="lm-evidence lm-phase-results">
    <article className="lm-card"><h3>Direct BTC · $20</h3><strong>{sats(comp.direct)}</strong><p>After the entered buy and withdrawal costs.</p></article>
    <article className="lm-card"><h3>Rental · 6 hours</h3><strong>{sats(comp.rentalDelta)} vs. holding</strong><p>{sats(comp.rentalPayout)} modeled payout on {sats(comp.rentalSpend)} committed. {comp.fitsCap?'Modeled wallet funding fits the cap before any extra transfers.':'Does not fit the modeled funding cap.'} {comp.remainingAfterRental!==null?'Post-rental modeled sats: '+sats(comp.remainingAfterRental)+'.':''}</p><p>{comp.rentalPayout<20000?'Below Braiins Pool’s 20,000-sat on-chain payout minimum.':'Check actual payout eligibility and conversion costs.'} Paper reserve does not equal the real on-chain payout fee.</p></article>
    <article className="lm-card"><h3>Hosted ASIC · daily</h3><strong>{sats(comp.hostedNet)} net</strong><p>{sats(comp.hostedGross)} modeled rewards less {dollars.format(comp.hostedCostUsd)} for power, amortization and reserve. No resale credit or payout fee modeled. {comp.capitalAffordable?'Entered capital is within $20; verify hardware assumptions.':'Entered capital exceeds $20.'}</p></article>
   </div>:<p role="status">{stale||!sample?'A fresh market observation is needed for the comparison.':'Enter a valid BTC/USD price and scenario values to compare.'}</p>}
  </details>
 </section>;
}
type Reconciliation={status:string;confirmedSats?:number;confirmedTransactions?:number;unreconciledSats:number|null;checkedAt?:number};
type Treasury={reconciliation?:Reconciliation;account:string;status:string;address:string|null;pool:string;mining?:MiningStatus;execution:string;activity:null|{count:number;inSats:number;outSats:number;retained:number;includedFees:number;poolLabeled:number;entries:{txid:string;category:string;delta:number;fee:number;height:number}[]}};
export function PhaseThreeOwner({week,sample,stale}:{week?:Week;sample?:MarketSample|null;stale:boolean}){
 const [value,setValue]=useState<Treasury|null>(null),[txid,setTxid]=useState(''),[category,setCategory]=useState('unattributed');
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 async function load(signal?:AbortSignal){
  try{const r=await fetch('/api/lammb-market/treasury',{cache:'no-store',credentials:'same-origin',signal});
   if(!r.ok)throw Error('Private Bitcoin accounting is unavailable.');
   const body=await r.json() as Treasury;if(!signal?.aborted)setValue(body);
  }catch(e){if(!signal?.aborted){setValue(null);setMessage(e instanceof Error?e.message:'Accounting unavailable.');}}
 }
 useEffect(()=>{const c=new AbortController();void load(c.signal);return()=>c.abort();},[]);
 async function add(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(!value||busy)return;
  setBusy(true);setMessage('');
  try{const r=await fetch('/api/lammb-market/treasury',{method:'POST',credentials:'same-origin',
    headers:{'Content-Type':'application/json','X-RMT-Account':value.account},body:JSON.stringify({txid,category})});
   const b=await r.json() as {error?:string;added?:boolean};if(!r.ok)throw Error(b.error??'No entry saved.');
   setMessage(b.added?'Verified and recorded.':'This transaction was already recorded.');setTxid('');await load();
  }catch(e){setMessage(e instanceof Error?e.message:'No entry saved.');}finally{setBusy(false);}
 }
 const a=value?.activity,recon=value?.reconciliation;
 return <section className="lm-card lm-private" aria-labelledby="phase3-accounting">
  <div className="lm-kicker">OWNER ONLY / NO SPENDING CONTROLS</div><h3 id="phase3-accounting">Bitcoin accumulation &amp; $20 pilot</h3>
  <p><strong>Pilot not authorized.</strong> {week?.screen==='review-eligible'&&sample&&!stale?'Market history qualifies for review only.':'Evidence is not ready for an execution decision.'} An account, payout route and explicit approval are still required.</p>
  <div className="lm-evidence">
   <article className="lm-card"><h3>Watch-only treasury</h3><p>{value?.status==='watch-only'?'Dedicated mainnet address configured.':value?.status==='invalid-address'?'Configured address did not pass mainnet format checks.':value?'Not configured. Owner must supply a dedicated Bitcoin mainnet receiving address.':'Checking configuration…'}</p>
    {value?.address&&<code className="lm-wrap">{value.address}</code>}
    {recon?.status==='agreed'?<><p>Two indexers report <strong>{sats(recon.confirmedSats??null)}</strong> confirmed across {recon.confirmedTransactions} transactions.</p>
      <p>Difference vs. imported net activity: {sats(recon.unreconciledSats)}. Matching totals alone do not prove payout attribution or ledger completeness.</p></>
      :recon?.status==='disagreement'?<p>Bitcoin indexers disagree. No balance asserted.</p>:recon?.status==='unavailable'?<p>Independent balance check unavailable. Imported entries are still shown.</p>:null}</article>
   <article className="lm-card"><h3>Pool telemetry</h3>{value?.mining?<MiningActivity mining={value.mining}/>:<p>{value?'No dedicated pool feed configured.':'Checking configuration…'}</p>}</article>
   <article className="lm-card"><h3>Payout checkpoint</h3><p>On-chain pool minimum is 20,000 sats, with a 10,000-sat fee below 500,000 sats. Lightning has a separate payout path and is not part of this on-chain accounting.</p>
    <a href="https://academy.braiins.com/braiins-pool/rewards-and-payouts" target="_blank" rel="noreferrer">Braiins payout rules <ArrowUpRight size={14}/></a></article>
  </div>
  <details className="lm-phase-details"><summary>Owner checklist for a future pilot</summary><ol>
   <li>Designate a dedicated native Bitcoin mainnet address and a separate Braiins Pool financial account. Connect a read-only pool token from Owner access.</li>
   <li>Confirm the actual capped quote, deposit minimum, settlement charges and payout route. The full cost including conversion, funding and exit must fit $20. For a small payout, independently verify a Lightning receiving route or defer.</li>
   <li>Compare expected sats after costs against buying and retaining the same BTC. Stop if the report is stale, margins fail, or the payout cannot be verified within the cap.</li>
   <li>Owner approval is required before any order. Record the spend, pool statement and actual payout separately. An on-chain transaction proves movement, not its source or net mining profit.</li>
  </ol></details>
  {a&&<><dl><div><dt>Verified receipts imported</dt><dd>{sats(a.inSats)}</dd></div><div><dt>Verified outflow imported</dt><dd>{sats(a.outSats)}</dd></div>
   <div><dt>Net of imported activity</dt><dd>{sats(a.retained)}</dd></div><div><dt>Network fees already inside outflow</dt><dd>{sats(a.includedFees)}</dd></div>
   <div><dt>Incoming marked as pool by owner</dt><dd>{sats(a.poolLabeled)}</dd></div></dl>
   <p>{a.count} imported entries. Not a wallet balance or a complete cost basis. Off-chain fees, pool balances and Lightning are excluded. Owner labels are not independent mining attribution.</p>
   <form onSubmit={add} className="lm-phase-fields"><label className="lv-field">Mainnet transaction ID<input value={txid} onChange={e=>setTxid(e.target.value)} maxLength={64} spellCheck={false} autoCapitalize="none" required/></label>
    <label className="lv-field">Owner classification<select value={category} onChange={e=>setCategory(e.target.value)}><option value="unattributed">Unattributed receipt</option><option value="direct-btc">Direct BTC acquisition</option><option value="pool-labeled">Pool payout · owner label</option><option value="treasury-spend">Treasury outflow</option></select></label>
    <button className="lm-button" type="submit" disabled={busy||!(/^[a-f0-9]{64}$/i.test(txid.trim()))}>Verify and record only</button></form>
   {a.entries.length>0&&<ul className="lm-phase-archive">{a.entries.map(row=><li key={row.txid}><a href={'https://mempool.space/tx/'+row.txid} target="_blank" rel="noreferrer">{row.txid.slice(0,9)}…</a><span>{row.category}</span><strong>{sats(row.delta)}</strong></li>)}</ul>}</>}
  {message&&<p className="lm-note" role="status">{message}</p>}
 </section>;
}
